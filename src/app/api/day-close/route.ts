import { NextResponse } from 'next/server';
import {
  getOrCreateSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

interface SheetRowLike {
  get: (key: string) => string | undefined;
  set: (key: string, value: string | number) => void;
  save: () => Promise<void>;
}

const DAY_CLOSE_HEADERS = [
  'ClosureID',
  'Date',
  'Status',
  'ExpectedCash',
  'ActualCash',
  'ExpectedMomo',
  'ActualMomo',
  'ExpectedBank',
  'ActualBank',
  'ExpectedCard',
  'ActualCard',
  'TotalExpected',
  'TotalActual',
  'Variance',
  'TotalExpenses',
  'NetCashInHand',
  'Notes',
  'ClosedBy',
  'ClosedAt',
  'ReopenedBy',
  'ReopenedAt',
];

async function getDayClosuresSheet() {
  const sheet = await getOrCreateSheet('DayClosures', DAY_CLOSE_HEADERS);
  await loadSheetHeaderRow(sheet);
  const existing = sheet.headerValues || [];
  const missing = DAY_CLOSE_HEADERS.filter((h) => !existing.includes(h));
  if (missing.length > 0) {
    await withSheetRetry(() => sheet.setHeaderRow([...existing, ...missing]));
    invalidateSheetCache('DayClosures');
  }
  return sheet;
}

export async function GET(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'accountant', 'cashier', 'receptionist']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getDayClosuresSheet();
    const rows = (await getSheetRows(sheet, { useCache: true })) as SheetRowLike[];

    const closures = rows
      .map((row) => ({
        id: row.get('ClosureID') || '',
        date: row.get('Date') || '',
        status: (row.get('Status') || 'Closed') as 'Closed' | 'Reopened',
        expectedCash: parseFloat(row.get('ExpectedCash') || '0') || 0,
        actualCash: parseFloat(row.get('ActualCash') || '0') || 0,
        expectedMomo: parseFloat(row.get('ExpectedMomo') || '0') || 0,
        actualMomo: parseFloat(row.get('ActualMomo') || '0') || 0,
        expectedBank: parseFloat(row.get('ExpectedBank') || '0') || 0,
        actualBank: parseFloat(row.get('ActualBank') || '0') || 0,
        expectedCard: parseFloat(row.get('ExpectedCard') || '0') || 0,
        actualCard: parseFloat(row.get('ActualCard') || '0') || 0,
        totalExpected: parseFloat(row.get('TotalExpected') || '0') || 0,
        totalActual: parseFloat(row.get('TotalActual') || '0') || 0,
        variance: parseFloat(row.get('Variance') || '0') || 0,
        totalExpenses: parseFloat(row.get('TotalExpenses') || '0') || 0,
        netCashInHand: parseFloat(row.get('NetCashInHand') || '0') || 0,
        notes: row.get('Notes') || '',
        closedBy: row.get('ClosedBy') || '',
        closedAt: row.get('ClosedAt') || '',
        reopenedBy: row.get('ReopenedBy') || '',
        reopenedAt: row.get('ReopenedAt') || '',
      }))
      .filter((c) => Boolean(c.date))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    return NextResponse.json({ success: true, closures });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    if (!body.date) {
      return NextResponse.json({ success: false, error: 'Business date is required' }, { status: 400 });
    }

    const sheet = await getDayClosuresSheet();
    const rows = (await getSheetRows(sheet)) as SheetRowLike[];
    const existingRow = rows.find((r) => r.get('Date') === body.date);

    const expectedCash = Number(body.expectedCash || 0);
    const actualCash = Number(body.actualCash || 0);
    const expectedMomo = Number(body.expectedMomo || 0);
    const actualMomo = Number(body.actualMomo || 0);
    const expectedBank = Number(body.expectedBank || 0);
    const actualBank = Number(body.actualBank || 0);
    const expectedCard = Number(body.expectedCard || 0);
    const actualCard = Number(body.actualCard || 0);
    const totalExpected = expectedCash + expectedMomo + expectedBank + expectedCard;
    const totalActual = actualCash + actualMomo + actualBank + actualCard;
    const variance = totalActual - totalExpected;
    const totalExpenses = Number(body.totalExpenses || 0);
    const netCashInHand = actualCash - totalExpenses;
    const closedBy = body.closedBy || auth.staff?.email || 'Accountant';
    const closedAt = body.closedAt || new Date().toISOString();
    const closureId = body.id || `CLOSE-${body.date}`;

    if (existingRow) {
      existingRow.set('Status', 'Closed');
      existingRow.set('ExpectedCash', expectedCash);
      existingRow.set('ActualCash', actualCash);
      existingRow.set('ExpectedMomo', expectedMomo);
      existingRow.set('ActualMomo', actualMomo);
      existingRow.set('ExpectedBank', expectedBank);
      existingRow.set('ActualBank', actualBank);
      existingRow.set('ExpectedCard', expectedCard);
      existingRow.set('ActualCard', actualCard);
      existingRow.set('TotalExpected', totalExpected);
      existingRow.set('TotalActual', totalActual);
      existingRow.set('Variance', variance);
      existingRow.set('TotalExpenses', totalExpenses);
      existingRow.set('NetCashInHand', netCashInHand);
      existingRow.set('Notes', body.notes || '');
      existingRow.set('ClosedBy', closedBy);
      existingRow.set('ClosedAt', closedAt);
      await withSheetRetry(() => existingRow.save());
    } else {
      await withSheetRetry(() =>
        sheet.addRow({
          ClosureID: closureId,
          Date: body.date,
          Status: 'Closed',
          ExpectedCash: expectedCash,
          ActualCash: actualCash,
          ExpectedMomo: expectedMomo,
          ActualMomo: actualMomo,
          ExpectedBank: expectedBank,
          ActualBank: actualBank,
          ExpectedCard: expectedCard,
          ActualCard: actualCard,
          TotalExpected: totalExpected,
          TotalActual: totalActual,
          Variance: variance,
          TotalExpenses: totalExpenses,
          NetCashInHand: netCashInHand,
          Notes: body.notes || '',
          ClosedBy: closedBy,
          ClosedAt: closedAt,
          ReopenedBy: '',
          ReopenedAt: '',
        })
      );
    }

    invalidateSheetCache('DayClosures');

    return NextResponse.json({
      success: true,
      closure: {
        id: closureId,
        date: body.date,
        status: 'Closed',
        expectedCash,
        actualCash,
        expectedMomo,
        actualMomo,
        expectedBank,
        actualBank,
        expectedCard,
        actualCard,
        totalExpected,
        totalActual,
        variance,
        totalExpenses,
        netCashInHand,
        notes: body.notes || '',
        closedBy,
        closedAt,
      },
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireStaff(req, ['admin', 'manager', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    if (!body.date) {
      return NextResponse.json({ success: false, error: 'Business date is required' }, { status: 400 });
    }

    const sheet = await getDayClosuresSheet();
    const rows = (await getSheetRows(sheet)) as SheetRowLike[];
    const existingRow = rows.find((r) => r.get('Date') === body.date);

    if (!existingRow) {
      return NextResponse.json({ success: false, error: 'Closure record not found' }, { status: 404 });
    }

    const reopenedBy = body.reopenedBy || auth.staff?.email || 'Accountant';
    const reopenedAt = new Date().toISOString();
    existingRow.set('Status', 'Reopened');
    existingRow.set('ReopenedBy', reopenedBy);
    existingRow.set('ReopenedAt', reopenedAt);
    if (body.reason) {
      const prevNotes = existingRow.get('Notes') || '';
      existingRow.set('Notes', prevNotes ? `${prevNotes} | Reopened: ${body.reason}` : `Reopened: ${body.reason}`);
    }

    await withSheetRetry(() => existingRow.save());
    invalidateSheetCache('DayClosures');

    return NextResponse.json({ success: true, date: body.date, status: 'Reopened', reopenedBy, reopenedAt });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
