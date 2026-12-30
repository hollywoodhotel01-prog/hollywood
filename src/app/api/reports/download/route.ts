import { NextResponse } from 'next/server';
import { getSheet, getSheetRows } from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';
import {
  getBookingCollectedAmount,
  getEventCollectedAmount,
  getSaunaCollectedAmount,
  isActiveSaunaSession,
} from '@/lib/financeCalculations';
import { extractIsoDate } from '@/lib/dateFilters';

function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function csvRow(cells: unknown[]): string {
  return cells.map(csvCell).join(',') + '\n';
}

export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "accountant"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const startFilter = extractIsoDate(url.searchParams.get('start'));
    const endFilter = extractIsoDate(url.searchParams.get('end'));
    const matchesRange = (rawDate?: string | null) => {
      if (!startFilter && !endFilter) return true;
      const iso = extractIsoDate(rawDate);
      if (!iso) return false;
      if (startFilter && iso < startFilter) return false;
      if (endFilter && iso > endFilter) return false;
      return true;
    };

    const [bookingsSheet, eventsSheet, expensesSheet, otherRevenuesSheet] = await Promise.all([
      getSheet('Bookings'),
      getSheet('Events'),
      getSheet('Expenses'),
      getSheet('OtherRevenues'),
    ]);

    const [bookingsRows, eventsRows, expensesRows, otherRevenuesRows] = await Promise.all([
      getSheetRows(bookingsSheet, { useCache: true }),
      getSheetRows(eventsSheet, { useCache: true }),
      getSheetRows(expensesSheet, { useCache: true }),
      getSheetRows(otherRevenuesSheet, { useCache: true }),
    ]);

    const safeRows = async (sheetTitle: string) => {
      try {
        const s = await getSheet(sheetTitle);
        return await getSheetRows(s, { useCache: true });
      } catch {
        return [];
      }
    };

    const [saunaRows, advanceRows, receiptRows, dailyPosRows, posCreditRows] = await Promise.all([
      safeRows('SaunaBookings'),
      safeRows('CustomerAdvances'),
      safeRows('Receipts'),
      safeRows('DailyReports'),
      safeRows('PosCredits'),
    ]);

    const invoicedBookingIds = new Set<string>(
      receiptRows
        .map((r: any) => String(r.get('OrderID') || r.get('order_id') || '').trim())
        .filter(Boolean)
    );

    // UTF-8 BOM + Header
    let csv = "\uFEFFDate,Type,Category/Source,PaymentMethod,Reference,Description,Amount (RWF)\n";

    // Bookings (excluding Cancelled and bookings already settled via Receipts)
    bookingsRows.forEach((row: any) => {
      const status = row.get('Status') || '';
      const bookingId = String(row.get('BookingID') || '').trim();
      if (status !== 'Cancelled' && !invoicedBookingIds.has(bookingId)) {
        const payDate = extractIsoDate(row.get('AdvanceDate') || row.get('CreatedAt') || row.get('CheckInDate') || row.get('CheckIn')) || '';
        if (!matchesRange(payDate)) return;
        const roomType = row.get('RoomType') || '';
        const guestName = row.get('GuestName') || '';
        const paymentStatus = row.get('PaymentStatus') || 'Full Paid';
        const paymentMethod = row.get('PaymentMethod') || 'Cash';
        const amount = parseFloat(row.get('Amount') || '0') || 0;
        const rawAdv = row.get('AdvancePaid');
        const advancePaid = rawAdv !== undefined && rawAdv !== '' ? (parseFloat(rawAdv) || 0) : undefined;
        const collected = getBookingCollectedAmount({
          status,
          paymentStatus,
          amount,
          advancePaid,
        });
        if (collected > 0) {
          csv += csvRow([payDate, 'Cash Inflow', 'Room Booking', paymentMethod, bookingId, `${roomType} - ${guestName} (${status}, ${paymentStatus})`, collected]);
        }
      }
    });

    // Official Receipts (Paid Invoices — exclude Advance Credit settlements to avoid cash double-counting)
    receiptRows.forEach((row: any) => {
      const payStatus = row.get('PaymentStatus') || row.get('payment_status') || 'PAID';
      if (payStatus === 'REFUNDED') return;
      const method = String(row.get('PaymentMethod') || row.get('payment_method') || 'Cash');
      const txnRef = String(row.get('TransactionRef') || row.get('transaction_reference') || '');
      if (method === 'ADVANCE_CREDIT' || txnRef.startsWith('ADV-SETTLE-')) return;
      const payDate = extractIsoDate(row.get('PaymentDate') || row.get('payment_date')) || '';
      if (!matchesRange(payDate)) return;
      const amt = parseFloat(row.get('AmountReceived') || row.get('amount_received') || '0') || 0;
      if (amt > 0) {
        const recNum = row.get('ReceiptNumber') || row.get('receipt_number') || '';
        const invNum = row.get('InvoiceNumber') || row.get('invoice_reference_id') || '';
        const customer = row.get('CustomerName') || row.get('customer_name') || 'Client';
        csv += csvRow([payDate, 'Cash Inflow', 'Invoice Receipt', method, recNum, `${customer} (${invNum})`, amt]);
      }
    });

    // Customer Advances (Deposits & Refunds)
    advanceRows.forEach((row: any) => {
      const date = extractIsoDate(row.get('DepositDate')) || '';
      const guestName = row.get('GuestName') || '';
      const amount = parseFloat(row.get('TotalAmount') || '0') || 0;
      const method = row.get('PaymentMethod') || 'Cash';
      const advId = row.get('AdvanceID') || '';
      const notes = row.get('Notes') || 'Customer Advance Deposit';
      if (matchesRange(date) && amount > 0) {
        csv += csvRow([date, 'Advance Deposit', 'Customer Advance', method, advId, `${guestName} - ${notes}`, amount]);
      }
      const status = row.get('Status') || '';
      const refundedAmt = parseFloat(row.get('RefundedAmount') || '0') || 0;
      const refDate = extractIsoDate(row.get('RefundDate') || date) || '';
      if (status === 'Refunded' && refundedAmt > 0 && matchesRange(refDate)) {
        csv += csvRow([refDate, 'Advance Refund', 'Customer Advance Refund', method, advId, `${guestName} - ${row.get('RefundReason') || 'Refund'}`, -refundedAmt]);
      }
    });

    // Sauna Sessions
    saunaRows.forEach((row: any) => {
      const status = row.get('Status') || '';
      if (isActiveSaunaSession(status)) {
        const date = extractIsoDate(row.get('PaymentDate') || row.get('Date')) || '';
        if (!matchesRange(date)) return;
        const sessionType = row.get('SessionType') || 'Sauna';
        const guestName = row.get('GuestName') || '';
        const paymentStatus = row.get('PaymentStatus') || 'Not Yet Paid';
        const paymentMethod = row.get('PaymentMethod') || 'Cash';
        const rawAmount = parseFloat(row.get('Amount') || row.get('Price') || '0') || 0;
        const rawPaid = row.get('PaidAmount');
        const paidAmount = rawPaid !== undefined && rawPaid !== '' ? (parseFloat(rawPaid) || 0) : undefined;
        const collected = getSaunaCollectedAmount({
          status,
          paymentStatus,
          amount: rawAmount,
          paidAmount,
        });
        if (collected > 0) {
          csv += csvRow([date, 'Cash Inflow', 'Sauna & Wellness', paymentMethod, row.get('BookingID') || '', `${sessionType} - ${guestName} (${status}, ${paymentStatus})`, collected]);
        }
      }
    });

    // Conferences / Events
    eventsRows.forEach((row: any) => {
      const status = row.get('Status') || '';
      if (status === 'Confirmed' || status === 'Completed') {
        const date = extractIsoDate(row.get('PaymentDate') || row.get('Date')) || '';
        if (!matchesRange(date)) return;
        const eventType = row.get('EventType') || '';
        const contact = row.get('ContactName') || '';
        const paymentStatus = row.get('PaymentStatus') || 'Not Yet Paid';
        const paymentMethod = row.get('PaymentMethod') || 'Cash';
        const rawAmount = parseFloat(row.get('Amount') || '0') || 0;
        const rawPaid = row.get('PaidAmount');
        const paidAmount = rawPaid !== undefined && rawPaid !== '' ? (parseFloat(rawPaid) || 0) : undefined;
        const collected = getEventCollectedAmount({
          status,
          paymentStatus,
          amount: rawAmount,
          paidAmount,
        });
        if (collected > 0) {
          csv += csvRow([date, 'Cash Inflow', 'Conference/Event', paymentMethod, row.get('EventID') || '', `${eventType} - ${contact} (${status}, ${paymentStatus})`, collected]);
        }
      }
    });

    // Dining & Bar POS (Collected only — excludes unpaid IDENI credit)
    dailyPosRows.forEach((row: any) => {
      const dateStr = extractIsoDate(row.get('Date')) || '';
      if (!matchesRange(dateStr)) return;
      const totalSales = parseFloat(row.get('TotalSales') || '0') || 0;
      const hasWp = String(row.get('HasWorkPeriod') || '').toLowerCase() === 'true';
      const cashAmt = parseFloat(row.get('CashAmount') || '0') || 0;
      const codePosAmt = parseFloat(row.get('CodePosAmount') || '0') || 0;
      const cardAmt = parseFloat(row.get('CardAmount') || '0') || 0;
      const bankAmt = parseFloat(row.get('BankTransferAmount') || '0') || 0;
      const creditAmt = parseFloat(row.get('CreditAmount') || '0') || 0;
      const rawCollected = row.get('CollectedAmount');
      const collected = hasWp
        ? rawCollected !== undefined && rawCollected !== ''
          ? parseFloat(rawCollected) || 0
          : Math.max(0, totalSales - creditAmt)
        : totalSales;

      if (hasWp && (cashAmt > 0 || codePosAmt > 0 || cardAmt > 0 || bankAmt > 0)) {
        if (cashAmt > 0) csv += csvRow([dateStr, 'Cash Inflow', 'Dining & Bar (POS)', 'Cash', `POS-${dateStr}`, 'SimbaPOS Cash Sales', cashAmt]);
        if (codePosAmt > 0) csv += csvRow([dateStr, 'Cash Inflow', 'Dining & Bar (POS)', 'Mobile Money', `POS-${dateStr}`, 'SimbaPOS CODE/POS Sales', codePosAmt]);
        if (cardAmt > 0) csv += csvRow([dateStr, 'Cash Inflow', 'Dining & Bar (POS)', 'Card', `POS-${dateStr}`, 'SimbaPOS Card Sales', cardAmt]);
        if (bankAmt > 0) csv += csvRow([dateStr, 'Cash Inflow', 'Dining & Bar (POS)', 'Bank Transfer', `POS-${dateStr}`, 'SimbaPOS Bank Sales', bankAmt]);
      } else if (collected > 0) {
        csv += csvRow([dateStr, 'Cash Inflow', 'Dining & Bar (POS)', 'Cash', `POS-${dateStr}`, 'SimbaPOS Sales', collected]);
      }
    });

    // POS Credit (IDENI) Payments Collected in Range
    posCreditRows.forEach((row: any) => {
      const creditId = String(row.get('CreditID') || '').trim();
      const customerName = String(row.get('CustomerName') || 'POS Credit').replace(/^'/, '');
      let payments: any[] = [];
      try {
        const parsed = JSON.parse(row.get('PaymentsJson') || '[]');
        if (Array.isArray(parsed)) payments = parsed;
      } catch {}
      payments.forEach((p: any) => {
        const payDate = extractIsoDate(p.date) || '';
        const amt = parseFloat(String(p.amount || 0)) || 0;
        if (!matchesRange(payDate) || amt <= 0) return;
        csv += csvRow([
          payDate,
          'Cash Inflow',
          'POS Credit (IDENI) Collection',
          p.paymentMethod || 'Cash',
          p.reference || creditId,
          `${p.paidBy || customerName}${p.note ? ` - ${p.note}` : ''}`,
          amt,
        ]);
      });
    });

    // Other Revenues
    otherRevenuesRows.forEach((row: any) => {
      const dateStr = extractIsoDate(row.get('Date')) || '';
      if (!matchesRange(dateStr)) return;
      const source = row.get('Source') || '';
      const desc = row.get('Description') || '';
      const method = row.get('PaymentMethod') || 'Cash';
      const ref = row.get('Reference') || row.get('ID') || '';
      const amount = parseFloat(row.get('Amount') || '0') || 0;
      if (amount > 0) {
        csv += csvRow([dateStr, 'Cash Inflow', source, method, ref, desc, amount]);
      }
    });

    // Expenses
    expensesRows.forEach((row: any) => {
      const dateStr = extractIsoDate(row.get('Date')) || '';
      if (!matchesRange(dateStr)) return;
      const category = row.get('Category') || '';
      const desc = row.get('Description') || '';
      const method = row.get('PaymentMethod') || 'Cash';
      const ref = row.get('Reference') || row.get('ID') || '';
      const amount = parseFloat(row.get('Amount') || '0') || 0;
      if (amount > 0) {
        csv += csvRow([dateStr, 'Expense', category, method, ref, desc, -amount]);
      }
    });

    const filenameSuffix = startFilter && endFilter ? `_${startFilter}_to_${endFilter}` : '';
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="Hollywood_Hotel_Financial_Report${filenameSuffix}.csv"`,
      },
    });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
