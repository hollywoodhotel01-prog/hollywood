import { NextResponse } from 'next/server';
import {
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sheet = await getSheet('Receipts');
    await loadSheetHeaderRow(sheet);
    const rows = await getSheetRows(sheet, { useCache: true });
    const receipts = rows.map((row: any) => {
      let customer = { customer_id: '', name: '', email: '' };
      let vendor = { name: '', email: '', phone: '', address: '', tax_id: '' };

      try {
        if (row.get('CustomerJSON')) customer = JSON.parse(row.get('CustomerJSON'));
        if (row.get('VendorJSON')) vendor = JSON.parse(row.get('VendorJSON'));
      } catch (e) {
        console.warn("Failed to parse JSON for receipt:", row.get('ReceiptNumber'), e);
      }

      return {
        id: row.get('ID'),
        receipt_number: row.get('ReceiptNumber'),
        invoice_reference_id: row.get('InvoiceReferenceID'),
        order_id: row.get('OrderID'),
        payment_date: row.get('PaymentDate'),
        currency: row.get('Currency') || 'RWF',
        payment_method: row.get('PaymentMethod'),
        transaction_reference: row.get('TransactionReference'),
        amount_received: parseFloat(row.get('AmountReceived') || '0'),
        total_invoice_amount: parseFloat(row.get('TotalInvoiceAmount') || '0'),
        total_paid_to_date: parseFloat(row.get('TotalPaidToDate') || '0'),
        remaining_balance: parseFloat(row.get('RemainingBalance') || '0'),
        payment_status: row.get('PaymentStatus'),
        notes: row.get('Notes'),
        created_at: row.get('CreatedAt'),
        customer,
        vendor
      };
    });
    return NextResponse.json({ success: true, receipts });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    if (!body.id || !body.receipt_number) {
      return NextResponse.json({ success: false, error: 'Receipt ID and receipt_number are required' }, { status: 400 });
    }
    const sheet = await getSheet('Receipts');
    await loadSheetHeaderRow(sheet);
    if (!sheet.headerValues.includes('Currency')) {
      await withSheetRetry(() => sheet.setHeaderRow([...sheet.headerValues, 'Currency']));
      invalidateSheetCache('Receipts');
    }
    await withSheetRetry(() =>
      sheet.addRow({
        ID: body.id,
        ReceiptNumber: body.receipt_number,
        InvoiceReferenceID: body.invoice_reference_id,
        OrderID: body.order_id || '',
        PaymentDate: body.payment_date,
        Currency: body.currency || 'RWF',
        PaymentMethod: body.payment_method,
        TransactionReference: body.transaction_reference,
        AmountReceived: body.amount_received,
        TotalInvoiceAmount: body.total_invoice_amount,
        TotalPaidToDate: body.total_paid_to_date,
        RemainingBalance: body.remaining_balance,
        PaymentStatus: body.payment_status,
        Notes: body.notes || '',
        CreatedAt: body.created_at || new Date().toISOString(),
        CustomerJSON: JSON.stringify(body.customer || {}),
        VendorJSON: JSON.stringify(body.vendor || {})
      })
    );
    invalidateSheetCache('Receipts');
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
// Trigger rebuild
