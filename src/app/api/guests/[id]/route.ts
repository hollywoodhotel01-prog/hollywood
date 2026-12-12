import { NextResponse } from 'next/server';
import {
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  withSheetRetry,
} from '@/lib/googleSheets';
import { extractIsoDate } from '@/lib/dateFilters';
import { requireStaff } from '@/lib/apiAuth';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaff(req, ["admin", "manager", "receptionist"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const sheet = await getSheet('InHouseGuests');
    const rows = await getSheetRows(sheet);
    const row = rows.find((r: any) => r.get('GuestID') === id);
    if (!row) return NextResponse.json({ success: false, error: 'Guest not found' }, { status: 404 });
    const roomAssigned = row.get('RoomAssigned');
    const bookingId = String(row.get('BookingID') || '').trim();
    const guestName = String(row.get('FullName') || '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ');
    const guestCheckIn = extractIsoDate(row.get('CheckInDate'));
    await withSheetRetry(() => row.delete());
    invalidateSheetCache('InHouseGuests');
    // Set room back to Available
    const roomSheet = await getSheet('Rooms');
    const roomRows = await getSheetRows(roomSheet);
    const roomRow = roomRows.find((r: any) => r.get('RoomID') === roomAssigned);
    if (roomRow) {
      roomRow.set('Status', 'Available');
      await withSheetRetry(() => roomRow.save());
      invalidateSheetCache('Rooms');
    }
    // Fail-safe sync: mark linked open room booking as Completed on check-out
    try {
      const bookingsSheet = await getSheet('Bookings');
      await loadSheetHeaderRow(bookingsSheet);
      const bookingRows = (await getSheetRows(bookingsSheet)) as Array<{
        get: (key: string) => unknown;
        set: (key: string, val: unknown) => void;
        save: () => Promise<void>;
      }>;
      const linkedRow =
        (bookingId
          ? bookingRows.find(
              (bRow) => String(bRow.get('BookingID') || '').trim() === bookingId
            )
          : undefined) ||
        bookingRows.find((bRow) => {
          const st = String(bRow.get('Status') || '');
          if (st !== 'Confirmed') return false;
          const bName = String(bRow.get('GuestName') || '')
            .toLowerCase()
            .trim()
            .replace(/\s+/g, ' ');
          if (!guestName || bName !== guestName) return false;
          const bCheckIn = extractIsoDate(String(bRow.get('CheckInDate') || ''));
          return !guestCheckIn || !bCheckIn || bCheckIn === guestCheckIn;
        });
      if (linkedRow) {
        const currentStatus = String(linkedRow.get('Status') || '');
        if (currentStatus === 'Confirmed' || currentStatus === 'Pending') {
          linkedRow.set('Status', 'Completed');
          await withSheetRetry(() => linkedRow.save());
          invalidateSheetCache('Bookings');
        }
      }
    } catch (syncErr) {
      console.error('Failed to auto-complete booking on guest check-out:', syncErr);
    }
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
