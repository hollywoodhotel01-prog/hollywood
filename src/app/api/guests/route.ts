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
import { requireStaff } from '@/lib/apiAuth';

export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "receptionist"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getSheet('InHouseGuests');
    await loadSheetHeaderRow(sheet);
    const rows = await getSheetRows(sheet, { useCache: true });
    const guests = rows.map((row: any) => ({
      id: row.get('GuestID'),
      bookingId: row.get('BookingID') || undefined,
      fullName: row.get('FullName'),
      idNumber: unsanitizeSheetText(row.get('IDNumber')),
      phone: unsanitizeSheetText(row.get('Phone')),
      nationality: row.get('Nationality'),
      roomAssigned: row.get('RoomAssigned'),
      guestCount: parseInt(row.get('GuestCount') || '1'),
      checkIn: row.get('CheckInDate'),
      checkOut: row.get('CheckOutDate'),
      checkedInAt: row.get('CheckedInAt'),
    }));
    return NextResponse.json({ success: true, guests });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "receptionist"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    if (!body.id || !body.fullName || !body.roomAssigned) {
      return NextResponse.json({ success: false, error: 'Guest ID, fullName, and roomAssigned are required' }, { status: 400 });
    }
    const sheet = await getSheet('InHouseGuests');
    await loadSheetHeaderRow(sheet);
    if (!sheet.headerValues.includes('BookingID')) {
      await withSheetRetry(() => sheet.setHeaderRow([...sheet.headerValues, 'BookingID']));
      invalidateSheetCache('InHouseGuests');
    }
    await withSheetRetry(() =>
      sheet.addRow({
        GuestID: body.id,
        BookingID: body.bookingId || '',
        FullName: body.fullName,
        IDNumber: sanitizeSheetText(body.idNumber || ''),
        Phone: sanitizeSheetText(body.phone || ''),
        Nationality: body.nationality,
        RoomAssigned: body.roomAssigned,
        GuestCount: body.guestCount,
        CheckInDate: body.checkIn,
        CheckOutDate: body.checkOut,
        CheckedInAt: body.checkedInAt,
      })
    );
    invalidateSheetCache('InHouseGuests');
    // Also update room status to Occupied
    const roomSheet = await getSheet('Rooms');
    const roomRows = await getSheetRows(roomSheet);
    const roomRow = roomRows.find((r: any) => r.get('RoomID') === body.roomAssigned);
    if (roomRow) {
      roomRow.set('Status', 'Occupied');
      await withSheetRetry(() => roomRow.save());
      invalidateSheetCache('Rooms');
    }
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
