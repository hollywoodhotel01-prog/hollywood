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
import { sendBookingNotificationEmail } from '@/lib/email';
import { sortRecentFirst } from '@/lib/sortRecent';
import { extractIsoDate, getTodayIso } from '@/lib/dateFilters';

export async function GET(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'receptionist', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getSheet('Bookings');
    await loadSheetHeaderRow(sheet);
    const rows = await getSheetRows(sheet, { useCache: true });
    const seenIds = new Set<string>();
    const bookings = rows.map((row: any, idx: number) => {
      const amount = parseFloat(row.get('Amount') || '0') || 0;
      const paymentStatus = row.get('PaymentStatus') || 'Full Paid';
      const rawAdvance = row.get('AdvancePaid');
      let advancePaid = parseFloat(rawAdvance || '0');
      if (isNaN(advancePaid) || (rawAdvance === undefined && paymentStatus === 'Full Paid')) {
        advancePaid = paymentStatus === 'Full Paid' ? amount : 0;
      }
      const rawAdvanceDate = row.get('AdvanceDate') || '';
      const createdIso = extractIsoDate(row.get('CreatedAt') || '') || '';
      const advanceDate =
        advancePaid > 0
          ? rawAdvanceDate || createdIso || row.get('CheckInDate') || ''
          : '';
      const consumedAmount = parseFloat(row.get('ConsumedAmount') || '0') || 0;

      const rawId = String(row.get('BookingID') || `ROW-${idx + 2}`);
      let uniqueId = rawId;
      if (seenIds.has(uniqueId)) {
        uniqueId = `${rawId}-r${idx + 2}`;
      }
      seenIds.add(uniqueId);

      return {
        id: uniqueId,
        guestName: row.get('GuestName'),
        email: unsanitizeSheetText(row.get('Email') || ''),
        phone: unsanitizeSheetText(row.get('Phone')),
        roomType: row.get('RoomType'),
        numberOfRooms: parseInt(row.get('NumberOfRooms') || '1', 10),
        checkIn: row.get('CheckInDate'),
        checkOut: row.get('CheckOutDate'),
        price: parseFloat(row.get('Price') || '0') || 0,
        days: parseInt(row.get('Days') || '1', 10) || 1,
        discount: parseFloat(row.get('Discount') || '0') || 0,
        amount,
        status: row.get('Status') || 'Pending',
        paymentMethod: row.get('PaymentMethod') || 'Cash',
        paymentStatus,
        advancePaid,
        advanceDate,
        consumedAmount,
        guestCount: parseInt(row.get('GuestCount') || '0', 10) || undefined,
        specialRequests: unsanitizeSheetText(row.get('SpecialRequests') || ''),
        paymentProofName: unsanitizeSheetText(row.get('PaymentProofName') || ''),
        createdAt: row.get('CreatedAt') || '',
      };
    });
    const orderedBookings = sortRecentFirst(bookings.reverse());
    return NextResponse.json({ success: true, bookings: orderedBookings });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.id || !body.guestName || !body.roomType) {
      return NextResponse.json({ success: false, error: 'Booking ID, guestName, and roomType are required' }, { status: 400 });
    }
    const amount = Math.max(0, Number(body.amount ?? 0) || 0);
    const price = Math.max(0, Number(body.price ?? 0) || 0);
    const days = Math.max(1, parseInt(String(body.days ?? 1), 10) || 1);
    const discount = Math.max(0, Number(body.discount ?? 0) || 0);

    const sheet = await getSheet('Bookings');
    await loadSheetHeaderRow(sheet);
    const needed = ['Price', 'Days', 'Discount', 'AdvancePaid', 'AdvanceDate', 'ConsumedAmount', 'Phone', 'Email', 'GuestCount', 'SpecialRequests', 'PaymentProofName', 'CreatedAt'].filter(h => !sheet.headerValues.includes(h));
    if (needed.length > 0) {
      await withSheetRetry(() => sheet.setHeaderRow([...sheet.headerValues, ...needed]));
      invalidateSheetCache('Bookings');
    }
    const existingRows = await getSheetRows(sheet);
    const existingIds = new Set(existingRows.map((r: any) => String(r.get('BookingID') || '')));
    let bookingId = String(body.id);
    while (existingIds.has(bookingId)) {
      bookingId = `${body.id}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    }

    const staff = await getOptionalStaff(req);
    const status = staff ? (body.status || 'Pending') : 'Pending';
    const paymentStatus = staff ? (body.paymentStatus || 'Full Paid') : 'Not Yet Paid';
    const advancePaid = staff
      ? (body.advancePaid !== undefined
          ? Math.max(0, Number(body.advancePaid) || 0)
          : paymentStatus === 'Full Paid'
          ? amount
          : 0)
      : 0;
    const advanceDate =
      advancePaid > 0
        ? body.advanceDate || getTodayIso()
        : '';

    await withSheetRetry(() =>
      sheet.addRow({
        BookingID: bookingId,
        GuestName: body.guestName,
        Email: sanitizeSheetText(body.email || ''),
        Phone: sanitizeSheetText(body.phone || ''),
        RoomType: body.roomType,
        NumberOfRooms: body.numberOfRooms || 1,
        CheckInDate: body.checkIn,
        CheckOutDate: body.checkOut,
        Amount: amount,
        Status: status,
        PaymentMethod: body.paymentMethod || 'Cash',
        PaymentStatus: paymentStatus,
        Price: price,
        Days: days,
        Discount: discount,
        AdvancePaid: advancePaid,
        AdvanceDate: advanceDate,
        ConsumedAmount: body.consumedAmount || 0,
        GuestCount: body.guestCount || '',
        SpecialRequests: sanitizeSheetText(body.specialRequests || ''),
        PaymentProofName: sanitizeSheetText(body.paymentProofName || body.paymentProof?.filename || ''),
        CreatedAt: body.createdAt || new Date().toISOString(),
      })
    );
    invalidateSheetCache('Bookings');

    const isPublicBooking = body.source === 'public_booking' || !staff;
    let emailSent = false;
    if (isPublicBooking) {
      try {
        let validProof:
          | { filename: string; contentType?: string; contentBase64: string }
          | undefined;
        if (
          body.paymentProof &&
          typeof body.paymentProof.filename === 'string' &&
          typeof body.paymentProof.contentBase64 === 'string' &&
          body.paymentProof.contentBase64.length > 0 &&
          body.paymentProof.contentBase64.length <= 7_500_000
        ) {
          validProof = {
            filename: body.paymentProof.filename,
            contentType:
              typeof body.paymentProof.contentType === 'string'
                ? body.paymentProof.contentType
                : undefined,
            contentBase64: body.paymentProof.contentBase64,
          };
        }

        const emailResult = await sendBookingNotificationEmail({
          id: bookingId,
          guestName: String(body.guestName),
          email: body.email ? String(body.email) : undefined,
          phone: body.phone ? String(body.phone) : undefined,
          roomType: String(body.roomType),
          numberOfRooms: Math.max(1, parseInt(String(body.numberOfRooms ?? 1), 10) || 1),
          guestCount: body.guestCount ? Number(body.guestCount) : undefined,
          checkIn: String(body.checkIn || ''),
          checkOut: String(body.checkOut || ''),
          days,
          amount,
          paymentMethod: String(body.paymentMethod || 'Pay on Arrival'),
          specialRequests: body.specialRequests ? String(body.specialRequests) : undefined,
          paymentProof: validProof,
        });
        emailSent = emailResult.sent;
      } catch (emailErr) {
        console.error('Failed to send booking notification email:', emailErr);
      }
    }

    return NextResponse.json({ success: true, id: bookingId, emailSent });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'receptionist', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const sheet = await getSheet('Bookings');
    await loadSheetHeaderRow(sheet);
    const needed = ['Price', 'Days', 'Discount', 'AdvancePaid', 'AdvanceDate', 'ConsumedAmount', 'Phone', 'Email', 'GuestCount', 'SpecialRequests', 'PaymentProofName', 'CreatedAt'].filter(h => !sheet.headerValues.includes(h));
    if (needed.length > 0) {
      await withSheetRetry(() => sheet.setHeaderRow([...sheet.headerValues, ...needed]));
      invalidateSheetCache('Bookings');
    }
    const rows = await getSheetRows(sheet);
    const rowToUpdate = rows.find((r: any) => r.get('BookingID') === body.id);
    
    if (rowToUpdate) {
      if (body.status) rowToUpdate.set('Status', body.status);
      if (body.roomType) rowToUpdate.set('RoomType', body.roomType);
      if (body.checkIn) rowToUpdate.set('CheckInDate', body.checkIn);
      if (body.checkOut) rowToUpdate.set('CheckOutDate', body.checkOut);
      if (body.email !== undefined) rowToUpdate.set('Email', sanitizeSheetText(body.email));
      if (body.phone !== undefined) rowToUpdate.set('Phone', sanitizeSheetText(body.phone));
      if (body.numberOfRooms !== undefined) rowToUpdate.set('NumberOfRooms', body.numberOfRooms);
      if (body.amount !== undefined) rowToUpdate.set('Amount', body.amount);
      if (body.price !== undefined) rowToUpdate.set('Price', body.price);
      if (body.days !== undefined) rowToUpdate.set('Days', body.days);
      if (body.discount !== undefined) rowToUpdate.set('Discount', body.discount);
      if (body.paymentMethod) rowToUpdate.set('PaymentMethod', body.paymentMethod);
      if (body.paymentStatus) rowToUpdate.set('PaymentStatus', body.paymentStatus);
      if (body.advancePaid !== undefined) rowToUpdate.set('AdvancePaid', body.advancePaid);
      if (body.advanceDate !== undefined) rowToUpdate.set('AdvanceDate', body.advanceDate);
      if (body.consumedAmount !== undefined) rowToUpdate.set('ConsumedAmount', body.consumedAmount);
      if (body.guestCount !== undefined) rowToUpdate.set('GuestCount', body.guestCount);
      if (body.specialRequests !== undefined) rowToUpdate.set('SpecialRequests', sanitizeSheetText(body.specialRequests));
      await withSheetRetry(() => rowToUpdate.save());
      invalidateSheetCache('Bookings');
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ success: false, error: "Booking not found" }, { status: 404 });
    }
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
    if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

    const sheet = await getSheet('Bookings');
    const rows = await getSheetRows(sheet);
    const targetRow = rows.find((r: any) => r.get('BookingID') === id);

    if (targetRow) {
      await withSheetRetry(() => targetRow.delete());
      invalidateSheetCache('Bookings');
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
