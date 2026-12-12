import { NextResponse } from 'next/server';
import {
  getOrCreateSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  sanitizeSheetText,
  unsanitizeSheetText,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';
import { AdvanceConsumptionEntry } from '@/types/finance';

export const dynamic = 'force-dynamic';

interface SheetRowLike {
  get: (key: string) => string | undefined;
  set: (key: string, value: string | number) => void;
  save: () => Promise<void>;
  delete: () => Promise<void>;
}

const ADVANCE_HEADERS = [
  'AdvanceID',
  'GuestName',
  'Phone',
  'BookingID',
  'DepositDate',
  'TotalAmount',
  'ConsumedAmount',
  'BalanceRemaining',
  'PaymentMethod',
  'Status',
  'Notes',
  'ConsumptionsJson',
  'RefundedAmount',
  'RefundDate',
  'RefundReason',
  'RefundedBy',
  'CreatedAt',
];

function parseConsumptions(raw?: string): AdvanceConsumptionEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function getAdvancesSheetWithHeaders() {
  const sheet = await getOrCreateSheet('CustomerAdvances', ADVANCE_HEADERS);
  await loadSheetHeaderRow(sheet);
  const existing = sheet.headerValues || [];
  const missing = ADVANCE_HEADERS.filter((h) => !existing.includes(h));
  if (missing.length > 0) {
    await withSheetRetry(() => sheet.setHeaderRow([...existing, ...missing]));
    invalidateSheetCache('CustomerAdvances');
  }
  return sheet;
}

export async function GET(req: Request) {
  // Allow receptionist & cashier read-only access so Front Desk sees active guest credits
  const auth = await requireStaff(req, ["admin", "manager", "accountant", "receptionist", "cashier"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getAdvancesSheetWithHeaders();
    const rows = (await getSheetRows(sheet, { useCache: true })) as SheetRowLike[];

    const advances = rows
      .map((row) => {
        const total = parseFloat(row.get('TotalAmount') || '0') || 0;
        const consumed = parseFloat(row.get('ConsumedAmount') || '0') || 0;
        const refundedAmount = parseFloat(row.get('RefundedAmount') || '0') || 0;
        const rawBalance = row.get('BalanceRemaining');
        const parsedBalance = rawBalance !== undefined && rawBalance !== '' ? parseFloat(rawBalance) : NaN;
        const balance = !isNaN(parsedBalance) ? parsedBalance : Math.max(0, total - consumed - refundedAmount);

        return {
          id: row.get('AdvanceID') || '',
          guestName: row.get('GuestName') || '',
          phone: unsanitizeSheetText(row.get('Phone')),
          bookingId: row.get('BookingID') || '',
          depositDate: row.get('DepositDate') || '',
          totalAmount: total,
          consumedAmount: consumed,
          balanceRemaining: balance,
          paymentMethod: row.get('PaymentMethod') || 'Cash',
          status: (row.get('Status') || (balance <= 0 ? 'Fully Consumed' : 'Active')) as 'Active' | 'Fully Consumed' | 'Refunded',
          notes: row.get('Notes') || '',
          consumptions: parseConsumptions(row.get('ConsumptionsJson')),
          refundedAmount,
          refundDate: row.get('RefundDate') || '',
          refundReason: row.get('RefundReason') || '',
          refundedBy: row.get('RefundedBy') || '',
          createdAt: row.get('CreatedAt') || '',
        };
      })
      .filter((a) => Boolean(a.id));

    return NextResponse.json({ success: true, advances });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const sheet = await getAdvancesSheetWithHeaders();
    const rows = (await getSheetRows(sheet)) as SheetRowLike[];

    const year = new Date().getFullYear();
    const existingIds = new Set(rows.map((r) => r.get('AdvanceID')).filter(Boolean));
    let advanceId = body.id;

    if (!advanceId || existingIds.has(advanceId)) {
      let maxSeq = rows.length;
      for (const id of existingIds) {
        const match = String(id).match(/^ADV-\d{4}-(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxSeq) maxSeq = num;
        }
      }
      advanceId = `ADV-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
    }

    const totalAmount = Math.max(0, parseFloat(String(body.totalAmount || '0')) || 0);
    const consumedAmount = Math.max(0, parseFloat(String(body.consumedAmount || '0')) || 0);
    const balanceRemaining = Math.max(0, totalAmount - consumedAmount);
    const depositDate = body.depositDate || new Date().toISOString().split('T')[0];
    const status = body.status || (balanceRemaining <= 0 ? 'Fully Consumed' : 'Active');
    const createdAt = body.createdAt || new Date().toISOString();
    const cleanPhone = String(body.phone || '');
    const consumptions: AdvanceConsumptionEntry[] = Array.isArray(body.consumptions) ? body.consumptions : [];

    const newAdvance = {
      AdvanceID: advanceId,
      GuestName: body.guestName || '',
      Phone: sanitizeSheetText(cleanPhone),
      BookingID: body.bookingId || '',
      DepositDate: depositDate,
      TotalAmount: totalAmount,
      ConsumedAmount: consumedAmount,
      BalanceRemaining: balanceRemaining,
      PaymentMethod: body.paymentMethod || 'Cash',
      Status: status,
      Notes: body.notes || '',
      ConsumptionsJson: JSON.stringify(consumptions),
      RefundedAmount: 0,
      RefundDate: '',
      RefundReason: '',
      RefundedBy: '',
      CreatedAt: createdAt,
    };

    await withSheetRetry(() => sheet.addRow(newAdvance));
    invalidateSheetCache('CustomerAdvances');

    return NextResponse.json({
      success: true,
      advance: {
        id: advanceId,
        guestName: newAdvance.GuestName,
        phone: cleanPhone,
        bookingId: newAdvance.BookingID,
        depositDate: newAdvance.DepositDate,
        totalAmount: newAdvance.TotalAmount,
        consumedAmount: newAdvance.ConsumedAmount,
        balanceRemaining: newAdvance.BalanceRemaining,
        paymentMethod: newAdvance.PaymentMethod,
        status: newAdvance.Status,
        notes: newAdvance.Notes,
        consumptions,
        refundedAmount: 0,
        createdAt: newAdvance.CreatedAt,
      },
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const sheet = await getAdvancesSheetWithHeaders();
    const rows = (await getSheetRows(sheet)) as SheetRowLike[];

    const rowToUpdate = rows.find((r) => r.get('AdvanceID') === body.id);
    if (!rowToUpdate) {
      return NextResponse.json({ success: false, error: 'Advance record not found' }, { status: 404 });
    }

    let total = parseFloat(rowToUpdate.get('TotalAmount') || '0') || 0;
    if (body.totalAmount !== undefined) {
      total = Math.max(0, parseFloat(String(body.totalAmount)) || 0);
      rowToUpdate.set('TotalAmount', total);
    }

    let consumed = parseFloat(rowToUpdate.get('ConsumedAmount') || '0') || 0;
    const consumptions = parseConsumptions(rowToUpdate.get('ConsumptionsJson'));
    let refundedAmount = parseFloat(rowToUpdate.get('RefundedAmount') || '0') || 0;

    if (body.addConsumption !== undefined) {
      const availableBefore = Math.max(0, total - consumed - refundedAmount);
      const requested = Math.max(0, parseFloat(String(body.addConsumption)) || 0);
      const applied = Math.min(availableBefore, requested);
      consumed += applied;
      rowToUpdate.set('ConsumedAmount', consumed);

      const entry: AdvanceConsumptionEntry = body.consumptionEntry
        ? {
            ...body.consumptionEntry,
            amount: applied,
            recordedBy: body.consumptionEntry.recordedBy || auth.staff?.email || 'Accountant',
          }
        : {
            id: `CONS-${Date.now()}`,
            date: body.consumptionDate || new Date().toISOString().split('T')[0],
            amount: applied,
            mode: 'direct_service',
            department: body.department || 'Other Services',
            reason: body.notes || 'Service consumption',
            recordedBy: auth.staff?.email || 'Accountant',
            createdAt: new Date().toISOString(),
          };
      consumptions.push(entry);
      rowToUpdate.set('ConsumptionsJson', JSON.stringify(consumptions));
    } else if (body.consumedAmount !== undefined) {
      consumed = Math.max(0, parseFloat(String(body.consumedAmount)) || 0);
      rowToUpdate.set('ConsumedAmount', consumed);
    }

    let remaining = Math.max(0, total - consumed - refundedAmount);

    if (body.action === 'refund') {
      const requestedRefund = Math.max(0, parseFloat(String(body.refundAmount ?? remaining)) || 0);
      const actualRefund = Math.min(remaining, requestedRefund);
      refundedAmount += actualRefund;
      remaining = Math.max(0, total - consumed - refundedAmount);
      const refundDate = body.refundDate || new Date().toISOString().split('T')[0];
      const refundReason = body.refundReason || 'Customer requested refund';
      const refundedBy = body.refundedBy || auth.staff?.email || 'Accountant';

      rowToUpdate.set('RefundedAmount', refundedAmount);
      rowToUpdate.set('RefundDate', refundDate);
      rowToUpdate.set('RefundReason', refundReason);
      rowToUpdate.set('RefundedBy', refundedBy);
      rowToUpdate.set('BalanceRemaining', remaining);
      rowToUpdate.set('Status', remaining <= 0 ? 'Refunded' : 'Active');

      const existingNotes = rowToUpdate.get('Notes') || '';
      const auditNote = `Refunded RWF ${actualRefund.toLocaleString()} on ${refundDate} by ${refundedBy} (${refundReason})`;
      rowToUpdate.set('Notes', existingNotes ? `${existingNotes} | ${auditNote}` : auditNote);
    } else {
      rowToUpdate.set('BalanceRemaining', remaining);
      if (body.status) {
        rowToUpdate.set('Status', body.status);
      } else {
        rowToUpdate.set('Status', remaining <= 0 ? 'Fully Consumed' : 'Active');
      }
    }

    if (body.guestName) rowToUpdate.set('GuestName', body.guestName);
    if (body.phone !== undefined) rowToUpdate.set('Phone', sanitizeSheetText(body.phone));
    if (body.paymentMethod) rowToUpdate.set('PaymentMethod', body.paymentMethod);
    if (body.notes && body.action !== 'refund') {
      const existingNotes = rowToUpdate.get('Notes') || '';
      rowToUpdate.set('Notes', body.appendNote ? `${existingNotes ? `${existingNotes} | ` : ''}${body.notes}` : body.notes);
    }

    await withSheetRetry(() => rowToUpdate.save());
    invalidateSheetCache('CustomerAdvances');

    return NextResponse.json({
      success: true,
      advance: {
        id: body.id,
        guestName: rowToUpdate.get('GuestName'),
        phone: unsanitizeSheetText(rowToUpdate.get('Phone')),
        bookingId: rowToUpdate.get('BookingID'),
        depositDate: rowToUpdate.get('DepositDate'),
        totalAmount: total,
        consumedAmount: consumed,
        balanceRemaining: remaining,
        paymentMethod: rowToUpdate.get('PaymentMethod'),
        status: rowToUpdate.get('Status'),
        notes: rowToUpdate.get('Notes'),
        consumptions,
        refundedAmount,
        refundDate: rowToUpdate.get('RefundDate') || '',
        refundReason: rowToUpdate.get('RefundReason') || '',
        refundedBy: rowToUpdate.get('RefundedBy') || '',
      },
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

    const sheet = await getAdvancesSheetWithHeaders();
    const rows = (await getSheetRows(sheet)) as SheetRowLike[];
    const targetRow = rows.find((r) => r.get('AdvanceID') === id);

    if (targetRow) {
      await withSheetRetry(() => targetRow.delete());
      invalidateSheetCache('CustomerAdvances');
    }

    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
