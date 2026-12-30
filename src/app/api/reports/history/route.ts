import { NextResponse } from 'next/server';
import { getSheet, getSheetRows } from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

// GET /api/reports/history -> returns merged daily POS reports (Work Period + Item Sales), categories, items & monthly summary
export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "cashier", "accountant", "receptionist"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [dailyRows, categoryRows, detailRows] = await Promise.all([
      getSheet('DailyReports').then((s: any) => getSheetRows(s, { useCache: true })).catch(() => []),
      getSheet('CategorySales').then((s: any) => getSheetRows(s, { useCache: true })).catch(() => []),
      getSheet('SalesDetail').then((s: any) => getSheetRows(s, { useCache: true })).catch(() => []),
    ]);

    // Group categories by date (deduplicating by Category name, keeping latest row)
    const categoryMapsByDate: Record<string, Map<string, any>> = {};
    for (const row of categoryRows) {
      const date = String(row.get('Date') || '').trim();
      if (!date) continue;
      const category = String(row.get('Category') || 'General').trim();
      if (!categoryMapsByDate[date]) categoryMapsByDate[date] = new Map();
      categoryMapsByDate[date].set(category.toLowerCase(), {
        category,
        percent: row.get('PercentOfAmount') || '',
        value: parseFloat(row.get('Amount') || '0') || 0,
      });
    }
    const categoriesByDate: Record<string, any[]> = {};
    for (const [date, map] of Object.entries(categoryMapsByDate)) {
      categoriesByDate[date] = Array.from(map.values());
    }

    // Group items by date (deduplicating by ItemName, keeping latest row)
    const detailMapsByDate: Record<string, Map<string, any>> = {};
    for (const row of detailRows) {
      const date = String(row.get('Date') || '').trim();
      if (!date) continue;
      const item = String(row.get('ItemName') || 'Item').trim();
      if (!detailMapsByDate[date]) detailMapsByDate[date] = new Map();
      detailMapsByDate[date].set(item.toLowerCase(), {
        item,
        quantity: parseInt(row.get('Quantity') || '0', 10) || 0,
        amount: parseFloat(row.get('Amount') || '0') || 0,
      });
    }
    const detailsByDate: Record<string, any[]> = {};
    for (const [date, map] of Object.entries(detailMapsByDate)) {
      detailsByDate[date] = Array.from(map.values());
    }

    // Deduplicate DailyReports rows by Date (keeping latest UploadedAt)
    const entriesByDate = new Map<string, any>();
    for (const row of dailyRows) {
      const date = String(row.get('Date') || '').trim();
      if (!date) continue;
      const uploadedAt = String(row.get('UploadedAt') || '').trim();
      const totalSales = parseFloat(row.get('TotalSales') || '0') || 0;
      const totalItemsSold = parseInt(row.get('TotalItemsSold') || '0', 10) || 0;

      const hasWorkPeriod = String(row.get('HasWorkPeriod') || '').toLowerCase() === 'true';
      const rawHasItemSales = String(row.get('HasItemSales') || '').toLowerCase();
      const hasItemSales =
        rawHasItemSales === 'true' ||
        (rawHasItemSales === '' && (detailsByDate[date]?.length > 0 || totalItemsSold > 0));

      const cashAmount = parseFloat(row.get('CashAmount') || '0') || 0;
      const codePosAmount = parseFloat(row.get('CodePosAmount') || '0') || 0;
      const cardAmount = parseFloat(row.get('CardAmount') || '0') || 0;
      const bankTransferAmount = parseFloat(row.get('BankTransferAmount') || '0') || 0;
      const creditAmount = parseFloat(row.get('CreditAmount') || '0') || 0;
      const rawCollected = row.get('CollectedAmount');
      const collectedAmount =
        hasWorkPeriod
          ? rawCollected !== undefined && rawCollected !== ''
            ? parseFloat(rawCollected) || 0
            : Math.max(0, totalSales - creditAmount)
          : totalSales;

      const ticketCount = parseInt(row.get('TicketCount') || '0', 10) || 0;
      const orderCount = parseInt(row.get('OrderCount') || '0', 10) || 0;
      const voidCount = parseInt(row.get('VoidCount') || '0', 10) || 0;
      const voidAmount = parseFloat(row.get('VoidAmount') || '0') || 0;

      let payments: any[] = [];
      try {
        const parsed = JSON.parse(row.get('PaymentsJson') || '[]');
        if (Array.isArray(parsed)) payments = parsed;
      } catch {}

      const candidate = {
        date,
        periodFrom: row.get('PeriodFrom') || '',
        periodTo: row.get('PeriodTo') || '',
        totalSales,
        totalItemsSold,
        uploadedAt,
        hasWorkPeriod,
        hasItemSales,
        cashAmount,
        codePosAmount,
        cardAmount,
        bankTransferAmount,
        creditAmount,
        collectedAmount,
        ticketCount,
        orderCount,
        voidCount,
        voidAmount,
        payments,
        paymentMethods: hasWorkPeriod
          ? {
              cash: cashAmount,
              mobileMoney: codePosAmount,
              card: cardAmount,
              bankTransfer: bankTransferAmount,
              credit: creditAmount,
            }
          : undefined,
        groupSalesByAmount: categoriesByDate[date] || [],
        salesDetail: detailsByDate[date] || [],
      };

      const existing = entriesByDate.get(date);
      if (!existing) {
        entriesByDate.set(date, candidate);
      } else {
        const existingTs = existing.uploadedAt ? Date.parse(existing.uploadedAt) : NaN;
        const nextTs = uploadedAt ? Date.parse(uploadedAt) : NaN;
        if (isNaN(existingTs) || isNaN(nextTs) || nextTs >= existingTs) {
          entriesByDate.set(date, candidate);
        }
      }
    }

    const entries = Array.from(entriesByDate.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    // Build monthly summary: group by YYYY-MM
    const monthlyMap: Record<
      string,
      { month: string; totalSales: number; collectedSales: number; creditSales: number; days: number }
    > = {};
    for (const entry of entries) {
      if (!entry.date) continue;
      const month = entry.date.slice(0, 7);
      if (!monthlyMap[month]) {
        monthlyMap[month] = { month, totalSales: 0, collectedSales: 0, creditSales: 0, days: 0 };
      }
      monthlyMap[month].totalSales += entry.totalSales;
      monthlyMap[month].collectedSales += entry.collectedAmount;
      monthlyMap[month].creditSales += entry.creditAmount;
      monthlyMap[month].days += 1;
    }

    const monthlySummary = Object.values(monthlyMap).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const latestEntry = entries.length > 0 ? entries[entries.length - 1] : null;
    const latestReport = latestEntry
      ? {
          hotelName: "Hollywood Hotel",
          reportTitle: latestEntry.hasWorkPeriod
            ? latestEntry.hasItemSales
              ? "Work Period & Item Sales Report"
              : "Work Period Report"
            : "Item Sales Report",
          periodFrom: latestEntry.periodFrom,
          periodTo: latestEntry.periodTo,
          date: latestEntry.date,
          grandTotalAmount: latestEntry.totalSales,
          grandTotalQuantity: latestEntry.totalItemsSold,
          groupSalesByAmount: latestEntry.groupSalesByAmount,
          salesDetail: latestEntry.salesDetail,
          hasWorkPeriod: latestEntry.hasWorkPeriod,
          hasItemSales: latestEntry.hasItemSales,
          cashAmount: latestEntry.cashAmount,
          codePosAmount: latestEntry.codePosAmount,
          cardAmount: latestEntry.cardAmount,
          bankTransferAmount: latestEntry.bankTransferAmount,
          creditAmount: latestEntry.creditAmount,
          collectedAmount: latestEntry.collectedAmount,
          ticketCount: latestEntry.ticketCount,
          orderCount: latestEntry.orderCount,
          voidCount: latestEntry.voidCount,
          voidAmount: latestEntry.voidAmount,
          payments: latestEntry.payments,
        }
      : null;

    return NextResponse.json({ success: true, entries, monthlySummary, latestReport });
  } catch (error) {
    console.error('History fetch error:', error);
    return NextResponse.json(
      { success: false, error: 'Could not load history.' },
      { status: 500 }
    );
  }
}
