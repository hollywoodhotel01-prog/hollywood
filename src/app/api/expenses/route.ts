import { NextResponse } from 'next/server';
import { getSheet, getSheetRows, invalidateSheetCache, withSheetRetry } from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getSheet('Expenses');
    const rows = await getSheetRows(sheet, { useCache: true });
    const expenses = rows.map((row: any) => ({
      id: row.get('ID'),
      category: row.get('Category'),
      description: row.get('Description'),
      amount: parseFloat(row.get('Amount') || '0'),
      date: row.get('Date'),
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
    const sheet = await getSheet('Expenses');
    await withSheetRetry(() =>
      sheet.addRow({
        ID: body.id,
        Category: body.category,
        Description: body.description,
        Amount: body.amount,
        Date: body.date,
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

    const sheet = await getSheet('Expenses');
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
