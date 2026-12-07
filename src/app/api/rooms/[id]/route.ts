import { NextResponse } from 'next/server';
import {
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaff(req, ["admin", "manager", "receptionist"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const body = await req.json();
    const sheet = await getSheet('Rooms');
    await loadSheetHeaderRow(sheet);
    if (!sheet.headerValues.includes('Price')) {
      await withSheetRetry(() => sheet.setHeaderRow([...sheet.headerValues, 'Price']));
      invalidateSheetCache('Rooms');
    }
    const rows = await getSheetRows(sheet);
    const targetId = String(id).trim();
    const row = rows.find(
      (r: { get: (key: string) => unknown }) => String(r.get('RoomID') || '').trim() === targetId
    );
    if (!row) return NextResponse.json({ success: false, error: 'Room not found' }, { status: 404 });
    if (body.status !== undefined) row.set('Status', body.status);
    if (body.type !== undefined) row.set('Type', body.type);
    if (body.housekeeper !== undefined) row.set('Housekeeper', body.housekeeper);
    if (body.price !== undefined) row.set('Price', body.price);
    await withSheetRetry(() => row.save());
    invalidateSheetCache('Rooms');
    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    console.error('PUT /api/rooms/[id] error:', e);
    const msg = e instanceof Error ? e.message : 'Failed to update room';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaff(req, ["admin", "manager", "receptionist"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const sheet = await getSheet('Rooms');
    await loadSheetHeaderRow(sheet);
    const rows = await getSheetRows(sheet);
    const targetId = String(id).trim();
    const row = rows.find(
      (r: { get: (key: string) => unknown }) => String(r.get('RoomID') || '').trim() === targetId
    );
    if (!row) return NextResponse.json({ success: false, error: 'Room not found' }, { status: 404 });
    await withSheetRetry(() => row.delete());
    invalidateSheetCache('Rooms');
    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    console.error('DELETE /api/rooms/[id] error:', e);
    const msg = e instanceof Error ? e.message : 'Failed to delete room';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
