import {
  CustomerAdvance,
  DayClosure,
  Invoice,
  PosCredit,
  Receipt,
} from "@/types/finance";
import {
  getBookingCollectedAmount,
  getBookingUnpaidBalance,
  getEventCollectedAmount,
  getEventEarnedAmount,
  getEventUnpaidBalance,
  getSaunaCollectedAmount,
  getSaunaEarnedAmount,
  getSaunaUnpaidBalance,
  hasUnverifiedPartialPayment,
  isActiveSaunaSession,
} from "@/lib/financeCalculations";
import {
  PeriodDateRange,
  ReportPeriod,
  extractIsoDate,
  getDateRangeForPeriod,
  getTodayIso,
  shiftIsoDate,
  shiftPeriodAnchor,
} from "@/lib/dateFilters";

// ── Lightweight structural inputs (decoupled from React context) ─────────
export interface AccountingBookingInput {
  id: string;
  guestName: string;
  roomType: string;
  numberOfRooms?: number;
  price?: number;
  days?: number;
  discount?: number;
  checkIn: string;
  checkOut: string;
  status: string;
  amount: number;
  paymentMethod?: string;
  paymentStatus?: string;
  advancePaid?: number;
  advanceDate?: string;
  consumedAmount?: number;
  createdAt?: string;
}

export interface AccountingConferenceInput {
  id: string;
  contactName: string;
  phone?: string;
  eventType: string;
  guests: number;
  date: string;
  status: string;
  amount?: number;
  paidAmount?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentDate?: string;
}

export interface AccountingSaunaInput {
  id: string;
  guestName: string;
  phone?: string;
  date: string;
  timeSlot?: string;
  guests: number;
  sessionType: string;
  status: string;
  price?: number;
  amount: number;
  paidAmount?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentDate?: string;
  roomNumber?: string;
}

export interface AccountingExpenseInput {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
  paymentMethod?: string;
  reference?: string;
  recordedBy?: string;
}

export interface AccountingOtherRevenueInput {
  id: string;
  source: string;
  description: string;
  amount: number;
  date: string;
  paymentMethod?: string;
  reference?: string;
  recordedBy?: string;
}

export interface AccountingPosHistoryInput {
  date: string;
  periodFrom?: string;
  periodTo?: string;
  totalItemsSold?: number;
  totalSales: number;
  hasWorkPeriod?: boolean;
  hasItemSales?: boolean;
  cashAmount?: number;
  codePosAmount?: number;
  cardAmount?: number;
  bankTransferAmount?: number;
  creditAmount?: number;
  collectedAmount?: number;
  ticketCount?: number;
  orderCount?: number;
  voidCount?: number;
  voidAmount?: number;
  paymentMethods?: {
    cash?: number;
    mobileMoney?: number;
    card?: number;
    bankTransfer?: number;
    credit?: number;
  };
}

export interface AccountingRoomInput {
  id: string;
  type: string;
  status: string;
  price?: number;
}

export interface AccountingDataset {
  bookings: AccountingBookingInput[];
  conferenceBookings: AccountingConferenceInput[];
  saunaBookings: AccountingSaunaInput[];
  dailySalesHistory: AccountingPosHistoryInput[];
  expenses: AccountingExpenseInput[];
  otherRevenues: AccountingOtherRevenueInput[];
  customerAdvances: CustomerAdvance[];
  invoices: Invoice[];
  receipts: Receipt[];
  roomsData: AccountingRoomInput[];
  dayClosures?: DayClosure[];
  posCredits?: PosCredit[];
}

export type NormalizedPaymentMethod =
  | "Cash"
  | "Mobile Money"
  | "Bank Transfer"
  | "Card"
  | "Other";

export const PAYMENT_METHODS_ORDER: NormalizedPaymentMethod[] = [
  "Cash",
  "Mobile Money",
  "Bank Transfer",
  "Card",
  "Other",
];

// USALI-aligned hospitality expense categories
export const USALI_EXPENSE_CATEGORIES = [
  "Food & Beverage Supplies",
  "Utilities & Energy (Water/Power/Fuel)",
  "Payroll & Staff Wages",
  "Housekeeping & Linen Supplies",
  "Repairs & Property Maintenance",
  "Administration & Office",
  "Sales, Marketing & Commissions",
  "Taxes, Licenses & RRA Fees",
  "Guest Transport & Logistics",
  "General & Miscellaneous",
] as const;

export const OTHER_REVENUE_SOURCES = [
  "Laundry & Valet",
  "Garden & Pool Access",
  "Airport / Shuttle Transport",
  "Gym & Fitness Pass",
  "Late Checkout / Early Check-in",
  "Venue / Grounds Rental",
  "Mini-Bar & Shop",
  "General Miscellaneous",
] as const;

export interface PaymentMethodSummary {
  method: NormalizedPaymentMethod;
  inflow: number;
  outflow: number;
  net: number;
  transactionCount: number;
}

export interface LedgerInflowRow {
  id: string;
  date: string;
  stream:
    | "Room Bookings"
    | "Customer Advances"
    | "Invoices & Receipts"
    | "Dining & Bar (POS)"
    | "Sauna & Wellness"
    | "Conference & Events"
    | "Other Revenue";
  description: string;
  reference: string;
  paymentMethod: NormalizedPaymentMethod;
  amount: number;
}

export type AgingBucket = "current" | "1-30" | "31-60" | "60+";

export interface ReceivableItem {
  id: string;
  source: "Room Booking" | "Invoice" | "Conference" | "Sauna" | "POS Credit (IDENI)";
  guestOrClient: string;
  reference: string;
  serviceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  daysOverdue: number;
  agingBucket: AgingBucket;
  status: string;
  posCreditId?: string;
  posCreditSource?: PosCredit["source"];
  phone?: string;
  roomNumber?: string;
}

export interface AuditAlert {
  id: string;
  severity: "warning" | "critical" | "info";
  title: string;
  detail: string;
  actionTab?: "overview" | "reconciliation" | "ledger" | "receivables" | "advances" | "pnl";
}

export interface FinancialSnapshot {
  period: ReportPeriod;
  anchorDate: string;
  range: PeriodDateRange & { daysInPeriod: number };
  cash: {
    roomCash: number;
    directAdvancesCash: number;
    saunaCash: number;
    conferenceCash: number;
    diningPosCash: number;
    invoiceReceiptsCash: number;
    otherRevenueCash: number;
    collectedRevenues: number; // Operating money collected (Rooms + POS + Sauna + Events + Invoices + Other, excluding Advances)
    collectedNetProfit: number; // collectedRevenues - totalExpenses
    grossCashInflow: number;
    refundsOutflow: number;
    netCashInflow: number;
    totalExpenses: number;
    netCashFlow: number;
    byPaymentMethod: Record<NormalizedPaymentMethod, PaymentMethodSummary>;
  };
  accrual: {
    roomsEarned: number;
    diningEarned: number;
    saunaEarned: number;
    conferenceEarned: number;
    nonBookingInvoicesEarned: number;
    otherEarned: number;
    advanceRecognizedRevenue: number;
    totalEarnedRevenue: number;
    totalOperatingExpenses: number;
    gop: number;
    gopMarginPct: number;
    expensesByCategory: Array<{
      category: string;
      amount: number;
      count: number;
      sharePct: number;
    }>;
  };
  kpis: {
    totalRooms: number;
    availableRoomNights: number;
    soldRoomNights: number;
    occupancyPct: number;
    adr: number;
    revPar: number;
    tRevPar: number;
    collectionRatioPct: number;
    expenseRatioPct: number;
  };
  advances: {
    directAdvancesHeld: number;
    bookingAdvancesHeld: number;
    totalUnearnedLiability: number;
    activeDirectCount: number;
    activeBookingAdvanceCount: number;
    deduplicatedLinkedCount: number;
    linkedAdvanceIds: Set<string>;
  };
  receivables: {
    items: ReceivableItem[];
    totalReceivables: number;
    overdueReceivables: number;
    byBucket: Record<AgingBucket, { count: number; amount: number }>;
    bySource: Record<ReceivableItem["source"], { count: number; amount: number }>;
  };
  tax: {
    vatRatePct: number;
    invoicedTaxableBase: number;
    invoicedOutputVat: number;
    invoicedGrossTotal: number;
    operationalGrossRevenue: number;
    estimatedOperationalVat: number;
    estimatedOperationalNet: number;
    totalEstimatedOutputVat: number;
    totalNetRevenueExVat: number;
  };
  ledger: {
    inflowEntries: LedgerInflowRow[];
    expenseEntries: AccountingExpenseInput[];
    bookingRows: AccountingBookingInput[];
    saunaRows: AccountingSaunaInput[];
    conferenceRows: AccountingConferenceInput[];
    posRows: AccountingPosHistoryInput[];
    advanceRows: CustomerAdvance[];
    receiptRows: Receipt[];
    otherRevenueRows: AccountingOtherRevenueInput[];
    invoicedBookingIds: Set<string>;
  };
  auditAlerts: AuditAlert[];
}

export interface MetricDelta {
  current: number;
  previous: number;
  delta: number;
  pctChange: number | null; // null when previous === 0
}

export interface FinancialComparison {
  current: FinancialSnapshot;
  previous: FinancialSnapshot;
  deltas: {
    netCashInflow: MetricDelta;
    totalEarnedRevenue: MetricDelta;
    totalExpenses: MetricDelta;
    netCashFlow: MetricDelta;
    gop: MetricDelta;
    occupancyPct: MetricDelta;
    adr: MetricDelta;
    revPar: MetricDelta;
  };
}

// ── Date Helpers ─────────────────────────────────────────────────────────
function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function diffDaysIso(startIso: string, endIso: string): number {
  const s = extractIsoDate(startIso);
  const e = extractIsoDate(endIso);
  if (!s || !e) return 0;
  return Math.round((isoToUtcMs(e) - isoToUtcMs(s)) / 86_400_000);
}

/**
 * Counts how many stay nights of [checkIn, checkOut) fall inside inclusive [rangeStart, rangeEnd].
 */
export function countOverlappingStayNights(
  checkIn?: string,
  checkOut?: string,
  rangeStart?: string,
  rangeEnd?: string,
  fallbackDays?: number
): { overlapNights: number; totalStayNights: number } {
  const ci = extractIsoDate(checkIn);
  if (!ci || !rangeStart || !rangeEnd) {
    return { overlapNights: 0, totalStayNights: Math.max(1, fallbackDays || 1) };
  }

  let co = extractIsoDate(checkOut);
  let totalStayNights = co ? diffDaysIso(ci, co) : 0;
  if (totalStayNights <= 0) {
    totalStayNights = Math.max(1, Number(fallbackDays) || 1);
    co = shiftIsoDate(ci, totalStayNights);
  }

  const rangeEndExclusive = shiftIsoDate(rangeEnd, 1);
  const effectiveStart = ci > rangeStart ? ci : rangeStart;
  const effectiveEnd = co! < rangeEndExclusive ? co! : rangeEndExclusive;
  const overlapNights = Math.max(0, diffDaysIso(effectiveStart, effectiveEnd));

  return { overlapNights, totalStayNights };
}

export function normalizePaymentMethod(raw?: string): NormalizedPaymentMethod {
  const val = String(raw || "")
    .trim()
    .toLowerCase();
  if (!val || val === "cash" || val.includes("cash") || val.includes("drawer")) {
    return "Cash";
  }
  if (
    val.includes("momo") ||
    val.includes("mobile") ||
    val.includes("mtn") ||
    val.includes("airtel")
  ) {
    return "Mobile Money";
  }
  if (
    val.includes("bank") ||
    val.includes("transfer") ||
    val.includes("wire") ||
    val.includes("cheque") ||
    val.includes("check") ||
    val.includes("eft")
  ) {
    return "Bank Transfer";
  }
  if (
    val.includes("card") ||
    val.includes("visa") ||
    val.includes("master") ||
    val.includes("pos card") ||
    val.includes("credit") ||
    val.includes("debit")
  ) {
    return "Card";
  }
  return "Other";
}

function isIsoInRange(
  dateStr: string | undefined | null,
  start: string,
  end: string
): boolean {
  const iso = extractIsoDate(dateStr);
  if (!iso) return false;
  return iso >= start && iso <= end;
}

function makeDelta(current: number, previous: number): MetricDelta {
  const delta = current - previous;
  const pctChange =
    previous === 0 ? null : Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
  return { current, previous, delta, pctChange };
}

function classifyAgingBucket(daysOverdue: number): AgingBucket {
  if (daysOverdue <= 0) return "current";
  if (daysOverdue <= 30) return "1-30";
  if (daysOverdue <= 60) return "31-60";
  return "60+";
}

// ── Core Unified Financial Snapshot ──────────────────────────────────────
export function computeFinancialSnapshot(
  data: AccountingDataset,
  period: ReportPeriod,
  anchorDate: string,
  lang = "en"
): FinancialSnapshot {
  const safeAnchor = extractIsoDate(anchorDate) || getTodayIso();
  const baseRange = getDateRangeForPeriod(period, safeAnchor, lang);
  const daysInPeriod = Math.max(1, diffDaysIso(baseRange.start, baseRange.end) + 1);
  const range = { ...baseRange, daysInPeriod };
  const todayIso = getTodayIso();
  const asOfDate = range.end < todayIso ? range.end : todayIso;

  const bookings = data.bookings || [];
  const conferenceBookings = data.conferenceBookings || [];
  const saunaBookings = data.saunaBookings || [];
  const dailySalesHistory = data.dailySalesHistory || [];
  const expenses = data.expenses || [];
  const otherRevenues = data.otherRevenues || [];
  const customerAdvances = data.customerAdvances || [];
  const invoices = data.invoices || [];
  const receipts = data.receipts || [];
  const roomsData = data.roomsData || [];
  const posCredits = data.posCredits || [];

  // Bookings settled via official invoice receipts (prevents double-counting)
  const invoicedBookingIds = new Set<string>(
    receipts.map((r) => r.order_id).filter((id): id is string => Boolean(id))
  );

  // Active bookings map (for deduplicating CustomerAdvance linked to bookingId)
  const bookingById = new Map<string, AccountingBookingInput>();
  for (const b of bookings) {
    if (b.id) bookingById.set(b.id.trim().toLowerCase(), b);
  }

  const linkedAdvanceIds = new Set<string>();
  const advanceSettledByTarget = new Map<string, number>();
  for (const adv of customerAdvances) {
    if (adv.bookingId) {
      const matched = bookingById.get(adv.bookingId.trim().toLowerCase());
      if (matched && matched.status !== "Cancelled" && getBookingCollectedAmount(matched) > 0) {
        linkedAdvanceIds.add(adv.id);
      }
    }
    for (const entry of adv.consumptions || []) {
      if (entry.mode === "bill_settlement" && entry.targetType && entry.targetId) {
        const key = `${entry.targetType}:${entry.targetId}`;
        advanceSettledByTarget.set(
          key,
          (advanceSettledByTarget.get(key) || 0) + Math.max(0, Number(entry.amount) || 0)
        );
      }
    }
  }

  // Initialize Payment Method ledger
  const byPaymentMethod = {} as Record<NormalizedPaymentMethod, PaymentMethodSummary>;
  for (const m of PAYMENT_METHODS_ORDER) {
    byPaymentMethod[m] = { method: m, inflow: 0, outflow: 0, net: 0, transactionCount: 0 };
  }
  const addPmInflow = (rawMethod: string | undefined, amount: number) => {
    if (!amount || amount <= 0) return;
    const m = normalizePaymentMethod(rawMethod);
    byPaymentMethod[m].inflow += amount;
    byPaymentMethod[m].net += amount;
    byPaymentMethod[m].transactionCount += 1;
  };
  const addPmOutflow = (rawMethod: string | undefined, amount: number) => {
    if (!amount || amount <= 0) return;
    const m = normalizePaymentMethod(rawMethod);
    byPaymentMethod[m].outflow += amount;
    byPaymentMethod[m].net -= amount;
    byPaymentMethod[m].transactionCount += 1;
  };

  const inflowEntries: LedgerInflowRow[] = [];

  // ── 1. CASH COLLECTIONS (INFLOWS) IN PERIOD ────────────────────────────
  // 1a. Room bookings collected (excluding Cancelled & invoiced bookings)
  const bookingRows = bookings.filter(
    (b) =>
      b.status !== "Cancelled" &&
      !invoicedBookingIds.has(b.id) &&
      isIsoInRange(b.advanceDate || b.checkIn, range.start, range.end)
  );
  let roomCash = 0;
  for (const b of bookingRows) {
    const settledViaAdvance = advanceSettledByTarget.get(`booking:${b.id}`) || 0;
    const collected = Math.max(0, getBookingCollectedAmount(b) - settledViaAdvance);
    if (collected > 0) {
      roomCash += collected;
      const pm = normalizePaymentMethod(b.paymentMethod);
      addPmInflow(pm, collected);
      inflowEntries.push({
        id: `room-${b.id}`,
        date: extractIsoDate(b.advanceDate || b.checkIn) || range.start,
        stream: "Room Bookings",
        description: `${b.guestName} · ${b.roomType}${b.days ? ` (${b.days}n)` : ""} · ${b.paymentStatus || "Full Paid"}`,
        reference: b.id,
        paymentMethod: pm,
        amount: collected,
      });
    }
  }

  // 1b. Direct Customer Advances deposited in period (excluding linked duplicates)
  const advanceRows = customerAdvances.filter(
    (a) =>
      !linkedAdvanceIds.has(a.id) &&
      isIsoInRange(a.depositDate, range.start, range.end)
  );
  let directAdvancesCash = 0;
  for (const a of advanceRows) {
    const amt = Math.max(0, Number(a.totalAmount) || 0);
    if (amt > 0) {
      directAdvancesCash += amt;
      const pm = normalizePaymentMethod(a.paymentMethod);
      addPmInflow(pm, amt);
      inflowEntries.push({
        id: `adv-${a.id}`,
        date: extractIsoDate(a.depositDate) || range.start,
        stream: "Customer Advances",
        description: `${a.guestName}${a.notes ? ` · ${a.notes}` : ""}`,
        reference: a.bookingId || a.id,
        paymentMethod: pm,
        amount: amt,
      });
    }
  }

  // 1c. Refunded Advances (cash outflow on refundDate)
  let refundsOutflow = 0;
  for (const a of customerAdvances) {
    if (a.status === "Refunded") {
      const refDate = a.refundDate || a.depositDate;
      if (isIsoInRange(refDate, range.start, range.end)) {
        const refAmt = Math.max(
          0,
          Number(a.refundedAmount ?? Math.max(0, (a.totalAmount || 0) - (a.consumedAmount || 0))) || 0
        );
        if (refAmt > 0) {
          refundsOutflow += refAmt;
          addPmOutflow(a.paymentMethod, refAmt);
        }
      }
    }
  }

  // 1d. Sauna & Wellness collected in period
  const saunaRows = saunaBookings.filter(
    (s) =>
      isActiveSaunaSession(s.status) &&
      isIsoInRange(s.paymentDate || s.date, range.start, range.end)
  );
  let saunaCash = 0;
  for (const s of saunaRows) {
    const settledViaAdvance = advanceSettledByTarget.get(`sauna:${s.id}`) || 0;
    const collected = Math.max(0, getSaunaCollectedAmount(s) - settledViaAdvance);
    if (collected > 0) {
      saunaCash += collected;
      const pm = normalizePaymentMethod(s.paymentMethod);
      addPmInflow(pm, collected);
      inflowEntries.push({
        id: `sauna-${s.id}`,
        date: extractIsoDate(s.paymentDate || s.date) || range.start,
        stream: "Sauna & Wellness",
        description: `${s.guestName} · ${s.sessionType} (${s.guests || 1}p)`,
        reference: s.roomNumber || s.id,
        paymentMethod: pm,
        amount: collected,
      });
    }
  }

  // 1e. Conferences & Events collected in period
  const conferenceRows = conferenceBookings.filter(
    (c) =>
      c.status !== "Declined" &&
      isIsoInRange(c.paymentDate || c.date, range.start, range.end)
  );
  let conferenceCash = 0;
  for (const c of conferenceRows) {
    const settledViaAdvance = advanceSettledByTarget.get(`conference:${c.id}`) || 0;
    const collected = Math.max(0, getEventCollectedAmount(c) - settledViaAdvance);
    if (collected > 0) {
      conferenceCash += collected;
      const pm = normalizePaymentMethod(c.paymentMethod);
      addPmInflow(pm, collected);
      inflowEntries.push({
        id: `conf-${c.id}`,
        date: extractIsoDate(c.paymentDate || c.date) || range.start,
        stream: "Conference & Events",
        description: `${c.eventType} · ${c.contactName} (${c.guests || 0} guests)`,
        reference: c.id,
        paymentMethod: pm,
        amount: collected,
      });
    }
  }

  // 1f. Dining & Bar POS sales in period (uses Work Period Cash/CODE-POS split when available; excludes unpaid IDENI Credit!)
  const posRows = dailySalesHistory.filter((h) => isIsoInRange(h.date, range.start, range.end));
  let diningPosCash = 0;
  for (const h of posRows) {
    const grossAmt = Math.max(0, Number(h.totalSales) || 0);
    const hasWp =
      Boolean(h.hasWorkPeriod) ||
      Number(h.creditAmount || 0) > 0 ||
      h.collectedAmount !== undefined;
    const creditAmt = hasWp ? Math.max(0, Number(h.creditAmount ?? h.paymentMethods?.credit ?? 0) || 0) : 0;
    const collectedAmt = hasWp
      ? Math.max(0, Number(h.collectedAmount ?? Math.max(0, grossAmt - creditAmt)) || 0)
      : grossAmt;

    if (collectedAmt > 0) {
      diningPosCash += collectedAmt;
      const pmCash = Math.max(0, Number(h.cashAmount ?? h.paymentMethods?.cash ?? 0) || 0);
      const pmMomo = Math.max(0, Number(h.codePosAmount ?? h.paymentMethods?.mobileMoney ?? 0) || 0);
      const pmCard = Math.max(0, Number(h.cardAmount ?? h.paymentMethods?.card ?? 0) || 0);
      const pmBank = Math.max(0, Number(h.bankTransferAmount ?? h.paymentMethods?.bankTransfer ?? 0) || 0);
      const splitSum = pmCash + pmMomo + pmCard + pmBank;
      const refStr = h.periodFrom && h.periodTo ? `${h.periodFrom}–${h.periodTo}` : h.date;
      const isoDate = extractIsoDate(h.date) || range.start;

      if (splitSum > 0) {
        if (pmCash > 0) {
          addPmInflow("Cash", pmCash);
          inflowEntries.push({
            id: `pos-cash-${h.date}-${h.periodFrom || ""}`,
            date: isoDate,
            stream: "Dining & Bar (POS)",
            description: `SimbaPOS Cash Sales${h.ticketCount ? ` (${h.ticketCount} tickets)` : ""}`,
            reference: refStr,
            paymentMethod: "Cash",
            amount: pmCash,
          });
        }
        if (pmMomo > 0) {
          addPmInflow("Mobile Money", pmMomo);
          inflowEntries.push({
            id: `pos-momo-${h.date}-${h.periodFrom || ""}`,
            date: isoDate,
            stream: "Dining & Bar (POS)",
            description: `SimbaPOS CODE/POS Sales${h.ticketCount ? ` (${h.ticketCount} tickets)` : ""}`,
            reference: refStr,
            paymentMethod: "Mobile Money",
            amount: pmMomo,
          });
        }
        if (pmCard > 0) {
          addPmInflow("Card", pmCard);
          inflowEntries.push({
            id: `pos-card-${h.date}-${h.periodFrom || ""}`,
            date: isoDate,
            stream: "Dining & Bar (POS)",
            description: `SimbaPOS Card Sales`,
            reference: refStr,
            paymentMethod: "Card",
            amount: pmCard,
          });
        }
        if (pmBank > 0) {
          addPmInflow("Bank Transfer", pmBank);
          inflowEntries.push({
            id: `pos-bank-${h.date}-${h.periodFrom || ""}`,
            date: isoDate,
            stream: "Dining & Bar (POS)",
            description: `SimbaPOS Bank Transfer Sales`,
            reference: refStr,
            paymentMethod: "Bank Transfer",
            amount: pmBank,
          });
        }
        if (collectedAmt > splitSum) {
          const remainder = collectedAmt - splitSum;
          addPmInflow("Cash", remainder);
          inflowEntries.push({
            id: `pos-other-${h.date}-${h.periodFrom || ""}`,
            date: isoDate,
            stream: "Dining & Bar (POS)",
            description: `SimbaPOS Other Collected Sales`,
            reference: refStr,
            paymentMethod: "Cash",
            amount: remainder,
          });
        }
      } else {
        addPmInflow("Cash", collectedAmt);
        inflowEntries.push({
          id: `pos-${h.date}-${h.periodFrom || ""}`,
          date: isoDate,
          stream: "Dining & Bar (POS)",
          description: `SimbaPOS Sales${h.totalItemsSold ? ` (${h.totalItemsSold} items)` : ""}`,
          reference: refStr,
          paymentMethod: "Cash",
          amount: collectedAmt,
        });
      }
    }
  }

  // 1f-ii. POS Credit (IDENI) Payments Collected in Period (counted as cash on collection date; zero accrual double-count!)
  for (const credit of posCredits) {
    for (const pay of credit.payments || []) {
      const payAmt = Math.max(0, Number(pay.amount) || 0);
      if (payAmt <= 0 || !isIsoInRange(pay.date, range.start, range.end)) continue;
      if (pay.paymentMethod === "ADVANCE_CREDIT") continue; // Already counted when advance was deposited!
      diningPosCash += payAmt;
      addPmInflow(pay.paymentMethod, payAmt);
      inflowEntries.push({
        id: `poscr-pay-${credit.id}-${pay.id}`,
        date: extractIsoDate(pay.date) || range.start,
        stream: "Dining & Bar (POS)",
        description: `POS Credit (IDENI) Collected — ${pay.paidBy || credit.customerName}`,
        reference: pay.reference || credit.id,
        paymentMethod: normalizePaymentMethod(pay.paymentMethod),
        amount: payAmt,
      });
    }
  }

  // 1g. Official Receipts (Invoice Payments) in period — exclude Advance Credit settlements (cash already collected on deposit)
  const receiptRows = receipts.filter(
    (r) =>
      r.payment_status !== "REFUNDED" &&
      r.payment_method !== "ADVANCE_CREDIT" &&
      !String(r.transaction_reference || "").startsWith("ADV-SETTLE-") &&
      isIsoInRange(r.payment_date, range.start, range.end)
  );
  let invoiceReceiptsCash = 0;
  for (const r of receiptRows) {
    const amt = Math.max(0, Number(r.amount_received) || 0);
    if (amt > 0) {
      invoiceReceiptsCash += amt;
      const pm = normalizePaymentMethod(r.payment_method);
      addPmInflow(pm, amt);
      inflowEntries.push({
        id: `rec-${r.id}`,
        date: extractIsoDate(r.payment_date) || range.start,
        stream: "Invoices & Receipts",
        description: `${r.customer?.name || "Client"} · ${r.invoice_reference_id}`,
        reference: r.receipt_number,
        paymentMethod: pm,
        amount: amt,
      });
    }
  }

  // 1h. Other Revenues in period
  const otherRevenueRows = otherRevenues.filter((r) =>
    isIsoInRange(r.date, range.start, range.end)
  );
  let otherRevenueCash = 0;
  for (const r of otherRevenueRows) {
    const amt = Math.max(0, Number(r.amount) || 0);
    if (amt > 0) {
      otherRevenueCash += amt;
      const pm = normalizePaymentMethod(r.paymentMethod);
      addPmInflow(pm, amt);
      inflowEntries.push({
        id: `other-${r.id}`,
        date: extractIsoDate(r.date) || range.start,
        stream: "Other Revenue",
        description: `${r.source || "Other"} · ${r.description || "—"}`,
        reference: r.reference || r.id,
        paymentMethod: pm,
        amount: amt,
      });
    }
  }

  const collectedRevenues =
    roomCash +
    saunaCash +
    conferenceCash +
    diningPosCash +
    invoiceReceiptsCash +
    otherRevenueCash;

  const grossCashInflow = collectedRevenues + directAdvancesCash;
  const netCashInflow = Math.max(0, grossCashInflow - refundsOutflow);

  // ── 2. OPERATING EXPENSES IN PERIOD ────────────────────────────────────
  const expenseEntries = expenses
    .filter((e) => isIsoInRange(e.date, range.start, range.end))
    .sort((a, b) => (extractIsoDate(b.date) || "").localeCompare(extractIsoDate(a.date) || ""));

  let totalExpenses = 0;
  const expCategoryMap = new Map<string, { amount: number; count: number }>();
  for (const e of expenseEntries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    totalExpenses += amt;
    addPmOutflow(e.paymentMethod, amt);
    const cat = (e.category || "General & Miscellaneous").trim();
    const prev = expCategoryMap.get(cat) || { amount: 0, count: 0 };
    expCategoryMap.set(cat, { amount: prev.amount + amt, count: prev.count + 1 });
  }

  const expensesByCategory = Array.from(expCategoryMap.entries())
    .map(([category, v]) => ({
      category,
      amount: v.amount,
      count: v.count,
      sharePct: totalExpenses > 0 ? Math.round((v.amount / totalExpenses) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const netCashFlow = netCashInflow - totalExpenses;
  const collectedNetProfit = collectedRevenues - totalExpenses;

  // ── 3. USALI EARNED OPERATIONAL REVENUE (ACCRUAL) & HOSPITALITY KPIs ──
  let roomsEarnedExact = 0;
  let soldRoomNights = 0;
  for (const b of bookings) {
    if (b.status !== "Confirmed" && b.status !== "Completed") continue;
    const { overlapNights, totalStayNights } = countOverlappingStayNights(
      b.checkIn,
      b.checkOut,
      range.start,
      range.end,
      b.days
    );
    if (overlapNights > 0) {
      const nightlyRevenue = (Number(b.amount) || 0) / Math.max(1, totalStayNights);
      roomsEarnedExact += nightlyRevenue * overlapNights;
      soldRoomNights += overlapNights * Math.max(1, Number(b.numberOfRooms) || 1);
    }
  }
  // Direct service consumptions from Customer Advances in period (recognizes earned revenue without double cash!)
  let advRoomsEarned = 0;
  let advDiningEarned = 0;
  let advSaunaEarned = 0;
  let advConferenceEarned = 0;
  let advOtherEarned = 0;

  for (const adv of customerAdvances) {
    for (const entry of adv.consumptions || []) {
      if (entry.mode !== "direct_service") continue;
      if (!isIsoInRange(entry.date, range.start, range.end)) continue;
      const amt = Math.max(0, Number(entry.amount) || 0);
      if (amt <= 0) continue;
      switch (entry.department) {
        case "Rooms":
          advRoomsEarned += amt;
          break;
        case "Dining & Bar":
          advDiningEarned += amt;
          break;
        case "Sauna & Wellness":
          advSaunaEarned += amt;
          break;
        case "Conference & Events":
          advConferenceEarned += amt;
          break;
        default:
          advOtherEarned += amt;
          break;
      }
    }
  }
  const advanceRecognizedRevenue = Math.round(
    advRoomsEarned + advDiningEarned + advSaunaEarned + advConferenceEarned + advOtherEarned
  );

  const roomsEarned = Math.round(roomsEarnedExact + advRoomsEarned);

  const saunaEarned =
    saunaBookings
      .filter((s) => isActiveSaunaSession(s.status) && isIsoInRange(s.date, range.start, range.end))
      .reduce((sum, s) => sum + getSaunaEarnedAmount(s), 0) + advSaunaEarned;

  const conferenceEarned =
    conferenceBookings
      .filter((c) => isIsoInRange(c.date, range.start, range.end))
      .reduce((sum, c) => sum + getEventEarnedAmount(c), 0) + advConferenceEarned;

  // Earned Dining & Bar (Accrual): full POS sales earned in period (Cash + CODE/POS + IDENI) + manual credits + advance dining
  // Collecting an old IDENI credit later hits Cash Flow only, never double-counted as new Accrual revenue!
  const posGrossEarned = posRows.reduce((sum, h) => sum + Math.max(0, Number(h.totalSales) || 0), 0);
  const manualPosCreditsEarned = posCredits
    .filter((c) => c.source === "manual" && isIsoInRange(c.date, range.start, range.end))
    .reduce((sum, c) => sum + Math.max(0, Number(c.totalAmount) || 0), 0);
  const diningEarned = posGrossEarned + manualPosCreditsEarned + advDiningEarned;
  const otherEarned = otherRevenueCash + advOtherEarned;

  // Non-booking official invoices earned in period (avoid double counting room bookings)
  const bookingIdSet = new Set(bookings.map((b) => b.id));
  const nonBookingInvoicesEarned = invoices
    .filter(
      (inv) =>
        inv.status !== "CANCELLED" &&
        inv.status !== "DRAFT" &&
        (!inv.order_id || !bookingIdSet.has(inv.order_id)) &&
        isIsoInRange(inv.issue_date, range.start, range.end)
    )
    .reduce((sum, inv) => sum + (Number(inv.summary?.grand_total) || 0), 0);

  const totalEarnedRevenue = Math.round(
    roomsEarned +
      diningEarned +
      saunaEarned +
      conferenceEarned +
      nonBookingInvoicesEarned +
      otherEarned
  );
  const gop = totalEarnedRevenue - totalExpenses;
  const gopMarginPct =
    totalEarnedRevenue > 0 ? Math.round((gop / totalEarnedRevenue) * 1000) / 10 : 0;

  // Hospitality Executive KPIs
  const totalRooms = roomsData.length;
  const availableRoomNights = totalRooms * daysInPeriod;
  const occupancyPct =
    availableRoomNights > 0
      ? Math.min(100, Math.round((soldRoomNights / availableRoomNights) * 1000) / 10)
      : 0;
  const adr = soldRoomNights > 0 ? Math.round(roomsEarned / soldRoomNights) : 0;
  const revPar = availableRoomNights > 0 ? Math.round(roomsEarned / availableRoomNights) : 0;
  const tRevPar =
    availableRoomNights > 0 ? Math.round(totalEarnedRevenue / availableRoomNights) : 0;
  const collectionRatioPct =
    totalEarnedRevenue > 0 ? Math.round((netCashInflow / totalEarnedRevenue) * 1000) / 10 : 0;
  const expenseRatioPct =
    totalEarnedRevenue > 0 ? Math.round((totalExpenses / totalEarnedRevenue) * 1000) / 10 : 0;

  // ── 4. CUSTOMER ADVANCES & UNEARNED REVENUE LIABILITY ─────────────────
  let directAdvancesHeld = 0;
  let activeDirectCount = 0;
  for (const a of customerAdvances) {
    if (a.status !== "Active" || linkedAdvanceIds.has(a.id)) continue;
    const rem =
      a.balanceRemaining !== undefined
        ? Math.max(0, Number(a.balanceRemaining) || 0)
        : Math.max(
            0,
            (Number(a.totalAmount) || 0) -
              (Number(a.consumedAmount) || 0) -
              (Number(a.refundedAmount) || 0)
          );
    if (rem > 0) {
      directAdvancesHeld += rem;
      activeDirectCount += 1;
    }
  }

  let bookingAdvancesHeld = 0;
  let activeBookingAdvanceCount = 0;
  for (const b of bookings) {
    if (b.status === "Cancelled" || b.status === "Completed") continue;
    const collected = getBookingCollectedAmount(b);
    if (collected <= 0) continue;

    // Automatically recognize nights already consumed up to asOfDate so unearned liability stays honest
    const ci = extractIsoDate(b.checkIn);
    let autoConsumed = 0;
    if (ci && ci <= asOfDate) {
      const { overlapNights, totalStayNights } = countOverlappingStayNights(
        b.checkIn,
        b.checkOut,
        ci,
        asOfDate,
        b.days
      );
      const nightly = (Number(b.amount) || 0) / Math.max(1, totalStayNights);
      autoConsumed = Math.round(Math.min(collected, overlapNights * nightly));
    }
    const effectiveConsumed = Math.max(Number(b.consumedAmount) || 0, autoConsumed);
    const unearned = Math.max(0, collected - effectiveConsumed);
    if (unearned > 0) {
      bookingAdvancesHeld += unearned;
      activeBookingAdvanceCount += 1;
    }
  }

  const totalUnearnedLiability = directAdvancesHeld + bookingAdvancesHeld;

  // ── 5. ACCOUNTS RECEIVABLE (AR) & AGING ANALYSIS ──────────────────────
  const receivableItems: ReceivableItem[] = [];

  // Open Invoices
  const openInvoiceBookingIds = new Set<string>();
  for (const inv of invoices) {
    if (inv.status === "CANCELLED" || inv.status === "DRAFT") continue;
    const balance = Math.max(0, Number(inv.summary?.balance_due) || 0);
    if (balance <= 0) continue;
    if (inv.order_id) openInvoiceBookingIds.add(inv.order_id);
    const due = extractIsoDate(inv.due_date) || extractIsoDate(inv.issue_date) || todayIso;
    const daysOverdue = Math.max(0, diffDaysIso(due, todayIso));
    receivableItems.push({
      id: `ar-inv-${inv.id}`,
      source: "Invoice",
      guestOrClient: inv.customer?.name || "Corporate Client",
      reference: inv.invoice_number,
      serviceDate: extractIsoDate(inv.issue_date) || due,
      dueDate: due,
      totalAmount: Number(inv.summary?.grand_total) || 0,
      paidAmount: Number(inv.summary?.amount_paid) || 0,
      balanceDue: balance,
      daysOverdue,
      agingBucket: classifyAgingBucket(daysOverdue),
      status: daysOverdue > 0 ? "OVERDUE" : inv.status,
    });
  }

  // Unpaid Room Bookings (excluding bookings already tracked on an open invoice)
  for (const b of bookings) {
    if (openInvoiceBookingIds.has(b.id) || invoicedBookingIds.has(b.id)) continue;
    const balance = getBookingUnpaidBalance(b);
    if (balance <= 0) continue;
    const due = extractIsoDate(b.checkOut) || extractIsoDate(b.checkIn) || todayIso;
    const daysOverdue = Math.max(0, diffDaysIso(due, todayIso));
    receivableItems.push({
      id: `ar-room-${b.id}`,
      source: "Room Booking",
      guestOrClient: `${b.guestName} (${b.roomType})`,
      reference: b.id,
      serviceDate: extractIsoDate(b.checkIn) || due,
      dueDate: due,
      totalAmount: Number(b.amount) || 0,
      paidAmount: getBookingCollectedAmount(b),
      balanceDue: balance,
      daysOverdue,
      agingBucket: classifyAgingBucket(daysOverdue),
      status: b.paymentStatus || "Not Yet Paid",
    });
  }

  // Unpaid Conferences
  for (const c of conferenceBookings) {
    const balance = getEventUnpaidBalance(c);
    if (balance <= 0) continue;
    const due = extractIsoDate(c.date) || todayIso;
    const daysOverdue = Math.max(0, diffDaysIso(due, todayIso));
    receivableItems.push({
      id: `ar-conf-${c.id}`,
      source: "Conference",
      guestOrClient: `${c.contactName} · ${c.eventType}`,
      reference: c.id,
      serviceDate: due,
      dueDate: due,
      totalAmount: getEventEarnedAmount(c),
      paidAmount: getEventCollectedAmount(c),
      balanceDue: balance,
      daysOverdue,
      agingBucket: classifyAgingBucket(daysOverdue),
      status: c.paymentStatus || "Not Yet Paid",
    });
  }

  // Unpaid Sauna Sessions
  for (const s of saunaBookings) {
    const balance = getSaunaUnpaidBalance(s);
    if (balance <= 0) continue;
    const due = extractIsoDate(s.date) || todayIso;
    const daysOverdue = Math.max(0, diffDaysIso(due, todayIso));
    receivableItems.push({
      id: `ar-sauna-${s.id}`,
      source: "Sauna",
      guestOrClient: `${s.guestName} · ${s.sessionType}`,
      reference: s.id,
      serviceDate: due,
      dueDate: due,
      totalAmount: getSaunaEarnedAmount(s),
      paidAmount: getSaunaCollectedAmount(s),
      balanceDue: balance,
      daysOverdue,
      agingBucket: classifyAgingBucket(daysOverdue),
      status: s.paymentStatus || "Not Yet Paid",
    });
  }

  // Unpaid POS Credits (IDENI) — auto-synced from Work Period Reports or split/manual bar credits
  for (const c of posCredits) {
    const balance = Math.max(0, Number(c.balanceDue) || Math.max(0, (Number(c.totalAmount) || 0) - (Number(c.paidAmount) || 0)));
    if (balance <= 0) continue;
    const svcDate = extractIsoDate(c.date) || todayIso;
    const daysOverdue = Math.max(0, diffDaysIso(svcDate, todayIso));
    receivableItems.push({
      id: `ar-poscr-${c.id}`,
      source: "POS Credit (IDENI)",
      guestOrClient: c.roomNumber ? `${c.customerName} (${c.roomNumber})` : c.customerName,
      reference: c.id,
      serviceDate: svcDate,
      dueDate: svcDate,
      totalAmount: Number(c.totalAmount) || 0,
      paidAmount: Number(c.paidAmount) || 0,
      balanceDue: balance,
      daysOverdue,
      agingBucket: classifyAgingBucket(daysOverdue),
      status: c.status || "Unpaid",
      posCreditId: c.id,
      posCreditSource: c.source,
      phone: c.phone,
      roomNumber: c.roomNumber,
    });
  }

  receivableItems.sort((a, b) => b.daysOverdue - a.daysOverdue || b.balanceDue - a.balanceDue);

  const byBucket: Record<AgingBucket, { count: number; amount: number }> = {
    current: { count: 0, amount: 0 },
    "1-30": { count: 0, amount: 0 },
    "31-60": { count: 0, amount: 0 },
    "60+": { count: 0, amount: 0 },
  };
  const bySource: Record<ReceivableItem["source"], { count: number; amount: number }> = {
    "Room Booking": { count: 0, amount: 0 },
    Invoice: { count: 0, amount: 0 },
    Conference: { count: 0, amount: 0 },
    Sauna: { count: 0, amount: 0 },
    "POS Credit (IDENI)": { count: 0, amount: 0 },
  };

  let totalReceivables = 0;
  let overdueReceivables = 0;
  for (const item of receivableItems) {
    totalReceivables += item.balanceDue;
    if (item.daysOverdue > 0) overdueReceivables += item.balanceDue;
    byBucket[item.agingBucket].count += 1;
    byBucket[item.agingBucket].amount += item.balanceDue;
    bySource[item.source].count += 1;
    bySource[item.source].amount += item.balanceDue;
  }

  // ── 6. RWANDA RRA VAT (18%) TAX SUMMARY ───────────────────────────────
  const VAT_RATE = 18;
  const periodInvoices = invoices.filter(
    (inv) =>
      inv.status !== "CANCELLED" &&
      inv.status !== "DRAFT" &&
      isIsoInRange(inv.issue_date, range.start, range.end)
  );
  const invoicedTaxableBase = Math.round(
    periodInvoices.reduce((s, inv) => s + (Number(inv.summary?.taxable_amount) || 0), 0)
  );
  const invoicedOutputVat = Math.round(
    periodInvoices.reduce((s, inv) => s + (Number(inv.summary?.total_tax) || 0), 0)
  );
  const invoicedGrossTotal = Math.round(
    periodInvoices.reduce((s, inv) => s + (Number(inv.summary?.grand_total) || 0), 0)
  );

  // Operational earned revenue not already on a formal invoice
  const operationalGrossRevenue = Math.max(
    0,
    Math.round(roomsEarned + diningEarned + saunaEarned + conferenceEarned + otherEarned)
  );
  // Standard RRA VAT-inclusive extraction: VAT = Gross * 18 / 118
  const estimatedOperationalVat = Math.round((operationalGrossRevenue * VAT_RATE) / (100 + VAT_RATE));
  const estimatedOperationalNet = operationalGrossRevenue - estimatedOperationalVat;
  const totalEstimatedOutputVat = invoicedOutputVat + estimatedOperationalVat;
  const totalNetRevenueExVat = invoicedTaxableBase + estimatedOperationalNet;

  // ── 7. ACTIONABLE AUDIT ALERTS ────────────────────────────────────────
  const auditAlerts: AuditAlert[] = [];

  const unverifiedSauna = saunaBookings.filter((s) => hasUnverifiedPartialPayment(s));
  const unverifiedEvents = conferenceBookings.filter((c) => hasUnverifiedPartialPayment(c));
  const unverifiedCount = unverifiedSauna.length + unverifiedEvents.length;
  if (unverifiedCount > 0) {
    auditAlerts.push({
      id: "unverified-partials",
      severity: "warning",
      title: `${unverifiedCount} partially paid record(s) missing exact paid amount`,
      detail:
        "Sauna or conference bookings marked 'Partially Paid' without a recorded paid amount are counted as RWF 0 collected until verified (no 50% estimate is invented).",
      actionTab: "receivables",
    });
  }

  if (bySource["POS Credit (IDENI)"].amount > 0) {
    auditAlerts.push({
      id: "open-pos-credits",
      severity: "warning",
      title: `RWF ${bySource["POS Credit (IDENI)"].amount.toLocaleString()} open in POS Credit / IDENI (${bySource["POS Credit (IDENI)"].count} account${bySource["POS Credit (IDENI)"].count > 1 ? "s" : ""})`,
      detail: "Customers took Dining/Bar goods on credit (IDENI). Follow up and record collections in Receivables so cash flow stays reconciled.",
      actionTab: "receivables",
    });
  }

  const periodVoidAmt = posRows.reduce((s, h) => s + Math.max(0, Number(h.voidAmount) || 0), 0);
  const periodVoidCount = posRows.reduce((s, h) => s + Math.max(0, Number(h.voidCount) || 0), 0);
  if (periodVoidAmt > 0) {
    auditAlerts.push({
      id: "pos-voids-audit",
      severity: "info",
      title: `SimbaPOS recorded ${periodVoidCount} voided order(s) totaling RWF ${periodVoidAmt.toLocaleString()} in this period`,
      detail: "Review POS Work Period voids on the Cashier report for loss-prevention and staff audit.",
      actionTab: "overview",
    });
  }

  if (byBucket["31-60"].amount + byBucket["60+"].amount > 0) {
    const agedTotal = byBucket["31-60"].amount + byBucket["60+"].amount;
    const agedCount = byBucket["31-60"].count + byBucket["60+"].count;
    auditAlerts.push({
      id: "aged-receivables",
      severity: "critical",
      title: `RWF ${agedTotal.toLocaleString()} overdue by 30+ days (${agedCount} account${agedCount > 1 ? "s" : ""})`,
      detail: "Review Accounts Receivable aging and initiate guest/corporate follow-up.",
      actionTab: "receivables",
    });
  }

  if (linkedAdvanceIds.size > 0) {
    auditAlerts.push({
      id: "linked-advances-dedup",
      severity: "info",
      title: `${linkedAdvanceIds.size} linked advance folio(s) auto-deduplicated`,
      detail:
        "Advance deposits linked to an already-paid room booking are automatically excluded from direct advance totals to prevent double-counting.",
      actionTab: "advances",
    });
  }

  if (netCashFlow < 0 && (netCashInflow > 0 || totalExpenses > 0)) {
    auditAlerts.push({
      id: "negative-cash-flow",
      severity: "warning",
      title: `Negative net cash flow (-RWF ${Math.abs(netCashFlow).toLocaleString()})`,
      detail: "Operating expenditures exceeded cash collections during the selected period.",
      actionTab: "ledger",
    });
  }

  if (period === "today" && data.dayClosures) {
    const yesterday = shiftIsoDate(todayIso, -1);
    const yesterdayClosed = data.dayClosures.some(
      (c) => extractIsoDate(c.date) === yesterday && c.status === "Closed"
    );
    if (safeAnchor === todayIso && !yesterdayClosed) {
      auditAlerts.push({
        id: "yesterday-unclosed",
        severity: "info",
        title: `Prior business day (${yesterday}) not yet reconciled & closed`,
        detail: "Complete Night Audit / Day Close to lock yesterday's figures against edits.",
        actionTab: "reconciliation",
      });
    }
  }

  inflowEntries.sort((a, b) => b.date.localeCompare(a.date));

  return {
    period,
    anchorDate: safeAnchor,
    range,
    cash: {
      roomCash,
      directAdvancesCash,
      saunaCash,
      conferenceCash,
      diningPosCash,
      invoiceReceiptsCash,
      otherRevenueCash,
      collectedRevenues,
      collectedNetProfit,
      grossCashInflow,
      refundsOutflow,
      netCashInflow,
      totalExpenses,
      netCashFlow,
      byPaymentMethod,
    },
    accrual: {
      roomsEarned,
      diningEarned,
      saunaEarned,
      conferenceEarned,
      nonBookingInvoicesEarned,
      otherEarned,
      advanceRecognizedRevenue,
      totalEarnedRevenue,
      totalOperatingExpenses: totalExpenses,
      gop,
      gopMarginPct,
      expensesByCategory,
    },
    kpis: {
      totalRooms,
      availableRoomNights,
      soldRoomNights,
      occupancyPct,
      adr,
      revPar,
      tRevPar,
      collectionRatioPct,
      expenseRatioPct,
    },
    advances: {
      directAdvancesHeld,
      bookingAdvancesHeld,
      totalUnearnedLiability,
      activeDirectCount,
      activeBookingAdvanceCount,
      deduplicatedLinkedCount: linkedAdvanceIds.size,
      linkedAdvanceIds,
    },
    receivables: {
      items: receivableItems,
      totalReceivables,
      overdueReceivables,
      byBucket,
      bySource,
    },
    tax: {
      vatRatePct: VAT_RATE,
      invoicedTaxableBase,
      invoicedOutputVat,
      invoicedGrossTotal,
      operationalGrossRevenue,
      estimatedOperationalVat,
      estimatedOperationalNet,
      totalEstimatedOutputVat,
      totalNetRevenueExVat,
    },
    ledger: {
      inflowEntries,
      expenseEntries,
      bookingRows,
      saunaRows,
      conferenceRows,
      posRows,
      advanceRows,
      receiptRows,
      otherRevenueRows,
      invoicedBookingIds,
    },
    auditAlerts,
  };
}

/**
 * Computes current period snapshot + previous period snapshot + percentage deltas.
 */
export function computeFinancialComparison(
  data: AccountingDataset,
  period: ReportPeriod,
  anchorDate: string,
  lang = "en"
): FinancialComparison {
  const safeAnchor = extractIsoDate(anchorDate) || getTodayIso();
  const prevAnchor = shiftPeriodAnchor(safeAnchor, period, -1);

  const current = computeFinancialSnapshot(data, period, safeAnchor, lang);
  const previous = computeFinancialSnapshot(data, period, prevAnchor, lang);

  return {
    current,
    previous,
    deltas: {
      netCashInflow: makeDelta(current.cash.netCashInflow, previous.cash.netCashInflow),
      totalEarnedRevenue: makeDelta(
        current.accrual.totalEarnedRevenue,
        previous.accrual.totalEarnedRevenue
      ),
      totalExpenses: makeDelta(current.cash.totalExpenses, previous.cash.totalExpenses),
      netCashFlow: makeDelta(current.cash.netCashFlow, previous.cash.netCashFlow),
      gop: makeDelta(current.accrual.gop, previous.accrual.gop),
      occupancyPct: makeDelta(current.kpis.occupancyPct, previous.kpis.occupancyPct),
      adr: makeDelta(current.kpis.adr, previous.kpis.adr),
      revPar: makeDelta(current.kpis.revPar, previous.kpis.revPar),
    },
  };
}

// ── Formula-safe Excel CSV Export ────────────────────────────────────────
function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function toCsvRow(cells: unknown[]): string {
  return cells.map(escapeCsvCell).join(",") + "\n";
}

export function generatePeriodAccountingCsv(snapshot: FinancialSnapshot): string {
  // UTF-8 BOM so Microsoft Excel opens cleanly with symbols intact
  let csv = "\uFEFF";
  csv += toCsvRow([
    "HOLLYWOOD HOTEL FINANCIAL EXPORT",
    snapshot.range.label,
    snapshot.range.shortRange,
  ]);
  csv += "\n";

  // Summary Block
  csv += toCsvRow(["EXECUTIVE SUMMARY", "AMOUNT (RWF)"]);
  csv += toCsvRow(["Gross Cash Inflow", snapshot.cash.grossCashInflow]);
  csv += toCsvRow(["Advance Refunds Issued", -snapshot.cash.refundsOutflow]);
  csv += toCsvRow(["Net Cash Inflow", snapshot.cash.netCashInflow]);
  csv += toCsvRow(["Total Operating Expenses", -snapshot.cash.totalExpenses]);
  csv += toCsvRow(["Net Cash Flow", snapshot.cash.netCashFlow]);
  csv += toCsvRow(["Earned Operational Revenue (USALI)", snapshot.accrual.totalEarnedRevenue]);
  csv += toCsvRow(["Gross Operating Profit (GOP)", snapshot.accrual.gop]);
  csv += toCsvRow(["GOP Margin (%)", `${snapshot.accrual.gopMarginPct}%`]);
  csv += toCsvRow(["Customer Advances Held (Unearned Liability)", snapshot.advances.totalUnearnedLiability]);
  csv += toCsvRow(["Total Accounts Receivable (Unpaid)", snapshot.receivables.totalReceivables]);
  csv += toCsvRow(["Estimated Output VAT (18% RRA)", snapshot.tax.totalEstimatedOutputVat]);
  csv += toCsvRow(["Occupancy (%)", `${snapshot.kpis.occupancyPct}%`]);
  csv += toCsvRow(["ADR (RWF)", snapshot.kpis.adr]);
  csv += toCsvRow(["RevPAR (RWF)", snapshot.kpis.revPar]);
  csv += "\n";

  // Payment Method Reconciliation
  csv += toCsvRow(["PAYMENT METHOD RECONCILIATION", "INFLOW (RWF)", "OUTFLOW (RWF)", "NET EXPECTED (RWF)", "TXN COUNT"]);
  for (const m of PAYMENT_METHODS_ORDER) {
    const pm = snapshot.cash.byPaymentMethod[m];
    csv += toCsvRow([pm.method, pm.inflow, pm.outflow, pm.net, pm.transactionCount]);
  }
  csv += "\n";

  // Detailed Transaction Ledger
  csv += toCsvRow(["Date", "Entry Type", "Department / Category", "Description", "Reference", "Payment Method", "Amount (RWF)"]);
  for (const row of snapshot.ledger.inflowEntries) {
    csv += toCsvRow([
      row.date,
      "Cash Inflow",
      row.stream,
      row.description,
      row.reference,
      row.paymentMethod,
      row.amount,
    ]);
  }
  for (const exp of snapshot.ledger.expenseEntries) {
    csv += toCsvRow([
      extractIsoDate(exp.date) || exp.date,
      "Expense",
      exp.category,
      exp.description,
      exp.reference || exp.id,
      normalizePaymentMethod(exp.paymentMethod),
      -Math.abs(exp.amount),
    ]);
  }

  return csv;
}
