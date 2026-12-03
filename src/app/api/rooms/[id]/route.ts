import { NextResponse } from 'next/server';
import { getSheet } from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaff(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const body = await req.json();
    const sheet = await getSheet('Rooms');
    await sheet.loadHeaderRow();
    if (!sheet.headerValues.includes('Price')) {
      await sheet.setHeaderRow([...sheet.headerValues, 'Price']);
    }
    const rows = await sheet.getRows();
    const row = rows.find((r: any) => r.get('RoomID') === id);
    if (!row) return NextResponse.json({ success: false, error: 'Room not found' }, { status: 404 });
    if (body.status !== undefined) row.set('Status', body.status);
    if (body.type !== undefined) row.set('Type', body.type);
    if (body.housekeeper !== undefined) row.set('Housekeeper', body.housekeeper);
    if (body.price !== undefined) row.set('Price', body.price);
    await row.save();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaff(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const sheet = await getSheet('Rooms');
    const rows = await sheet.getRows();
    const row = rows.find((r: any) => r.get('RoomID') === id);
    if (!row) return NextResponse.json({ success: false, error: 'Room not found' }, { status: 404 });
    await row.delete();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
