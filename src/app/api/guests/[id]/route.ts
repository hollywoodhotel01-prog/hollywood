import { NextResponse } from 'next/server';
import { getSheet, getSheetRows, invalidateSheetCache, withSheetRetry } from '@/lib/googleSheets';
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
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
