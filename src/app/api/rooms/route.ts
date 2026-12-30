import { NextResponse } from 'next/server';
import {
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const sheet = await getSheet('Rooms');
    await loadSheetHeaderRow(sheet);
    const rows = await getSheetRows(sheet, { useCache: true });
    const rooms = rows.map((row: any) => ({
      id: row.get('RoomID'),
      type: row.get('Type'),
      status: row.get('Status'),
      housekeeper: row.get('Housekeeper'),
      price: parseFloat(row.get('Price') || '0') || 0,
    }));
    return NextResponse.json(
      { success: true, rooms },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "receptionist"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const { id, type, status, housekeeper, price } = body;
    if (!id || !type || !status || !housekeeper) {
      return NextResponse.json({ success: false, error: 'Missing fields' }, { status: 400 });
    }
    const sheet = await getSheet('Rooms');
    await loadSheetHeaderRow(sheet);
    if (!sheet.headerValues.includes('Price')) {
      await withSheetRetry(() => sheet.setHeaderRow([...sheet.headerValues, 'Price']));
      invalidateSheetCache('Rooms');
    }
    const cleanId = String(id).trim();
    const existingRows = await getSheetRows(sheet);
    const duplicate = existingRows.find(
      (r: { get: (key: string) => unknown }) =>
        String(r.get('RoomID') || '').trim().toLowerCase() === cleanId.toLowerCase()
    );
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: `Room ${cleanId} already exists` },
        { status: 409 }
      );
    }

    await withSheetRetry(() =>
      sheet.addRow({
        RoomID: cleanId,
        Type: type,
        Status: status,
        Housekeeper: housekeeper,
        Price: price !== undefined ? price : 0,
      })
    );
    invalidateSheetCache('Rooms');
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
