import { NextResponse } from 'next/server';
import { parseXpsReport } from '@/lib/parseXpsReport';
import {
  getOrCreateSheet,
  getSheet,
  getSheetRows,
  invalidateSheetCache,
  loadSheetHeaderRow,
  sanitizeSheetText,
  withSheetRetry,
} from '@/lib/googleSheets';
import { requireStaff } from '@/lib/apiAuth';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

const DAILY_REPORT_EXTRA_HEADERS = [
  'Date',
  'PeriodFrom',
  'PeriodTo',
  'TotalSales',
  'TotalItemsSold',
  'UploadedAt',
  'CashAmount',
  'CodePosAmount',
  'CardAmount',
  'BankTransferAmount',
  'CreditAmount',
  'CollectedAmount',
  'TicketCount',
  'OrderCount',
  'VoidCount',
  'VoidAmount',
  'HasWorkPeriod',
  'HasItemSales',
  'PaymentsJson',
];

const POS_CREDITS_HEADERS = [
  'CreditID',
  'Date',
  'Source',
  'ParentID',
  'CustomerName',
  'Phone',
  'RoomNumber',
  'TotalAmount',
  'PaidAmount',
  'BalanceDue',
  'Status',
  'PaymentsJson',
  'Notes',
  'CreatedBy',
  'CreatedAt',
  'UpdatedAt',
];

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

  const MONTH_MAP = {
    january: '01', jan: '01',
    february: '02', feb: '02',
    march: '03', mar: '03',
    april: '04', apr: '04',
    may: '05',
    june: '06', jun: '06',
    july: '07', jul: '07',
    august: '08', aug: '08',
    september: '09', sep: '09', sept: '09',
    october: '10', oct: '10',
    november: '11', nov: '11',
    december: '12', dec: '12',
  };

  // Handle "Friday, December 25, 2026 8:59 AM" without any server timezone drift
  const namedMonthMatch = raw.match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/);
  if (namedMonthMatch) {
    const monthStr = MONTH_MAP[namedMonthMatch[1].toLowerCase()];
    if (monthStr) {
      return `${namedMonthMatch[3]}-${monthStr}-${namedMonthMatch[2].padStart(2, '0')}`;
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

async function ensureHeaders(sheet, sheetName, requiredHeaders) {
  await loadSheetHeaderRow(sheet);
  const existing = sheet.headerValues || [];
  const missing = requiredHeaders.filter((h) => !existing.includes(h));
  if (missing.length > 0) {
    await withSheetRetry(() => sheet.setHeaderRow([...existing, ...missing]));
    invalidateSheetCache(sheetName);
  }
}

// Helper to delete existing rows for a given date to avoid duplication
async function clearExistingDataForDate(sheetName, dateStr) {
  const sheet = await getSheet(sheetName);
  const rows = await getSheetRows(sheet);

  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (String(row.get('Date') || '').trim() === dateStr) {
      await withSheetRetry(() => row.delete());
    }
  }
  invalidateSheetCache(sheetName);
}

/**
 * Auto-sync the daily SimbaPOS IDENI (Credit) balance into the PosCredits sheet
 * so it immediately appears in the Accountant's Receivables (Accounts Receivable) tab.
 * Preserves any existing payments collected and any named guest splits already assigned!
 */
async function syncPosCreditForDate(reportDate, creditAmount, actor) {
  const sheet = await getOrCreateSheet('PosCredits', POS_CREDITS_HEADERS);
  await ensureHeaders(sheet, 'PosCredits', POS_CREDITS_HEADERS);
  const rows = await getSheetRows(sheet);

  const batchId = `POSCR-${reportDate}`;
  const existingBatchRow = rows.find((r) => String(r.get('CreditID') || '').trim() === batchId);

  // Respect any credits already split out to named customers for this date
  const alreadySplitTotal = rows
    .filter((r) => String(r.get('ParentID') || '').trim() === batchId)
    .reduce((sum, r) => sum + (parseFloat(r.get('TotalAmount') || '0') || 0), 0);

  const targetBatchTotal = Math.max(0, Math.round(creditAmount - alreadySplitTotal));
  const nowIso = new Date().toISOString();

  if (existingBatchRow) {
    let existingPayments = [];
    try {
      const parsed = JSON.parse(existingBatchRow.get('PaymentsJson') || '[]');
      if (Array.isArray(parsed)) existingPayments = parsed;
    } catch {}
    const paidAmount = Math.max(
      parseFloat(existingBatchRow.get('PaidAmount') || '0') || 0,
      existingPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const balanceDue = Math.max(0, targetBatchTotal - paidAmount);
    const status =
      targetBatchTotal <= 0 || paidAmount >= targetBatchTotal
        ? 'Paid'
        : paidAmount > 0
        ? 'Partially Paid'
        : 'Unpaid';

    existingBatchRow.set('TotalAmount', targetBatchTotal);
    existingBatchRow.set('PaidAmount', paidAmount);
    existingBatchRow.set('BalanceDue', balanceDue);
    existingBatchRow.set('Status', status);
    existingBatchRow.set('UpdatedAt', nowIso);
    await withSheetRetry(() => existingBatchRow.save());
    invalidateSheetCache('PosCredits');

    return {
      synced: true,
      creditId: batchId,
      totalAmount: targetBatchTotal,
      paidAmount,
      balanceDue,
      status,
    };
  }

  if (targetBatchTotal <= 0) {
    return { synced: false, creditId: null, totalAmount: 0, paidAmount: 0, balanceDue: 0, status: 'Paid' };
  }

  await withSheetRetry(() =>
    sheet.addRow({
      CreditID: batchId,
      Date: reportDate,
      Source: 'pos_work_period',
      ParentID: '',
      CustomerName: sanitizeSheetText(`SimbaPOS Credit (IDENI) — ${reportDate}`),
      Phone: '',
      RoomNumber: '',
      TotalAmount: targetBatchTotal,
      PaidAmount: 0,
      BalanceDue: targetBatchTotal,
      Status: 'Unpaid',
      PaymentsJson: JSON.stringify([]),
      Notes: sanitizeSheetText(`Auto-synced from SimbaPOS Work Period Report (${reportDate})`),
      CreatedBy: actor || 'Cashier',
      CreatedAt: nowIso,
      UpdatedAt: nowIso,
    })
  );
  invalidateSheetCache('PosCredits');

  return {
    synced: true,
    creditId: batchId,
    totalAmount: targetBatchTotal,
    paidAmount: 0,
    balanceDue: targetBatchTotal,
    status: 'Unpaid',
  };
}

// POST /api/reports/upload -> counter staff uploads SimbaPOS .xps export (Work Period Report and/or Item Sales Report)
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
    const isWorkPeriod = report.reportType === 'work_period';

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

    // Save & intelligently merge into Google Sheets (Work Period + Item Sales merge on the same date without double-counting!)
    let sheetsSaved = false;
    let sheetsError = null;
    let posCreditSync = null;
    let mergedSummary = null;

    try {
      const dailySheet = await getSheet('DailyReports');
      await ensureHeaders(dailySheet, 'DailyReports', DAILY_REPORT_EXTRA_HEADERS);
      const dailyRows = await getSheetRows(dailySheet);

      // Read any existing row for this date so we preserve the companion report's fields!
      const matchingRows = dailyRows.filter((r) => String(r.get('Date') || '').trim() === reportDate);
      const prevRow = matchingRows.length > 0 ? matchingRows[matchingRows.length - 1] : null;

      const prevHasWorkPeriod =
        String(prevRow?.get('HasWorkPeriod') || '').toLowerCase() === 'true';
      const prevHasItemSales =
        String(prevRow?.get('HasItemSales') || '').toLowerCase() === 'true' ||
        ((parseInt(prevRow?.get('TotalItemsSold') || '0', 10) || 0) > 0 && !prevHasWorkPeriod);

      const prevTotalSales = parseFloat(prevRow?.get('TotalSales') || '0') || 0;
      const prevTotalItems = parseInt(prevRow?.get('TotalItemsSold') || '0', 10) || 0;
      const prevCash = parseFloat(prevRow?.get('CashAmount') || '0') || 0;
      const prevCodePos = parseFloat(prevRow?.get('CodePosAmount') || '0') || 0;
      const prevCard = parseFloat(prevRow?.get('CardAmount') || '0') || 0;
      const prevBank = parseFloat(prevRow?.get('BankTransferAmount') || '0') || 0;
      const prevCredit = parseFloat(prevRow?.get('CreditAmount') || '0') || 0;
      const prevCollected = parseFloat(prevRow?.get('CollectedAmount') || '0') || 0;
      const prevTickets = parseInt(prevRow?.get('TicketCount') || '0', 10) || 0;
      const prevOrders = parseInt(prevRow?.get('OrderCount') || '0', 10) || 0;
      const prevVoids = parseInt(prevRow?.get('VoidCount') || '0', 10) || 0;
      const prevVoidAmt = parseFloat(prevRow?.get('VoidAmount') || '0') || 0;
      const prevPaymentsJson = prevRow?.get('PaymentsJson') || '[]';

      const hasWorkPeriod = isWorkPeriod ? true : prevHasWorkPeriod;
      const hasItemSales = !isWorkPeriod ? true : prevHasItemSales;

      const nextTotalSales = isWorkPeriod
        ? report.grandTotalAmount || prevTotalSales
        : prevHasWorkPeriod && prevTotalSales > 0
        ? prevTotalSales
        : report.grandTotalAmount;

      const nextTotalItems = !isWorkPeriod ? report.grandTotalQuantity : prevTotalItems;

      const cashAmount = isWorkPeriod ? (report.paymentSummary?.cash || 0) : prevCash;
      const codePosAmount = isWorkPeriod ? (report.paymentSummary?.mobileMoney || 0) : prevCodePos;
      const cardAmount = isWorkPeriod ? (report.paymentSummary?.card || 0) : prevCard;
      const bankTransferAmount = isWorkPeriod ? (report.paymentSummary?.bankTransfer || 0) : prevBank;
      const creditAmount = isWorkPeriod ? (report.paymentSummary?.credit || 0) : prevCredit;
      const collectedAmount = isWorkPeriod
        ? (report.paymentSummary?.collectedTotal ?? Math.max(0, nextTotalSales - creditAmount))
        : prevHasWorkPeriod
        ? prevCollected
        : nextTotalSales;

      const ticketCount = isWorkPeriod ? (report.ticketCount || 0) : prevTickets;
      const orderCount = isWorkPeriod ? (report.orderCount || 0) : prevOrders;
      const voidCount = isWorkPeriod ? (report.voidCount || 0) : prevVoids;
      const voidAmount = isWorkPeriod ? (report.voidAmount || 0) : prevVoidAmt;
      const paymentsJson = isWorkPeriod ? JSON.stringify(report.payments || []) : prevPaymentsJson;

      // Clear duplicate DailyReports rows for this date before writing the single merged row
      for (let i = dailyRows.length - 1; i >= 0; i--) {
        if (String(dailyRows[i].get('Date') || '').trim() === reportDate) {
          await withSheetRetry(() => dailyRows[i].delete());
        }
      }

      const uploadedAt = new Date().toISOString();
      await withSheetRetry(() =>
        dailySheet.addRow({
          Date: reportDate,
          PeriodFrom: report.periodFrom || prevRow?.get('PeriodFrom') || '',
          PeriodTo: report.periodTo || prevRow?.get('PeriodTo') || '',
          TotalSales: nextTotalSales,
          TotalItemsSold: nextTotalItems,
          UploadedAt: uploadedAt,
          CashAmount: cashAmount,
          CodePosAmount: codePosAmount,
          CardAmount: cardAmount,
          BankTransferAmount: bankTransferAmount,
          CreditAmount: creditAmount,
          CollectedAmount: collectedAmount,
          TicketCount: ticketCount,
          OrderCount: orderCount,
          VoidCount: voidCount,
          VoidAmount: voidAmount,
          HasWorkPeriod: hasWorkPeriod ? 'true' : 'false',
          HasItemSales: hasItemSales ? 'true' : 'false',
          PaymentsJson: paymentsJson,
        })
      );
      invalidateSheetCache('DailyReports');

      // 2. Item-level detail rows (ONLY overwrite SalesDetail when an Item Sales Report is uploaded!)
      if (!isWorkPeriod && report.salesDetail.length > 0) {
        await clearExistingDataForDate('SalesDetail', reportDate);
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

      // 3. Category breakdown rows (Update when the uploaded report has categories; preserve if empty)
      if (report.groupSalesByAmount.length > 0) {
        await clearExistingDataForDate('CategorySales', reportDate);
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

      // 4. Auto-sync IDENI (Credit) to Accountant Receivables (PosCredits sheet) when Work Period Report is uploaded!
      if (isWorkPeriod) {
        posCreditSync = await syncPosCreditForDate(
          reportDate,
          creditAmount,
          auth.staff?.email || 'Cashier'
        );
      }

      mergedSummary = {
        date: reportDate,
        totalSales: nextTotalSales,
        totalItemsSold: nextTotalItems,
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
        hasWorkPeriod,
        hasItemSales,
        payments: isWorkPeriod ? report.payments : JSON.parse(paymentsJson || '[]'),
      };

      sheetsSaved = true;
    } catch (err) {
      console.error('Google Sheets save failed:', err);
      sheetsError = err instanceof Error ? err.message : String(err);
    }

    return NextResponse.json({
      success: true,
      reportType: report.reportType,
      report: {
        ...report,
        date: reportDate,
        ...(mergedSummary || {}),
      },
      posCreditSync,
      sheetsSaved,
      sheetsError,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { success: false, error: 'Could not read that file. Make sure it is a SimbaPOS .xps export (Work Period Report or Item Sales Report).' },
      { status: 500 }
    );
  }
}
