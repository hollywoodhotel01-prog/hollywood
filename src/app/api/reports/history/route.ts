import { NextResponse } from 'next/server';
import { getSheet, getSheetRows } from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

// GET /api/reports/history -> returns all daily report rows for history & monthly summary, plus full details and latest report
export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager", "cashier", "accountant"]);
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

    // Deduplicate DailyReports rows by Date (keeping the latest UploadedAt, or later sheet row)
    const entriesByDate = new Map<string, any>();
    for (const row of dailyRows) {
      const date = String(row.get('Date') || '').trim();
      if (!date) continue;
      const uploadedAt = String(row.get('UploadedAt') || '').trim();
      const candidate = {
        date,
        periodFrom: row.get('PeriodFrom') || '',
        periodTo: row.get('PeriodTo') || '',
        totalSales: parseFloat(row.get('TotalSales') || '0') || 0,
        totalItemsSold: parseInt(row.get('TotalItemsSold') || '0', 10) || 0,
        uploadedAt,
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
    const monthlyMap: Record<string, { month: string; totalSales: number; days: number }> = {};
    for (const entry of entries) {
      if (!entry.date) continue;
      const month = entry.date.slice(0, 7); // "YYYY-MM"
      if (!monthlyMap[month]) {
        monthlyMap[month] = { month, totalSales: 0, days: 0 };
      }
      monthlyMap[month].totalSales += entry.totalSales;
      monthlyMap[month].days += 1;
    }

    const monthlySummary = Object.values(monthlyMap).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    // Find the latest entry that has data
    const latestEntry = entries.length > 0 ? entries[entries.length - 1] : null;
    const latestReport = latestEntry ? {
      hotelName: "Hollywood Hotel",
      reportTitle: "Item Sales Report",
      periodFrom: latestEntry.periodFrom,
      periodTo: latestEntry.periodTo,
      date: latestEntry.date,
      grandTotalAmount: latestEntry.totalSales,
      grandTotalQuantity: latestEntry.totalItemsSold,
      groupSalesByAmount: latestEntry.groupSalesByAmount,
      salesDetail: latestEntry.salesDetail,
    } : null;

    return NextResponse.json({ success: true, entries, monthlySummary, latestReport });
  } catch (error) {
    console.error('History fetch error:', error);
    return NextResponse.json(
      { success: false, error: 'Could not load history.' },
      { status: 500 }
    );
  }
}
