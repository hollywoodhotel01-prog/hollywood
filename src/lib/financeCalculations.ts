import {
  CurrencyCode,
  Invoice,
  InvoiceLineItem,
  InvoiceSummary,
  PaymentMethod,
  Receipt,
  VendorInfo,
} from "@/types/finance";

export const DEFAULT_VENDOR: VendorInfo = {
  name: "Hollywood Hotel",
  email: "hollywoodhotel01@gmail.com",
  phone: "+250 788 876 479",
  address: "Rwimiyaga, Nyagatare District, Rwanda",
  tax_id: "",
  bank_name: "Bank of Kigali (BK)",
  account_name: "Hollywood Hotel",
  account_number: "100029492241",
  swift_code: "BOKIRWXX",
  momo_code: "250257",
};

export const DEFAULT_PAYMENT_INSTRUCTIONS =
  "Bank Transfer to Bank of Kigali (BK) A/C 100029492241 or MTN MoMo Pay Code: 250257 (Hollywood Hotel)";

const MOCKED_ACCOUNT_RE = /00045-0129384-88|configure/i;
const MOCKED_MOMO_RE = /558291|configure/i;
const MOCKED_TIN_RE = /TIN-102938475|configure/i;

export function normalizeVendorPaymentInfo(vendor?: Partial<VendorInfo> | null): VendorInfo {
  const rawAccount = vendor?.account_number?.trim() || "";
  const rawMomo = vendor?.momo_code?.trim() || "";
  const rawTin = vendor?.tax_id?.trim() || "";

  return {
    name: vendor?.name?.trim() || DEFAULT_VENDOR.name,
    email: vendor?.email?.trim() || DEFAULT_VENDOR.email,
    phone: vendor?.phone?.trim() || DEFAULT_VENDOR.phone,
    address: vendor?.address?.trim() || DEFAULT_VENDOR.address,
    tax_id: !rawTin || MOCKED_TIN_RE.test(rawTin) ? "" : rawTin,
    bank_name:
      !vendor?.bank_name?.trim() || vendor.bank_name.trim() === "Bank of Kigali"
        ? DEFAULT_VENDOR.bank_name
        : vendor.bank_name.trim(),
    account_name: vendor?.account_name?.trim() || DEFAULT_VENDOR.account_name,
    account_number:
      !rawAccount || MOCKED_ACCOUNT_RE.test(rawAccount)
        ? DEFAULT_VENDOR.account_number
        : rawAccount,
    swift_code: vendor?.swift_code?.trim() || DEFAULT_VENDOR.swift_code,
    momo_code:
      !rawMomo || MOCKED_MOMO_RE.test(rawMomo)
        ? DEFAULT_VENDOR.momo_code
        : rawMomo,
  };
}

export function normalizePaymentInstructions(instructions?: string | null): string {
  const trimmed = instructions?.trim() || "";
  if (!trimmed || MOCKED_ACCOUNT_RE.test(trimmed) || MOCKED_MOMO_RE.test(trimmed)) {
    return DEFAULT_PAYMENT_INSTRUCTIONS;
  }
  return trimmed;
}

export interface ServicePreset {
  id: string;
  name: string;
  category: "Accommodation" | "Dining" | "Conference" | "Wellness" | "Transport" | "Other";
  unit_price: number;
  tax_rate_percent: number;
}

// Standard RWF hotel tariff presets (VAT 18% RRA applicable)
export const HOTEL_SERVICE_PRESETS: ServicePreset[] = [
  { id: "SR-01", name: "Standard Room (Nightly)", category: "Accommodation", unit_price: 50000, tax_rate_percent: 18 },
  { id: "SUP-01", name: "Superior Room (Nightly)", category: "Accommodation", unit_price: 80000, tax_rate_percent: 18 },
  { id: "DR-01", name: "Deluxe Room (Nightly)", category: "Accommodation", unit_price: 120000, tax_rate_percent: 18 },
  { id: "ER-01", name: "Executive Suite (Nightly)", category: "Accommodation", unit_price: 200000, tax_rate_percent: 18 },
  { id: "ST-01", name: "Presidential Suite (Nightly)", category: "Accommodation", unit_price: 250000, tax_rate_percent: 18 },
  { id: "EC-01", name: "Economy Room (Nightly)", category: "Accommodation", unit_price: 30000, tax_rate_percent: 18 },
  { id: "CH-01", name: "Conference Hall Rental (Full Day)", category: "Conference", unit_price: 350000, tax_rate_percent: 18 },
  { id: "CH-02", name: "Conference Hall Rental (Half Day)", category: "Conference", unit_price: 200000, tax_rate_percent: 18 },
  { id: "CAT-01", name: "Executive Catering / Buffet (Per Person)", category: "Dining", unit_price: 25000, tax_rate_percent: 18 },
  { id: "CB-01", name: "Coffee Break & Pastries Package", category: "Dining", unit_price: 10000, tax_rate_percent: 18 },
  { id: "GYM-01", name: "Gym & Fitness Day Pass", category: "Wellness", unit_price: 10000, tax_rate_percent: 18 },
  { id: "SPA-01", name: "Sauna & Wellness Session", category: "Wellness", unit_price: 15000, tax_rate_percent: 18 },
  { id: "TR-01", name: "Airport / Regional Shuttle Transfer", category: "Transport", unit_price: 80000, tax_rate_percent: 18 },
  { id: "LND-01", name: "Express Guest Laundry Service", category: "Other", unit_price: 15000, tax_rate_percent: 18 },
];

/**
 * Helper to round to 2 decimal places reliably.
 */
export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Section 4 Formula Implementations:
 * 1. line_gross_total = quantity * unit_price
 * 2. line_after_discount = line_gross_total - discount_amount
 * 3. line_tax_amount = line_after_discount * (tax_rate_percent / 100)
 * 4. line_net_total = line_after_discount + line_tax_amount
 */
export function calculateLineItem(
  item: Omit<InvoiceLineItem, "tax_amount" | "line_gross_total" | "line_after_discount" | "line_total">
): InvoiceLineItem {
  const quantity = Math.max(0, Number(item.quantity) || 0);
  const unit_price = Math.max(0, Number(item.unit_price) || 0);
  const discount_amount = Math.max(0, Number(item.discount_amount) || 0);
  const tax_rate_percent = Math.max(0, Number(item.tax_rate_percent) || 0);

  const line_gross_total = round2(quantity * unit_price);
  const line_after_discount = round2(Math.max(0, line_gross_total - discount_amount));
  const tax_amount = round2(line_after_discount * (tax_rate_percent / 100));
  const line_total = round2(line_after_discount + tax_amount);

  return {
    ...item,
    quantity,
    unit_price,
    discount_amount,
    tax_rate_percent,
    tax_amount,
    line_gross_total,
    line_after_discount,
    line_total,
  };
}

/**
 * Section 4 Document Calculations:
 * 1. subtotal = SUM(line_gross_total for all items)
 * 2. total_discount = SUM(discount_amount for all items) + global_discount
 * 3. taxable_amount = subtotal - total_discount
 * 4. total_tax = SUM(line_tax_amount for all items)
 * 5. grand_total = taxable_amount + total_tax + shipping_fee
 * 6. balance_due = grand_total - total_paid_to_date
 */
export function calculateInvoiceSummary(
  items: InvoiceLineItem[],
  global_discount = 0,
  shipping_fee = 0,
  amount_paid = 0
): InvoiceSummary {
  const recalculatedItems = items.map((it) => calculateLineItem(it));

  const subtotal = round2(
    recalculatedItems.reduce((acc, it) => acc + it.line_gross_total, 0)
  );

  const itemDiscounts = recalculatedItems.reduce(
    (acc, it) => acc + it.discount_amount,
    0
  );
  const total_discount = round2(itemDiscounts + Math.max(0, global_discount));

  const taxable_amount = round2(Math.max(0, subtotal - total_discount));

  const total_tax = round2(
    recalculatedItems.reduce((acc, it) => acc + it.tax_amount, 0)
  );

  const grand_total = round2(
    taxable_amount + total_tax + Math.max(0, shipping_fee)
  );

  const safeAmountPaid = round2(Math.max(0, amount_paid));
  const balance_due = round2(Math.max(0, grand_total - safeAmountPaid));

  return {
    subtotal,
    total_discount,
    taxable_amount,
    total_tax,
    shipping_fee: round2(shipping_fee),
    grand_total,
    amount_paid: safeAmountPaid,
    balance_due,
  };
}

/**
 * Format currency display
 */
export function formatCurrency(amount: number, currency: CurrencyCode = "RWF"): string {
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  switch (currency) {
    case "USD":
      return `$${formatted}`;
    case "RWF":
      return `${formatted} RWF`;
    case "EUR":
      return `€${formatted}`;
    case "UGX":
      return `${formatted} UGX`;
    case "GBP":
      return `£${formatted}`;
    default:
      return `${currency} ${formatted}`;
  }
}

/**
 * Generate unique sequential Invoice Number: INV-YYYY-XXXX
 */
export function generateInvoiceNumber(existingInvoices: Invoice[]): string {
  const currentYear = new Date().getFullYear();
  const yearPattern = new RegExp(`^INV-${currentYear}-(\\d+)$`);
  let maxSeq = 0;

  for (const inv of existingInvoices) {
    const match = inv.invoice_number.match(yearPattern);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(4, "0");
  return `INV-${currentYear}-${nextSeq}`;
}

/**
 * Generate unique sequential Receipt Number: REC-YYYY-XXXX
 */
export function generateReceiptNumber(existingReceipts: Receipt[]): string {
  const currentYear = new Date().getFullYear();
  const yearPattern = new RegExp(`^REC-${currentYear}-(\\d+)$`);
  let maxSeq = 0;

  for (const rec of existingReceipts) {
    const match = rec.receipt_number.match(yearPattern);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(4, "0");
  return `REC-${currentYear}-${nextSeq}`;
}

/**
 * Generate realistic Transaction Reference based on payment method
 */
export function generateTxnReference(method: PaymentMethod): string {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  switch (method) {
    case "MOBILE_MONEY":
      return `MOMO-${randomDigits}`;
    case "BANK_TRANSFER":
      return `BK-TXN-${randomDigits}`;
    case "CREDIT_CARD":
      return `CC-AUTH-${randomDigits}`;
    case "CASH":
      return `CSH-REC-${randomDigits}`;
    case "CHEQUE":
      return `CHQ-${randomDigits}`;
    case "ADVANCE_CREDIT":
      return `ADV-CRD-${randomDigits}`;
    default:
      return `TXN-${randomDigits}`;
  }
}

export interface SaunaRevenueInput {
  status?: string;
  paymentStatus?: string;
  amount?: number;
  price?: number;
  guests?: number;
  paidAmount?: number;
}

/**
 * Returns true if a Sauna session is active/fulfilled for revenue tracking.
 */
export function isActiveSaunaSession(status?: string): boolean {
  return status === "Confirmed" || status === "Completed";
}

/**
 * Computes earned revenue for a Sauna session (Confirmed or Completed).
 */
export function getSaunaEarnedAmount(session: SaunaRevenueInput): number {
  if (!isActiveSaunaSession(session.status)) return 0;
  const amount = Number(session.amount || 0);
  if (amount > 0) return Math.max(0, amount);
  const price = Number(session.price || 0);
  const guests = Math.max(1, Number(session.guests || 1));
  return Math.max(0, price * guests);
}

/**
 * Computes cash actually collected for a Sauna session based on paymentStatus.
 * Never fabricates a guessed amount when "Partially Paid" lacks an explicit paidAmount.
 */
export function getSaunaCollectedAmount(session: SaunaRevenueInput): number {
  if (!isActiveSaunaSession(session.status)) return 0;
  const total = getSaunaEarnedAmount(session);
  if (session.paymentStatus === "Full Paid") return total;
  if (session.paymentStatus === "Partially Paid") {
    if (session.paidAmount !== undefined && Number(session.paidAmount) > 0) {
      const paid = Math.max(0, Number(session.paidAmount) || 0);
      return total > 0 ? Math.min(total, paid) : paid;
    }
    return 0;
  }
  return 0;
}

/**
 * Computes remaining unpaid balance on an active Sauna session.
 */
export function getSaunaUnpaidBalance(session: SaunaRevenueInput): number {
  if (!isActiveSaunaSession(session.status)) return 0;
  const total = getSaunaEarnedAmount(session);
  return Math.max(0, total - getSaunaCollectedAmount(session));
}

/**
 * Returns true when a Partially Paid sauna or event record has no explicit paidAmount recorded.
 */
export function hasUnverifiedPartialPayment(record: {
  status?: string;
  paymentStatus?: string;
  paidAmount?: number;
  amount?: number;
}): boolean {
  if (record.status === "Cancelled" || record.status === "Declined") return false;
  if (record.paymentStatus !== "Partially Paid") return false;
  return !(record.paidAmount !== undefined && Number(record.paidAmount) > 0);
}

export interface BookingRevenueInput {
  status?: string;
  paymentStatus?: string;
  amount?: number;
  advancePaid?: number;
}

/**
 * Computes actual cash collected for a room booking.
 * - Excludes Cancelled or "Not Yet Paid" bookings (0).
 * - Handles legacy "Full Paid" bookings where advancePaid was left as 0.
 * - Caps collected amount cleanly at booking.amount when > 0.
 */
export function getBookingCollectedAmount(booking: BookingRevenueInput): number {
  if (booking.status === "Cancelled" || booking.paymentStatus === "Not Yet Paid") {
    return 0;
  }
  const total = Math.max(0, Number(booking.amount || 0));
  const rawAdv = booking.advancePaid;
  const adv = rawAdv !== undefined ? Math.max(0, Number(rawAdv) || 0) : undefined;

  if (booking.paymentStatus === "Full Paid") {
    if (adv !== undefined && adv > 0) {
      return total > 0 ? Math.min(total, adv) : adv;
    }
    return total;
  }

  if (booking.paymentStatus === "Partially Paid") {
    const partial = adv ?? 0;
    return total > 0 ? Math.min(total, partial) : partial;
  }

  return adv ?? 0;
}

/**
 * Computes remaining unpaid balance on a Confirmed room booking.
 */
export function getBookingUnpaidBalance(booking: BookingRevenueInput): number {
  if (booking.status !== "Confirmed" && booking.status !== "Completed") return 0;
  const total = Math.max(0, Number(booking.amount || 0));
  return Math.max(0, total - getBookingCollectedAmount(booking));
}

export interface EventRevenueInput {
  status?: string;
  paymentStatus?: string;
  amount?: number;
  paidAmount?: number;
}

/**
 * Computes actual cash collected for a conference/event booking.
 * Never fabricates a guessed amount when "Partially Paid" lacks an explicit paidAmount.
 */
export function getEventCollectedAmount(event: EventRevenueInput): number {
  if (event.status === "Declined") return 0;
  const total = Math.max(0, Number(event.amount || 0));
  if (event.paymentStatus === "Full Paid") return total;
  if (event.paymentStatus === "Partially Paid") {
    if (event.paidAmount !== undefined && Number(event.paidAmount) > 0) {
      const paid = Math.max(0, Number(event.paidAmount) || 0);
      return total > 0 ? Math.min(total, paid) : paid;
    }
    return 0;
  }
  return 0;
}

/**
 * Computes earned revenue for a Confirmed or Completed conference/event booking.
 */
export function getEventEarnedAmount(event: EventRevenueInput): number {
  if (event.status !== "Confirmed" && event.status !== "Completed") return 0;
  return Math.max(0, Number(event.amount || 0));
}

/**
 * Computes remaining unpaid balance on a Confirmed or Completed conference/event booking.
 */
export function getEventUnpaidBalance(event: EventRevenueInput): number {
  const earned = getEventEarnedAmount(event);
  if (earned <= 0) return 0;
  return Math.max(0, earned - getEventCollectedAmount(event));
}
