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
import { getOptionalStaff, requireStaff } from '@/lib/apiAuth';
import { sortRecentFirst } from '@/lib/sortRecent';

export const dynamic = 'force-dynamic';

const SAUNA_HEADERS = [
  'BookingID',
  'GuestName',
  'Phone',
  'Date',
  'TimeSlot',
  'Guests',
  'SessionType',
  'Status',
  'Price',
  'Amount',
  'PaymentMethod',
  'PaymentStatus',
  'PaidAmount',
  'PaymentDate',
  'Notes',
  'RoomNumber',
  'CreatedAt',
];

// In-memory fallback if Google Sheets is not configured or offline
let memorySaunaBookings: any[] = [
  {
    id: "SAUNA-2026-001",
    guestName: "Eric Mugisha",
    phone: "+250 788 123 456",
    date: new Date().toISOString().split("T")[0],
    timeSlot: "16:00",
    guests: 2,
    sessionType: "Traditional Dry Sauna",
    status: "Confirmed",
    price: 10000,
    amount: 20000,
    paymentMethod: "Cash",
    paymentStatus: "Full Paid",
    notes: "Towel & slippers requested",
    roomNumber: "Room 102",
    createdAt: new Date().toISOString(),
  },
  {
    id: "SAUNA-2026-002",
    guestName: "Alice Keza",
    phone: "+250 785 987 654",
    date: new Date().toISOString().split("T")[0],
    timeSlot: "18:30",
    guests: 1,
    sessionType: "Herbal Detox",
    status: "Pending", // Awaiting price fixing & confirmation by receptionist
    price: 0,
    amount: 0,
    paymentMethod: "Mobile Money",
    paymentStatus: "Not Yet Paid",
    notes: "Prefers eucalyptus aromatherapy",
    roomNumber: "Room 205",
    createdAt: new Date().toISOString(),
  },
  {
    id: "SAUNA-2026-003",
    guestName: "David Ndahiro",
    phone: "+250 783 555 777",
    date: new Date(Date.now() + 86400000).toISOString().split("T")[0],
    timeSlot: "14:00",
    guests: 3,
    sessionType: "Steam Sauna",
    status: "Confirmed",
    price: 12000,
    amount: 36000,
    paymentMethod: "Card",
    paymentStatus: "Full Paid",
    notes: "Group corporate wellness session",
    roomNumber: "",
    createdAt: new Date().toISOString(),
  }
];

async function getSaunaSheet() {
  const sheet = await getOrCreateSheet('SaunaBookings', SAUNA_HEADERS);
  await loadSheetHeaderRow(sheet);
  const existing = sheet.headerValues || [];
  const missing = SAUNA_HEADERS.filter((h) => !existing.includes(h));
  if (missing.length > 0) {
    await withSheetRetry(() => sheet.setHeaderRow([...existing, ...missing]));
    invalidateSheetCache('SaunaBookings');
  }
  return sheet;
}

export async function GET(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'receptionist', 'accountant', 'cashier']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getSaunaSheet();
    const rows = await getSheetRows(sheet, { useCache: true });
    const bookings = sortRecentFirst(
      rows
        .map((row: any) => ({
          id: row.get('BookingID') || '',
          guestName: row.get('GuestName') || '',
          phone: unsanitizeSheetText(row.get('Phone')),
          date: row.get('Date') || '',
          timeSlot: row.get('TimeSlot') || '',
          guests: parseInt(row.get('Guests') || '1', 10) || 1,
          sessionType: row.get('SessionType') || 'Traditional Dry Sauna',
          status: (row.get('Status') || 'Pending') as 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled',
          price: parseFloat(row.get('Price') || '0') || 0,
          amount: parseFloat(row.get('Amount') || '0') || 0,
          paymentMethod: row.get('PaymentMethod') || 'Cash',
          paymentStatus: (row.get('PaymentStatus') || 'Not Yet Paid') as 'Full Paid' | 'Partially Paid' | 'Not Yet Paid',
          paidAmount: row.get('PaidAmount') !== undefined && row.get('PaidAmount') !== '' ? (parseFloat(row.get('PaidAmount')) || 0) : undefined,
          paymentDate: row.get('PaymentDate') || '',
          notes: row.get('Notes') || '',
          roomNumber: row.get('RoomNumber') || '',
          createdAt: row.get('CreatedAt') || '',
        }))
        .filter((b: any) => b.id)
        .reverse()
    );

    return NextResponse.json({ success: true, bookings });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const year = new Date().getFullYear();

    let bookingId = body.id;
    if (!bookingId) {
      const seq = Date.now().toString().slice(-4);
      bookingId = `SAUNA-${year}-${seq}`;
    }

    const staff = await getOptionalStaff(req);
    const guests = parseInt(String(body.guests || '1'), 10) || 1;
    const price = parseFloat(String(body.price || '0')) || 0;
    const amount = body.amount !== undefined && body.amount > 0 ? parseFloat(String(body.amount)) : (price * guests);
    const status = staff ? (body.status || 'Pending') : 'Pending';
    const paymentMethod = body.paymentMethod || 'Cash';
    const paymentStatus = staff ? (body.paymentStatus || 'Not Yet Paid') : 'Not Yet Paid';
    const paidAmount = staff
      ? (body.paidAmount !== undefined
          ? Math.max(0, parseFloat(String(body.paidAmount)) || 0)
          : paymentStatus === 'Full Paid'
          ? amount
          : 0)
      : 0;
    const paymentDate = body.paymentDate || (paidAmount > 0 ? (body.date || new Date().toISOString().split('T')[0]) : '');
    const createdAt = body.createdAt || new Date().toISOString();

    const newBooking = {
      id: bookingId,
      guestName: body.guestName || '',
      phone: body.phone || '',
      date: body.date || new Date().toISOString().split('T')[0],
      timeSlot: body.timeSlot || '14:00',
      guests,
      sessionType: body.sessionType || 'Traditional Dry Sauna',
      status,
      price,
      amount,
      paymentMethod,
      paymentStatus,
      paidAmount,
      paymentDate,
      notes: body.notes || '',
      roomNumber: body.roomNumber || '',
      createdAt,
    };

    // Update in-memory fallback
    memorySaunaBookings = [newBooking, ...memorySaunaBookings.filter(b => b.id !== bookingId)];

    const sheet = await getSaunaSheet();
    await withSheetRetry(() =>
      sheet.addRow({
        BookingID: newBooking.id,
        GuestName: newBooking.guestName,
        Phone: sanitizeSheetText(newBooking.phone),
        Date: newBooking.date,
        TimeSlot: newBooking.timeSlot,
        Guests: newBooking.guests,
        SessionType: newBooking.sessionType,
        Status: newBooking.status,
        Price: newBooking.price,
        Amount: newBooking.amount,
        PaymentMethod: newBooking.paymentMethod,
        PaymentStatus: newBooking.paymentStatus,
        PaidAmount: newBooking.paidAmount,
        PaymentDate: newBooking.paymentDate,
        Notes: newBooking.notes,
        RoomNumber: newBooking.roomNumber,
        CreatedAt: newBooking.createdAt,
      })
    );
    invalidateSheetCache('SaunaBookings');

    return NextResponse.json({ success: true, booking: newBooking });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'receptionist', 'accountant', 'cashier']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Booking ID required' }, { status: 400 });
    }

    // Update memory
    memorySaunaBookings = memorySaunaBookings.map(b => b.id === body.id ? { ...b, ...body } : b);

    const sheet = await getSaunaSheet();
    const rows = await getSheetRows(sheet);
    const row = rows.find((r: any) => r.get('BookingID') === body.id);
    if (!row) {
      return NextResponse.json({ success: false, error: 'Sauna booking not found' }, { status: 404 });
    }
    if (body.guestName !== undefined) row.set('GuestName', body.guestName);
    if (body.phone !== undefined) row.set('Phone', sanitizeSheetText(body.phone));
    if (body.date !== undefined) row.set('Date', body.date);
    if (body.timeSlot !== undefined) row.set('TimeSlot', body.timeSlot);
    if (body.guests !== undefined) row.set('Guests', body.guests);
    if (body.sessionType !== undefined) row.set('SessionType', body.sessionType);
    if (body.status !== undefined) row.set('Status', body.status);
    if (body.price !== undefined) row.set('Price', body.price);
    if (body.amount !== undefined) row.set('Amount', body.amount);
    if (body.paymentMethod !== undefined) row.set('PaymentMethod', body.paymentMethod);
    if (body.paymentStatus !== undefined) row.set('PaymentStatus', body.paymentStatus);
    if (body.paidAmount !== undefined) row.set('PaidAmount', Math.max(0, parseFloat(String(body.paidAmount)) || 0));
    if (body.paymentDate !== undefined) row.set('PaymentDate', body.paymentDate);
    if (body.notes !== undefined) row.set('Notes', body.notes);
    if (body.roomNumber !== undefined) row.set('RoomNumber', body.roomNumber);
    await withSheetRetry(() => row.save());
    invalidateSheetCache('SaunaBookings');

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

    memorySaunaBookings = memorySaunaBookings.filter(b => b.id !== id);

    const sheet = await getSaunaSheet();
    const rows = await getSheetRows(sheet);
    const row = rows.find((r: any) => r.get('BookingID') === id);
    if (row) {
      await withSheetRetry(() => row.delete());
      invalidateSheetCache('SaunaBookings');
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
