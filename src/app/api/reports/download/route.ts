import { NextResponse } from 'next/server';
import { getSheet, getSheetRows } from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';
import { getBookingCollectedAmount, getEventCollectedAmount, getSaunaCollectedAmount, isActiveSaunaSession } from '@/lib/financeCalculations';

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
    const [bookingsSheet, eventsSheet, expensesSheet, otherRevenuesSheet] = await Promise.all([
      getSheet('Bookings'),
      getSheet('Events'),
      getSheet('Expenses'),
      getSheet('OtherRevenues')
    ]);

    const [bookingsRows, eventsRows, expensesRows, otherRevenuesRows] = await Promise.all([
      getSheetRows(bookingsSheet, { useCache: true }),
      getSheetRows(eventsSheet, { useCache: true }),
      getSheetRows(expensesSheet, { useCache: true }),
      getSheetRows(otherRevenuesSheet, { useCache: true })
    ]);

    let saunaRows: any[] = [];
    try {
      const saunaSheet = await getSheet('SaunaBookings');
      saunaRows = await getSheetRows(saunaSheet, { useCache: true });
    } catch {
      // Sauna sheet might not exist yet if empty
    }

    let advanceRows: any[] = [];
    try {
      const advSheet = await getSheet('CustomerAdvances');
      advanceRows = await getSheetRows(advSheet, { useCache: true });
    } catch {
      // CustomerAdvances sheet might not exist yet
    }

    // CSV Header
    let csv = "Date,Type,Category/Source,Description,Amount (RWF)\n";

    // Bookings (Revenues / Advances - actually collected)
    bookingsRows.forEach((row: any) => {
      const status = row.get('Status') || '';
      if (status !== 'Cancelled') {
        const checkIn = row.get('AdvanceDate') || row.get('CheckInDate') || row.get('CheckIn') || '';
        const roomType = row.get('RoomType') || '';
        const guestName = row.get('GuestName') || '';
        const paymentStatus = row.get('PaymentStatus') || 'Full Paid';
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
          csv += csvRow([checkIn, 'Revenue', 'Room Booking', `${roomType} - ${guestName} (${status}, ${paymentStatus})`, collected]);
        }
      }
    });

    // Customer Advances (Deposits)
    advanceRows.forEach((row: any) => {
      const date = row.get('DepositDate') || '';
      const guestName = row.get('GuestName') || '';
      const amount = row.get('TotalAmount') || '0';
      const notes = row.get('Notes') || 'Customer Advance Deposit';
      csv += csvRow([date, 'Advance Deposit', 'Customer Advance', `${guestName} - ${notes}`, amount]);
    });

    // Sauna Sessions (Revenues - Confirmed & Completed, paid/partially paid)
    saunaRows.forEach((row: any) => {
      const status = row.get('Status') || '';
      if (isActiveSaunaSession(status)) {
        const date = row.get('Date') || '';
        const sessionType = row.get('SessionType') || 'Sauna';
        const guestName = row.get('GuestName') || '';
        const paymentStatus = row.get('PaymentStatus') || 'Not Yet Paid';
        const rawAmount = parseFloat(row.get('Amount') || row.get('Price') || '0') || 0;
        const collected = getSaunaCollectedAmount({
          status,
          paymentStatus,
          amount: rawAmount,
        });
        if (collected > 0) {
          csv += csvRow([date, 'Revenue', 'Sauna & Spa', `${sessionType} - ${guestName} (${status}, ${paymentStatus})`, collected]);
        }
      }
    });

    // Conferences (Revenues - Confirmed & Completed, paid/partially paid)
    eventsRows.forEach((row: any) => {
      const status = row.get('Status') || '';
      if (status === 'Confirmed' || status === 'Completed') {
        const date = row.get('Date') || '';
        const eventType = row.get('EventType') || '';
        const contact = row.get('ContactName') || '';
        const paymentStatus = row.get('PaymentStatus') || 'Not Yet Paid';
        const rawAmount = parseFloat(row.get('Amount') || '0') || 0;
        const collected = getEventCollectedAmount({
          status,
          paymentStatus,
          amount: rawAmount,
        });
        if (collected > 0) {
          csv += csvRow([date, 'Revenue', 'Conference/Event', `${eventType} - ${contact} (${status}, ${paymentStatus})`, collected]);
        }
      }
    });

    // Other Revenues (Revenues)
    otherRevenuesRows.forEach((row: any) => {
      const date = row.get('Date') || '';
      // Only extract YYYY-MM-DD if ISO string
      const dateStr = date.split('T')[0];
      const source = row.get('Source') || '';
      const desc = row.get('Description') || '';
      const amount = row.get('Amount') || '0';
      csv += csvRow([dateStr, 'Revenue', source, desc, amount]);
    });

    // Expenses (Expenditures)
    expensesRows.forEach((row: any) => {
      const date = row.get('Date') || '';
      const dateStr = date.split('T')[0];
      const category = row.get('Category') || '';
      const desc = row.get('Description') || '';
      const amount = row.get('Amount') || '0';
      csv += csvRow([dateStr, 'Expense', category, desc, amount]);
    });


    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="Hotel_Financial_Report.csv"',
      },
    });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
