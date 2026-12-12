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

const EXPENSE_HEADERS = ['ID', 'Category', 'Description', 'Amount', 'Date', 'PaymentMethod', 'Reference', 'RecordedBy'];

async function getExpensesSheetWithHeaders() {
  const sheet = await getSheet('Expenses');
  await loadSheetHeaderRow(sheet);
  const existing = sheet.headerValues || [];
  const missing = EXPENSE_HEADERS.filter((h) => !existing.includes(h));
  if (missing.length > 0) {
    await withSheetRetry(() => sheet.setHeaderRow([...existing, ...missing]));
    invalidateSheetCache('Expenses');
  }
  return sheet;
}

export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getExpensesSheetWithHeaders();
    const rows = await getSheetRows(sheet, { useCache: true });
    const expenses = rows.map((row: any) => ({
      id: row.get('ID'),
      category: row.get('Category'),
      description: row.get('Description'),
      amount: parseFloat(row.get('Amount') || '0') || 0,
      date: row.get('Date'),
      paymentMethod: row.get('PaymentMethod') || 'Cash',
      reference: row.get('Reference') || '',
      recordedBy: row.get('RecordedBy') || '',
    }));
    return NextResponse.json({ success: true, expenses });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    if (!body.id || !body.category || body.amount === undefined) {
      return NextResponse.json({ success: false, error: 'ID, category, and amount are required' }, { status: 400 });
    }
    const sheet = await getExpensesSheetWithHeaders();
    await withSheetRetry(() =>
      sheet.addRow({
        ID: body.id,
        Category: body.category,
        Description: body.description || '',
        Amount: Math.max(0, parseFloat(String(body.amount)) || 0),
        Date: body.date,
        PaymentMethod: body.paymentMethod || 'Cash',
        Reference: body.reference || '',
        RecordedBy: body.recordedBy || auth.staff?.email || '',
      })
    );
    invalidateSheetCache('Expenses');
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

    const sheet = await getExpensesSheetWithHeaders();
    const rows = await getSheetRows(sheet);
    const targetRow = rows.find((r: any) => r.get('ID') === id);

    if (targetRow) {
      await withSheetRetry(() => targetRow.delete());
      invalidateSheetCache('Expenses');
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
