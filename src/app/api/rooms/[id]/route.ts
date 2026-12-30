import { NextResponse } from 'next/server';
import {
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

type SheetRow = {
  get: (key: string) => unknown;
  set: (key: string, value: unknown) => void;
  save: () => Promise<void>;
  delete: () => Promise<void>;
};

function findRoomRowById(rows: SheetRow[], rawId: string): SheetRow | undefined {
  const targetId = String(rawId).trim();
  const exact = rows.find((r) => String(r.get('RoomID') || '').trim() === targetId);
  if (exact) return exact;

  // Handle client-deduplicated IDs like "6-dup2" created when the sheet has duplicate RoomIDs
  const dupMatch = targetId.match(/^(.+)-dup(\d+)$/);
  if (dupMatch) {
    const baseId = dupMatch[1].trim();
    const occurrenceIndex = Math.max(1, parseInt(dupMatch[2], 10) - 1);
    const matches = rows.filter((r) => String(r.get('RoomID') || '').trim() === baseId);
    if (matches.length > 1) {
      return matches[occurrenceIndex] || matches[matches.length - 1];
    }
  }

  return undefined;
}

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
    const rows = (await getSheetRows(sheet)) as SheetRow[];
    const row = findRoomRowById(rows, decodeURIComponent(id));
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
    const rows = (await getSheetRows(sheet)) as SheetRow[];
    const row = findRoomRowById(rows, decodeURIComponent(id));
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
