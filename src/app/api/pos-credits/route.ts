import { NextResponse } from 'next/server';
import {
  getOrCreateSheet,
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  sanitizeSheetText,
  unsanitizeSheetText,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';
import { extractIsoDate, getTodayIso } from '@/lib/dateFilters';
import type { PosCredit, PosCreditPayment } from '@/types/finance';

export const dynamic = 'force-dynamic';

interface SheetRowLike {
  get: (key: string) => string | undefined;
  set: (key: string, value: string | number) => void;
  save: () => Promise<void>;
  delete: () => Promise<void>;
}

const POS_CREDITS_HEADERS = [
  'CreditID',
  'Date',
  'Source',
  'ParentID',
  'CustomerName',
  'Phone',
  'RoomNumber',
  'TotalAmount',
  'PaidAmount',
  'BalanceDue',
  'Status',
  'PaymentsJson',
  'Notes',
  'CreatedBy',
  'CreatedAt',
  'UpdatedAt',
];

async function getPosCreditsSheet() {
  const sheet = await getOrCreateSheet('PosCredits', POS_CREDITS_HEADERS);
  await loadSheetHeaderRow(sheet);
  const existing = sheet.headerValues || [];
  const missing = POS_CREDITS_HEADERS.filter((h) => !existing.includes(h));
  if (missing.length > 0) {
    await withSheetRetry(() => sheet.setHeaderRow([...existing, ...missing]));
    invalidateSheetCache('PosCredits');
  }
  return sheet;
}

function parsePaymentsJson(raw: string | undefined): PosCreditPayment[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function computeStatus(total: number, paid: number): 'Unpaid' | 'Partially Paid' | 'Paid' {
  if (total <= 0 || paid >= total) return 'Paid';
  if (paid > 0) return 'Partially Paid';
  return 'Unpaid';
}

function rowToPosCredit(row: SheetRowLike): PosCredit {
  const totalAmount = Math.max(0, parseFloat(row.get('TotalAmount') || '0') || 0);
  const payments = parsePaymentsJson(row.get('PaymentsJson'));
  const paidFromPayments = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const storedPaid = Math.max(0, parseFloat(row.get('PaidAmount') || '0') || 0);
  const paidAmount = Math.max(paidFromPayments, storedPaid);
  const balanceDue = Math.max(0, totalAmount - paidAmount);
  const status = computeStatus(totalAmount, paidAmount);

  return {
    id: String(row.get('CreditID') || '').trim(),
    date: extractIsoDate(row.get('Date')) || String(row.get('Date') || '').trim(),
    source: ((row.get('Source') || 'pos_work_period').trim() as PosCredit['source']),
    parentId: String(row.get('ParentID') || '').trim() || undefined,
    customerName: unsanitizeSheetText(row.get('CustomerName') || 'SimbaPOS Credit (IDENI)'),
    phone: unsanitizeSheetText(row.get('Phone') || '') || undefined,
    roomNumber: unsanitizeSheetText(row.get('RoomNumber') || '') || undefined,
    totalAmount,
    paidAmount,
    balanceDue,
    status,
    payments,
    notes: unsanitizeSheetText(row.get('Notes') || '') || undefined,
    createdBy: String(row.get('CreatedBy') || '').trim() || undefined,
    createdAt: String(row.get('CreatedAt') || '').trim() || new Date().toISOString(),
    updatedAt: String(row.get('UpdatedAt') || '').trim() || undefined,
  };
}

async function checkDayClosed(isoDate: string): Promise<string | null> {
  try {
    const closuresSheet = await getSheet('DayClosures');
    const closureRows = (await getSheetRows(closuresSheet, { useCache: true })) as SheetRowLike[];
    const locked = closureRows.find(
      (r) =>
        extractIsoDate(r.get('Date')) === isoDate &&
        String(r.get('Status') || '').trim() === 'Closed'
    );
    if (locked) {
      return `Business day ${isoDate} is Closed & Locked by Night Audit (${locked.get('ClosedBy') || 'Accountant'}). Reopen the day in Finance Hub before posting collections on this date.`;
    }
  } catch {
    // DayClosures sheet not yet created
  }
  return null;
}

export async function GET(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'accountant', 'cashier', 'receptionist']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getPosCreditsSheet();
    const rows = (await getSheetRows(sheet, { useCache: true })) as SheetRowLike[];
    const credits = rows
      .map(rowToPosCredit)
      .filter((c) => Boolean(c.id))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({ success: true, credits });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'accountant', 'cashier']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const sheet = await getPosCreditsSheet();
    const nowIso = new Date().toISOString();
    const actor = auth.staff?.email || 'Staff';

    // Action 1: Split / Assign a named guest debtor out of a daily SimbaPOS IDENI batch
    if (body.action === 'split') {
      const parentId = String(body.parentId || '').trim();
      const customerName = String(body.customerName || '').trim();
      const splitAmount = Math.round(Number(body.amount) || 0);

      if (!parentId || !customerName || splitAmount <= 0) {
        return NextResponse.json(
          { success: false, error: 'Parent credit ID, customer name, and positive amount are required.' },
          { status: 400 }
        );
      }

      const rows = (await getSheetRows(sheet)) as SheetRowLike[];
      const parentRow = rows.find((r) => String(r.get('CreditID') || '').trim() === parentId);
      if (!parentRow) {
        return NextResponse.json({ success: false, error: 'Parent POS credit not found.' }, { status: 404 });
      }

      const parent = rowToPosCredit(parentRow);
      if (splitAmount > parent.balanceDue) {
        return NextResponse.json(
          {
            success: false,
            error: `Split amount (RWF ${splitAmount.toLocaleString()}) exceeds remaining unassigned balance (RWF ${parent.balanceDue.toLocaleString()}).`,
          },
          { status: 400 }
        );
      }

      // Reduce parent total by splitAmount so grand total credit never double-counts
      const nextParentTotal = Math.max(0, parent.totalAmount - splitAmount);
      const nextParentBalance = Math.max(0, nextParentTotal - parent.paidAmount);
      const nextParentStatus = computeStatus(nextParentTotal, parent.paidAmount);

      parentRow.set('TotalAmount', nextParentTotal);
      parentRow.set('BalanceDue', nextParentBalance);
      parentRow.set('Status', nextParentStatus);
      parentRow.set('UpdatedAt', nowIso);
      await withSheetRetry(() => parentRow.save());

      const childId = `POSCR-SPL-${parent.date}-${Date.now().toString().slice(-4)}`;
      const childRecord: PosCredit = {
        id: childId,
        date: parent.date,
        source: 'pos_split',
        parentId: parent.id,
        customerName,
        phone: String(body.phone || '').trim() || undefined,
        roomNumber: String(body.roomNumber || '').trim() || undefined,
        totalAmount: splitAmount,
        paidAmount: 0,
        balanceDue: splitAmount,
        status: 'Unpaid',
        payments: [],
        notes: String(body.notes || '').trim() || `Assigned from ${parent.id}`,
        createdBy: actor,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await withSheetRetry(() =>
        sheet.addRow({
          CreditID: childRecord.id,
          Date: childRecord.date,
          Source: childRecord.source,
          ParentID: childRecord.parentId || '',
          CustomerName: sanitizeSheetText(childRecord.customerName),
          Phone: sanitizeSheetText(childRecord.phone || ''),
          RoomNumber: sanitizeSheetText(childRecord.roomNumber || ''),
          TotalAmount: childRecord.totalAmount,
          PaidAmount: 0,
          BalanceDue: childRecord.balanceDue,
          Status: childRecord.status,
          PaymentsJson: JSON.stringify([]),
          Notes: sanitizeSheetText(childRecord.notes || ''),
          CreatedBy: actor,
          CreatedAt: nowIso,
          UpdatedAt: nowIso,
        })
      );

      invalidateSheetCache('PosCredits');

      return NextResponse.json({
        success: true,
        credit: childRecord,
        parentCredit: {
          ...parent,
          totalAmount: nextParentTotal,
          balanceDue: nextParentBalance,
          status: nextParentStatus,
          updatedAt: nowIso,
        },
      });
    }

    // Action 2: Record a manual POS / Bar / Restaurant credit directly
    const customerName = String(body.customerName || '').trim();
    const totalAmount = Math.round(Number(body.totalAmount ?? body.amount) || 0);
    const creditDate = extractIsoDate(body.date) || getTodayIso();

    if (!customerName || totalAmount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Customer name and positive credit amount are required.' },
        { status: 400 }
      );
    }

    const creditId = body.id || `POSCR-MAN-${creditDate}-${Date.now().toString().slice(-4)}`;
    const newCredit: PosCredit = {
      id: creditId,
      date: creditDate,
      source: 'manual',
      customerName,
      phone: String(body.phone || '').trim() || undefined,
      roomNumber: String(body.roomNumber || '').trim() || undefined,
      totalAmount,
      paidAmount: 0,
      balanceDue: totalAmount,
      status: 'Unpaid',
      payments: [],
      notes: String(body.notes || '').trim() || 'POS / Bar Credit (IDENI)',
      createdBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await withSheetRetry(() =>
      sheet.addRow({
        CreditID: newCredit.id,
        Date: newCredit.date,
        Source: newCredit.source,
        ParentID: '',
        CustomerName: sanitizeSheetText(newCredit.customerName),
        Phone: sanitizeSheetText(newCredit.phone || ''),
        RoomNumber: sanitizeSheetText(newCredit.roomNumber || ''),
        TotalAmount: newCredit.totalAmount,
        PaidAmount: 0,
        BalanceDue: newCredit.balanceDue,
        Status: newCredit.status,
        PaymentsJson: JSON.stringify([]),
        Notes: sanitizeSheetText(newCredit.notes || ''),
        CreatedBy: actor,
        CreatedAt: nowIso,
        UpdatedAt: nowIso,
      })
    );

    invalidateSheetCache('PosCredits');
    return NextResponse.json({ success: true, credit: newCredit });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'accountant', 'cashier']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ success: false, error: 'Credit ID is required.' }, { status: 400 });
    }

    const sheet = await getPosCreditsSheet();
    const rows = (await getSheetRows(sheet)) as SheetRowLike[];
    const row = rows.find((r) => String(r.get('CreditID') || '').trim() === id);
    if (!row) {
      return NextResponse.json({ success: false, error: 'POS credit record not found.' }, { status: 404 });
    }

    const current = rowToPosCredit(row);
    const nowIso = new Date().toISOString();
    const actor = auth.staff?.email || 'Staff';

    // Action: Collect Payment (Full or Partial)
    if (body.action === 'collect') {
      const collectAmount = Math.round(Number(body.amount) || 0);
      const collectionDate = extractIsoDate(body.date) || getTodayIso();
      const paymentMethod = String(body.paymentMethod || 'Cash').trim() || 'Cash';

      if (collectAmount <= 0) {
        return NextResponse.json(
          { success: false, error: 'Collection amount must be greater than 0.' },
          { status: 400 }
        );
      }
      if (collectAmount > current.balanceDue) {
        return NextResponse.json(
          {
            success: false,
            error: `Collection amount (RWF ${collectAmount.toLocaleString()}) exceeds remaining balance (RWF ${current.balanceDue.toLocaleString()}).`,
          },
          { status: 400 }
        );
      }

      const lockErr = await checkDayClosed(collectionDate);
      if (lockErr) {
        return NextResponse.json({ success: false, error: lockErr }, { status: 409 });
      }

      const newPayment: PosCreditPayment = {
        id: `PAY-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: collectionDate,
        amount: collectAmount,
        paymentMethod,
        reference: String(body.reference || '').trim() || undefined,
        paidBy: String(body.paidBy || '').trim() || undefined,
        note: String(body.note || '').trim() || undefined,
        recordedBy: actor,
        createdAt: nowIso,
      };

      const nextPayments = [...current.payments, newPayment];
      const nextPaid = nextPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
      const nextBalance = Math.max(0, current.totalAmount - nextPaid);
      const nextStatus = computeStatus(current.totalAmount, nextPaid);

      row.set('PaidAmount', nextPaid);
      row.set('BalanceDue', nextBalance);
      row.set('Status', nextStatus);
      row.set('PaymentsJson', JSON.stringify(nextPayments));
      row.set('UpdatedAt', nowIso);
      await withSheetRetry(() => row.save());
      invalidateSheetCache('PosCredits');

      const updated: PosCredit = {
        ...current,
        paidAmount: nextPaid,
        balanceDue: nextBalance,
        status: nextStatus,
        payments: nextPayments,
        updatedAt: nowIso,
      };
      return NextResponse.json({ success: true, credit: updated, payment: newPayment });
    }

    // Action: Update debtor metadata (name, phone, roomNumber, notes)
    if (body.customerName !== undefined) {
      row.set('CustomerName', sanitizeSheetText(String(body.customerName).trim() || current.customerName));
    }
    if (body.phone !== undefined) {
      row.set('Phone', sanitizeSheetText(String(body.phone).trim()));
    }
    if (body.roomNumber !== undefined) {
      row.set('RoomNumber', sanitizeSheetText(String(body.roomNumber).trim()));
    }
    if (body.notes !== undefined) {
      row.set('Notes', sanitizeSheetText(String(body.notes).trim()));
    }
    row.set('UpdatedAt', nowIso);
    await withSheetRetry(() => row.save());
    invalidateSheetCache('PosCredits');

    return NextResponse.json({ success: true, credit: rowToPosCredit(row) });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const id = String(url.searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json({ success: false, error: 'Credit ID is required.' }, { status: 400 });
    }

    const sheet = await getPosCreditsSheet();
    const rows = (await getSheetRows(sheet)) as SheetRowLike[];
    const row = rows.find((r) => String(r.get('CreditID') || '').trim() === id);
    if (!row) {
      return NextResponse.json({ success: false, error: 'POS credit record not found.' }, { status: 404 });
    }

    const current = rowToPosCredit(row);
    if (current.paidAmount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Cannot delete a POS credit that already has collected payments recorded.',
        },
        { status: 400 }
      );
    }

    // If deleting an unpaid split record, restore its amount to its parent batch so daily IDENI stays balanced
    if (current.source === 'pos_split' && current.parentId) {
      const parentRow = rows.find((r) => String(r.get('CreditID') || '').trim() === current.parentId);
      if (parentRow) {
        const parent = rowToPosCredit(parentRow);
        const restoredTotal = parent.totalAmount + current.totalAmount;
        const restoredBalance = Math.max(0, restoredTotal - parent.paidAmount);
        parentRow.set('TotalAmount', restoredTotal);
        parentRow.set('BalanceDue', restoredBalance);
        parentRow.set('Status', computeStatus(restoredTotal, parent.paidAmount));
        parentRow.set('UpdatedAt', new Date().toISOString());
        await withSheetRetry(() => parentRow.save());
      }
    }

    await withSheetRetry(() => row.delete());
    invalidateSheetCache('PosCredits');

    return NextResponse.json({ success: true, id });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
