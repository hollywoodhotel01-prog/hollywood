import AdmZip from 'adm-zip';

// XPS text runs come as UnicodeString="..." attributes inside .fpage XML files.
// SimbaPOS / SambaPOS exports two complementary daily reports:
//   1. "Work Period Report" -> Payments (CASH, CODE/POS, IDENI/Credit), Voids, Tickets, Category totals
//   2. "Item Sales Report"  -> Group Sales by Amount/Qty + Individual Item-level Commodities & Quantities
// This parser auto-detects which report was uploaded and extracts all structured fields cleanly.

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractTextRuns(xmlContent) {
  const matches = [...xmlContent.matchAll(/UnicodeString="([^"]*)"/g)];
  return matches.map((m) => decodeXmlEntities(m[1]));
}

function classify(token) {
  if (!token) return 'TEXT';
  const clean = token.trim();
  if (/^\d+(\.\d+)?%$/.test(clean)) return 'PERCENT';
  if (/^-?\d{1,3}(,\d{3})*(\.\d{1,2})?$/.test(clean) && clean.includes(',')) return 'AMOUNT';
  if (/^-?\d+\.\d{1,2}$/.test(clean)) return 'AMOUNT';
  if (/^-?\d+$/.test(clean)) return 'INTEGER';
  return 'TEXT';
}

function isNumericToken(token) {
  const t = classify(token);
  return t === 'AMOUNT' || t === 'INTEGER';
}

function toAmount(str) {
  if (!str) return 0;
  return parseFloat(String(str).replace(/,/g, '')) || 0;
}

/**
 * Classify a SimbaPOS payment line name (e.g. CASH, CODE/POS, IDENI, CARD, MOMO, CREDIT).
 * Carefully distinguishes "Credit Card" (card settlement) from "IDENI" / "Credit" (unpaid credit / AR).
 */
export function classifyPosPaymentChannel(rawName) {
  const name = String(rawName || '').trim().toLowerCase();
  if (!name) return 'other';

  // Card payments first (so "credit card" is never mistaken for unpaid credit/ideni)
  if (
    name.includes('credit card') ||
    name.includes('debit card') ||
    name.includes('visa') ||
    name.includes('mastercard') ||
    name.includes('master card') ||
    name === 'card' ||
    name.includes('pos card')
  ) {
    return 'card';
  }

  // Unpaid Credit / IDENI / House Account / Tab -> goes to Accountant Receivables!
  if (
    name.includes('ideni') ||
    name.includes('credit') ||
    name.includes('debt') ||
    name.includes('unpaid') ||
    name.includes('receivable') ||
    name.includes('tab') ||
    name.includes('customer account') ||
    name.includes('house account') ||
    name.includes('on account')
  ) {
    return 'credit';
  }

  // Cash drawer
  if (name.includes('cash') || name.includes('money in hand') || name.includes('espece')) {
    return 'cash';
  }

  // Bank transfer / Cheque
  if (name.includes('bank') || name.includes('transfer') || name.includes('wire') || name.includes('cheque')) {
    return 'bank_transfer';
  }

  // CODE/POS / MoMoPay / Mobile Money (standard Rwanda POS code/momo channel)
  if (
    name.includes('code') ||
    name.includes('momo') ||
    name.includes('mobile') ||
    name.includes('mtn') ||
    name.includes('airtel') ||
    name.includes('pos')
  ) {
    return 'mobile_money';
  }

  return 'other';
}

/**
 * Parse a section of [NameToken(s)?, PercentToken, AmountOrQtyToken] rows.
 * Handles wrapped multi-token labels (e.g. "HOLLYWOOD " + "KITCHEN" -> "HOLLYWOOD KITCHEN")
 * and unnamed rows (e.g. missing category name -> "Uncategorized").
 */
function parseLabeledPercentSection(tokens, startIdx, endIdx, valueType = 'amount') {
  const rows = [];
  let idx = startIdx;
  let pendingParts = [];

  while (idx < endIdx) {
    const token = tokens[idx]?.trim();
    if (!token) {
      idx += 1;
      continue;
    }

    const lower = token.toLowerCase();
    if (lower === 'total' || lower === 'grand total' || lower === 'total income') {
      // Stop or skip totals footer
      idx += 2;
      pendingParts = [];
      continue;
    }

    const type = classify(token);
    if (type === 'TEXT') {
      pendingParts.push(token);
      idx += 1;
      continue;
    }

    if (type === 'PERCENT') {
      const valueToken = tokens[idx + 1]?.trim();
      const label = pendingParts.join(' ').replace(/\s+/g, ' ').trim() || 'Uncategorized';
      const val =
        valueType === 'amount'
          ? toAmount(valueToken)
          : parseInt((valueToken || '').replace(/,/g, ''), 10) || 0;
      rows.push({
        label,
        percent: token,
        value: val,
      });
      pendingParts = [];
      idx += 2;
      continue;
    }

    // Standalone number not preceded by a percent (e.g. subtotal or ticket count)
    pendingParts = [];
    idx += 1;
  }

  return rows;
}

/**
 * Parse a SimbaPOS / SambaPOS "Work Period Report" XPS token stream.
 */
function parseWorkPeriodTokens(tokens) {
  const findIdx = (phrase, from = 0) => {
    const target = phrase.toLowerCase();
    for (let i = from; i < tokens.length; i++) {
      if (tokens[i] && tokens[i].trim().toLowerCase() === target) return i;
    }
    return -1;
  };

  const idxPayments = findIdx('Payments');
  const idxTicketDetails = findIdx('Ticket Details');
  const idxPaymentDetails = findIdx('Payment Details');
  const idxUserSales = findIdx('User Sales');
  const idxItemSales = findIdx('Item Sales');
  const idxGrandTotal = findIdx('GRAND TOTAL');
  const idxTotalIncome = findIdx('Total Income');

  // 1. Payments breakdown (between "Payments" and "Ticket Details" / next section)
  let paymentsEnd = tokens.length;
  for (const candidate of [idxTicketDetails, idxPaymentDetails, idxUserSales, idxItemSales]) {
    if (candidate !== -1 && candidate > idxPayments && candidate < paymentsEnd) {
      paymentsEnd = candidate;
    }
  }

  const rawPaymentRows =
    idxPayments !== -1
      ? parseLabeledPercentSection(tokens, idxPayments + 1, paymentsEnd, 'amount')
      : [];

  const payments = rawPaymentRows.map((row) => ({
    name: row.label,
    percent: row.percent,
    amount: row.value,
    kind: classifyPosPaymentChannel(row.label),
  }));

  const paymentSummary = {
    cash: 0,
    mobileMoney: 0,
    card: 0,
    bankTransfer: 0,
    credit: 0,
    other: 0,
    collectedTotal: 0,
    grandTotal: 0,
  };

  for (const p of payments) {
    if (p.kind === 'cash') paymentSummary.cash += p.amount;
    else if (p.kind === 'mobile_money') paymentSummary.mobileMoney += p.amount;
    else if (p.kind === 'card') paymentSummary.card += p.amount;
    else if (p.kind === 'bank_transfer') paymentSummary.bankTransfer += p.amount;
    else if (p.kind === 'credit') paymentSummary.credit += p.amount;
    else paymentSummary.other += p.amount;
  }

  paymentSummary.collectedTotal =
    paymentSummary.cash +
    paymentSummary.mobileMoney +
    paymentSummary.card +
    paymentSummary.bankTransfer +
    paymentSummary.other;

  // Determine authoritative Grand Total
  let grandTotalAmount = 0;
  if (idxGrandTotal !== -1 && isNumericToken(tokens[idxGrandTotal + 1])) {
    grandTotalAmount = toAmount(tokens[idxGrandTotal + 1]);
  } else if (idxTotalIncome !== -1 && isNumericToken(tokens[idxTotalIncome + 1])) {
    grandTotalAmount = toAmount(tokens[idxTotalIncome + 1]);
  }
  const paymentSumTotal = paymentSummary.collectedTotal + paymentSummary.credit;
  if (grandTotalAmount <= 0) {
    grandTotalAmount = paymentSumTotal;
  }
  paymentSummary.grandTotal = grandTotalAmount;

  // 2. Ticket Counts, Order Counts & Voids (inside Ticket Details)
  let ticketCount = 0;
  let orderCount = 0;
  let voidCount = 0;
  let voidAmount = 0;

  if (idxTicketDetails !== -1) {
    let detailsEnd = tokens.length;
    for (const candidate of [idxPaymentDetails, idxUserSales, idxItemSales]) {
      if (candidate !== -1 && candidate > idxTicketDetails && candidate < detailsEnd) {
        detailsEnd = candidate;
      }
    }

    const idxTicketCounts = findIdx('Ticket Counts', idxTicketDetails);
    if (idxTicketCounts !== -1 && idxTicketCounts < detailsEnd) {
      const idxTotal = findIdx('Total', idxTicketCounts);
      if (idxTotal !== -1 && idxTotal + 1 < detailsEnd && isNumericToken(tokens[idxTotal + 1])) {
        ticketCount = parseInt(String(tokens[idxTotal + 1]).replace(/,/g, ''), 10) || 0;
      }
    }

    const idxOrderCounts = findIdx('Order Counts', idxTicketDetails);
    if (idxOrderCounts !== -1 && idxOrderCounts < detailsEnd) {
      const idxTotal = findIdx('Total', idxOrderCounts);
      if (idxTotal !== -1 && idxTotal + 1 < detailsEnd && isNumericToken(tokens[idxTotal + 1])) {
        orderCount = parseInt(String(tokens[idxTotal + 1]).replace(/,/g, ''), 10) || 0;
      }
    }

    // Look for Void row inside Order Counts per State: ["Void", count, amount]
    for (let i = idxTicketDetails; i < detailsEnd; i++) {
      if (tokens[i]?.trim().toLowerCase() === 'void') {
        const next1 = tokens[i + 1]?.trim();
        const next2 = tokens[i + 2]?.trim();
        if (isNumericToken(next1) && isNumericToken(next2)) {
          voidCount = parseInt(next1.replace(/,/g, ''), 10) || 0;
          voidAmount = toAmount(next2);
          break;
        }
      }
    }
  }

  // 3. User Sales (between "User Sales" and "Settled by ..." / "Item Sales")
  const userSales = [];
  if (idxUserSales !== -1) {
    let i = idxUserSales + 1;
    while (i + 1 < tokens.length) {
      const t = tokens[i]?.trim();
      if (!t) {
        i += 1;
        continue;
      }
      const lower = t.toLowerCase();
      if (
        lower.startsWith('settled by') ||
        lower === 'item sales' ||
        lower === 'total income' ||
        lower === 'total'
      ) {
        break;
      }
      if (classify(t) === 'TEXT' && isNumericToken(tokens[i + 1])) {
        userSales.push({ user: t, amount: toAmount(tokens[i + 1]) });
        i += 2;
      } else {
        i += 1;
      }
    }
  }

  // 4. Category Breakdown from "Item Sales" section
  const groupSalesByAmount =
    idxItemSales !== -1
      ? parseLabeledPercentSection(tokens, idxItemSales + 1, tokens.length, 'amount').map((r) => ({
          category: r.label,
          percent: r.percent,
          value: r.value,
        }))
      : [];

  return {
    reportType: 'work_period',
    hotelName: tokens[0]?.trim() || null,
    reportTitle: tokens[1]?.trim() || 'Work Period Report',
    periodFrom: tokens[2]?.trim() || null,
    periodTo: tokens[3]?.trim() || null,
    groupSalesByAmount,
    groupSalesByQuantity: [],
    salesDetail: [],
    payments,
    paymentSummary,
    ticketCount,
    orderCount,
    voidCount,
    voidAmount,
    userSales,
    grandTotalAmount,
    grandTotalQuantity: 0,
  };
}

/**
 * Parse a SimbaPOS / SambaPOS "Item Sales Report" XPS token stream.
 */
function parseItemSalesTokens(tokens) {
  const report = {
    reportType: 'item_sales',
    hotelName: tokens[0]?.trim() || null,
    reportTitle: tokens[1]?.trim() || 'Item Sales Report',
    periodFrom: tokens[2]?.trim() || null,
    periodTo: tokens[3]?.trim() || null,
    groupSalesByAmount: [],
    groupSalesByQuantity: [],
    salesDetail: [],
    payments: [],
    paymentSummary: null,
    ticketCount: 0,
    orderCount: 0,
    voidCount: 0,
    voidAmount: 0,
    userSales: [],
    grandTotalAmount: 0,
    grandTotalQuantity: 0,
  };

  const findHeadingIndex = (phrase) =>
    tokens.findIndex((t) => t && t.trim().toLowerCase() === phrase.toLowerCase());

  const idxAmountHeading = findHeadingIndex('Group Sales by Amount');
  const idxQtyHeading = findHeadingIndex('Group Sales by Quantity');
  const idxSalesHeading = findHeadingIndex('Sales');

  if (idxAmountHeading !== -1 && idxQtyHeading !== -1) {
    report.groupSalesByAmount = parseLabeledPercentSection(
      tokens,
      idxAmountHeading + 1,
      idxQtyHeading,
      'amount'
    ).map((r) => ({
      category: r.label,
      percent: r.percent,
      value: r.value,
    }));
  }
  const salesBound = idxSalesHeading !== -1 ? idxSalesHeading : tokens.length;
  if (idxQtyHeading !== -1) {
    report.groupSalesByQuantity = parseLabeledPercentSection(
      tokens,
      idxQtyHeading + 1,
      salesBound,
      'quantity'
    ).map((r) => ({
      category: r.label,
      percent: r.percent,
      value: r.value,
    }));
  }

  if (idxSalesHeading !== -1) {
    let idx = idxSalesHeading + 1;
    // Skip any header row names if present
    while (
      idx < tokens.length &&
      ['item', 'items', 'item name', 'qty', 'quantity', 'amount', 'total'].includes(
        tokens[idx]?.toLowerCase()?.trim()
      )
    ) {
      idx += 1;
    }

    while (idx + 2 < tokens.length) {
      const name = tokens[idx]?.trim();
      const qtyToken = tokens[idx + 1]?.trim();
      const amountToken = tokens[idx + 2]?.trim();

      const qty = /^\d[\d,]*$/.test(qtyToken || '') ? parseInt(qtyToken.replace(/,/g, ''), 10) : NaN;
      const isValidAmountToken = /^-?\d[\d,]*(\.\d+)?$/.test((amountToken || '').replace(/\s+/g, ''));
      const amount = isValidAmountToken ? toAmount(amountToken) : NaN;

      if (
        name &&
        !isNaN(qty) &&
        !isNaN(amount) &&
        !qtyToken.includes('%') &&
        name.toLowerCase() !== 'total'
      ) {
        report.salesDetail.push({ item: name, quantity: qty, amount: amount });
        idx += 3;
      } else if (name && name.toLowerCase() === 'total') {
        break;
      } else {
        idx += 1;
      }
    }
  }

  report.grandTotalAmount = report.salesDetail.reduce((sum, r) => sum + r.amount, 0);
  report.grandTotalQuantity = report.salesDetail.reduce((sum, r) => sum + r.quantity, 0);

  return report;
}

/**
 * Auto-detects and parses BOTH SimbaPOS "Work Period Report" and "Item Sales Report" XPS files.
 * @param {Buffer} buffer - raw bytes of the uploaded .xps file
 */
export function parseXpsReport(buffer) {
  const zip = new AdmZip(buffer);
  const pageEntries = zip
    .getEntries()
    .filter((e) => /Documents[/\\]\d+[/\\]Pages[/\\]\d+\.fpage$/i.test(e.entryName))
    .sort((a, b) => {
      const matchA = a.entryName.match(/Pages[/\\](\d+)\.fpage$/i);
      const matchB = b.entryName.match(/Pages[/\\](\d+)\.fpage$/i);
      const numA = matchA ? parseInt(matchA[1], 10) : 0;
      const numB = matchB ? parseInt(matchB[1], 10) : 0;
      return numA - numB;
    });

  if (pageEntries.length === 0) {
    throw new Error('This does not look like a valid XPS report (no page files found).');
  }

  let tokens = [];
  for (const entry of pageEntries) {
    const xml = entry.getData().toString('utf8');
    tokens = tokens.concat(extractTextRuns(xml));
  }

  const titleLower = String(tokens[1] || '').toLowerCase();
  const hasGroupSalesHeading = tokens.some(
    (t) => t && t.trim().toLowerCase() === 'group sales by amount'
  );
  const hasPaymentsHeading = tokens.some(
    (t) => t && t.trim().toLowerCase() === 'payments'
  );
  const hasTicketDetailsHeading = tokens.some(
    (t) => t && t.trim().toLowerCase() === 'ticket details'
  );

  const isWorkPeriod =
    titleLower.includes('work period') ||
    (!hasGroupSalesHeading && (hasPaymentsHeading || hasTicketDetailsHeading));

  if (isWorkPeriod) {
    return parseWorkPeriodTokens(tokens);
  }

  return parseItemSalesTokens(tokens);
}
