import { NextResponse } from 'next/server';
import {
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  sanitizeSheetText,
  unsanitizeSheetText,
  withSheetRetry,
} from '@/lib/googleSheets';
import { getOptionalStaff, requireStaff } from '@/lib/apiAuth';
import { sortRecentFirst } from '@/lib/sortRecent';

export const dynamic = 'force-dynamic';

const EVENT_HEADERS = [
  'EventID',
  'ContactName',
  'Phone',
  'EventType',
  'Guests',
  'Date',
  'Requirements',
  'Status',
  'PaymentMethod',
  'PaymentStatus',
  'Amount',
  'PaidAmount',
  'PaymentDate',
  'CreatedAt',
];

async function getEventsSheetWithHeaders() {
  const sheet = await getSheet('Events');
  await loadSheetHeaderRow(sheet);
  const existing = sheet.headerValues || [];
  const missing = EVENT_HEADERS.filter((h) => !existing.includes(h));
  if (missing.length > 0) {
    const merged = [...existing, ...missing];
    await withSheetRetry(() => sheet.setHeaderRow(merged));
    invalidateSheetCache('Events');
  }
  return sheet;
}

export async function GET(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'receptionist', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getEventsSheetWithHeaders();
    const rows = await getSheetRows(sheet, { useCache: true });
    const events = sortRecentFirst(
      rows
        .map((row: any) => ({
          id: row.get('EventID') || '',
          contactName: row.get('ContactName') || '',
          phone: unsanitizeSheetText(row.get('Phone')),
          eventType: row.get('EventType') || '',
          guests: parseInt(row.get('Guests') || '0', 10) || 0,
          date: row.get('Date') || '',
          requirements: row.get('Requirements') || '',
          status: (row.get('Status') || 'Pending') as 'Pending' | 'Confirmed' | 'Completed' | 'Declined',
          paymentMethod: row.get('PaymentMethod') || 'Cash',
          paymentStatus: row.get('PaymentStatus') || 'Not Yet Paid',
          amount: parseFloat(row.get('Amount') || '0') || 0,
          paidAmount: row.get('PaidAmount') !== undefined && row.get('PaidAmount') !== '' ? (parseFloat(row.get('PaidAmount')) || 0) : undefined,
          paymentDate: row.get('PaymentDate') || '',
          createdAt: row.get('CreatedAt') || '',
        }))
        .filter((e: any) => e.id)
        .reverse()
    );
    return NextResponse.json({ success: true, events });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sheet = await getEventsSheetWithHeaders();
    const rows = await getSheetRows(sheet);

    const year = new Date().getFullYear();
    const existingIds = new Set(rows.map((r: any) => r.get('EventID')).filter(Boolean));
    let eventId = body.id;

    if (!eventId || existingIds.has(eventId)) {
      let maxSeq = rows.length;
      for (const id of existingIds) {
        const match = String(id).match(/^CB-\d{4}-(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxSeq) maxSeq = num;
        }
      }
      eventId = `CB-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
    }

    const staff = await getOptionalStaff(req);
    const guests = parseInt(String(body.guests || '0'), 10) || 0;
    const status = staff ? (body.status || 'Pending') : 'Pending';
    const paymentMethod = body.paymentMethod || 'Cash';
    const paymentStatus = staff ? (body.paymentStatus || 'Not Yet Paid') : 'Not Yet Paid';
    const amount = staff ? Math.max(0, parseFloat(String(body.amount || '0')) || 0) : 0;
    const paidAmount = staff
      ? (body.paidAmount !== undefined
          ? Math.max(0, parseFloat(String(body.paidAmount)) || 0)
          : paymentStatus === 'Full Paid'
          ? amount
          : 0)
      : 0;
    const paymentDate = body.paymentDate || (paidAmount > 0 ? (body.date || new Date().toISOString().split('T')[0]) : '');
    const createdAt = body.createdAt || new Date().toISOString();
    const cleanPhone = String(body.phone || '');

    await withSheetRetry(() =>
      sheet.addRow({
        EventID: eventId,
        ContactName: body.contactName || '',
        Phone: sanitizeSheetText(cleanPhone),
        EventType: body.eventType || '',
        Guests: guests,
        Date: body.date || '',
        Requirements: body.requirements || '',
        Status: status,
        PaymentMethod: paymentMethod,
        PaymentStatus: paymentStatus,
        Amount: amount,
        PaidAmount: paidAmount,
        PaymentDate: paymentDate,
        CreatedAt: createdAt,
      })
    );
    invalidateSheetCache('Events');

    const event = {
      id: eventId,
      contactName: body.contactName || '',
      phone: cleanPhone,
      eventType: body.eventType || '',
      guests,
      date: body.date || '',
      requirements: body.requirements || '',
      status,
      paymentMethod,
      paymentStatus,
      amount,
      paidAmount,
      paymentDate,
      createdAt,
    };

    return NextResponse.json({ success: true, event });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'receptionist', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Event ID is required' }, { status: 400 });
    }

    const sheet = await getEventsSheetWithHeaders();
    const rows = await getSheetRows(sheet);
    const rowToUpdate = rows.find((r: any) => r.get('EventID') === body.id);

    if (!rowToUpdate) {
      return NextResponse.json({ success: false, error: 'Conference booking not found' }, { status: 404 });
    }

    if (body.contactName !== undefined) rowToUpdate.set('ContactName', body.contactName);
    if (body.phone !== undefined) rowToUpdate.set('Phone', sanitizeSheetText(body.phone));
    if (body.eventType !== undefined) rowToUpdate.set('EventType', body.eventType);
    if (body.guests !== undefined) rowToUpdate.set('Guests', body.guests);
    if (body.date !== undefined) rowToUpdate.set('Date', body.date);
    if (body.requirements !== undefined) rowToUpdate.set('Requirements', body.requirements);
    if (body.status !== undefined) rowToUpdate.set('Status', body.status);
    if (body.paymentMethod !== undefined) rowToUpdate.set('PaymentMethod', body.paymentMethod);
    if (body.paymentStatus !== undefined) rowToUpdate.set('PaymentStatus', body.paymentStatus);
    if (body.amount !== undefined) rowToUpdate.set('Amount', Math.max(0, parseFloat(String(body.amount)) || 0));
    if (body.paidAmount !== undefined) rowToUpdate.set('PaidAmount', Math.max(0, parseFloat(String(body.paidAmount)) || 0));
    if (body.paymentDate !== undefined) rowToUpdate.set('PaymentDate', body.paymentDate);

    await withSheetRetry(() => rowToUpdate.save());
    invalidateSheetCache('Events');
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'receptionist']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });
    }

    const sheet = await getEventsSheetWithHeaders();
    const rows = await getSheetRows(sheet);
    const targetRow = rows.find((r: any) => r.get('EventID') === id);

    if (targetRow) {
      await withSheetRetry(() => targetRow.delete());
      invalidateSheetCache('Events');
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
