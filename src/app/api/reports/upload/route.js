import { NextResponse } from 'next/server';
import { parseXpsReport } from '@/lib/parseXpsReport';
import { getSheet, getSheetRows, invalidateSheetCache, withSheetRetry } from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

function getKigaliToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kigali',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function resolveReportDate(periodFrom) {
  if (!periodFrom) return getKigaliToday();
  const raw = String(periodFrom).trim();
  if (!raw) return getKigaliToday();

  const isoMatch = raw.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const dmyMatch = raw.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const monthNum = parseInt(m, 10);
    const dayNum = parseInt(d, 10);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Kigali',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(parsed);
  }

  return getKigaliToday();
}

// Helper to delete existing rows for a given date to avoid duplication
async function clearExistingDataForDate(sheetName, dateStr) {
  const sheet = await getSheet(sheetName);
  const rows = await getSheetRows(sheet);

  // Delete from bottom up to avoid index shifting issues
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (row.get('Date') === dateStr) {
      await withSheetRetry(() => row.delete());
    }
  }
  invalidateSheetCache(sheetName);
}

// POST /api/reports/upload -> counter staff uploads the SimbaPOS .xps export
export async function POST(request) {
  const auth = await requireStaff(request, ['admin', 'manager', 'cashier', 'accountant']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const fileName = (file.name || '').toLowerCase();
    if (!fileName.endsWith('.xps')) {
      return NextResponse.json({ error: 'Only .xps SimbaPOS report files are accepted.' }, { status: 400 });
    }

    if (typeof file.size === 'number' && file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File exceeds maximum allowed size (20 MB).' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const report = parseXpsReport(buffer);

    const reportDate = resolveReportDate(report.periodFrom);

    // Night Audit Guard: never overwrite a business day that has already been Closed & Locked!
    try {
      const closuresSheet = await getSheet('DayClosures');
      const closureRows = await getSheetRows(closuresSheet, { useCache: true });
      const lockedRow = closureRows.find(
        (r) => String(r.get('Date') || '').trim() === reportDate && String(r.get('Status') || '').trim() === 'Closed'
      );
      if (lockedRow) {
        return NextResponse.json(
          {
            success: false,
            error: `Business day ${reportDate} is Closed & Locked by Night Audit (closed by ${lockedRow.get('ClosedBy') || 'Accountant'}). Reopen the day in Finance Hub before replacing its POS report.`,
          },
          { status: 409 }
        );
      }
    } catch {
      // DayClosures sheet does not exist yet — safe to proceed
    }

    // Save to Google Sheets — track success/failure to report back to the UI
    let sheetsSaved = false;
    let sheetsError = null;

    try {
      // 0. Clear previous uploads for this report date to allow overwriting without duplicates
      await clearExistingDataForDate('DailyReports', reportDate);
      await clearExistingDataForDate('SalesDetail', reportDate);
      await clearExistingDataForDate('CategorySales', reportDate);

      // 1. Daily summary row
      const dailySheet = await getSheet('DailyReports');
      await withSheetRetry(() =>
        dailySheet.addRow({
          Date: reportDate,
          PeriodFrom: report.periodFrom,
          PeriodTo: report.periodTo,
          TotalSales: report.grandTotalAmount,
          TotalItemsSold: report.grandTotalQuantity,
          UploadedAt: new Date().toISOString(),
        })
      );
      invalidateSheetCache('DailyReports');

      // 2. Item-level detail rows
      if (report.salesDetail.length > 0) {
        const detailSheet = await getSheet('SalesDetail');
        await withSheetRetry(() =>
          detailSheet.addRows(
            report.salesDetail.map((row) => ({
              Date: reportDate,
              ItemName: row.item,
              Quantity: row.quantity,
              Amount: row.amount,
            }))
          )
        );
        invalidateSheetCache('SalesDetail');
      }

      // 3. Category breakdown rows
      if (report.groupSalesByAmount.length > 0) {
        const categorySheet = await getSheet('CategorySales');
        await withSheetRetry(() =>
          categorySheet.addRows(
            report.groupSalesByAmount.map((row) => ({
              Date: reportDate,
              Category: row.category,
              PercentOfAmount: row.percent,
              Amount: row.value,
            }))
          )
        );
        invalidateSheetCache('CategorySales');
      }

      sheetsSaved = true;
    } catch (err) {
      console.error('Google Sheets save failed:', err);
      sheetsError = err instanceof Error ? err.message : String(err);
    }

    // Return parsed report (with resolved ISO reportDate) + sheets save status
    return NextResponse.json({
      success: true,
      report: { ...report, date: reportDate },
      sheetsSaved,
      sheetsError,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { success: false, error: 'Could not read that file. Make sure it is a SimbaPOS .xps export.' },
      { status: 500 }
    );
  }
}
