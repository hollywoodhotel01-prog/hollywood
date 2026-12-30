export type InvoiceStatus = 
  | "DRAFT"
  | "ISSUED"
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";

export type ReceiptStatus = 
  | "PAID"
  | "PARTIALLY_PAID"
  | "REFUNDED";

export type PaymentMethod = 
  | "CREDIT_CARD"
  | "BANK_TRANSFER"
  | "MOBILE_MONEY"
  | "CASH"
  | "CHEQUE"
  | "ADVANCE_CREDIT"
  | "OTHER";

export type CurrencyCode = "USD" | "RWF" | "EUR" | "UGX" | "GBP";

export interface VendorInfo {
  name: string;
  email: string;
  phone: string;
  address: string;
  tax_id: string; // e.g. TIN / VAT number
  bank_name?: string;
  account_name?: string;
  account_number?: string;
  swift_code?: string;
  momo_code?: string; // Mobile Money Merchant Code
}

export interface CustomerInfo {
  customer_id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  tax_id?: string;
}

export interface InvoiceLineItem {
  item_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount_amount: number; // Discount per item or absolute line discount
  tax_rate_percent: number; // e.g., 18 for 18% VAT
  tax_amount: number; // calculated: (quantity * unit_price - discount_amount) * (tax_rate_percent / 100)
  line_gross_total: number; // quantity * unit_price
  line_after_discount: number; // line_gross_total - discount_amount
  line_total: number; // line_after_discount + tax_amount
}

export interface InvoiceSummary {
  subtotal: number; // SUM(line_gross_total)
  total_discount: number; // SUM(discount_amount) + global_discount
  taxable_amount: number; // subtotal - total_discount
  total_tax: number; // SUM(tax_amount)
  shipping_fee: number; // extra fees (service charge/delivery)
  grand_total: number; // taxable_amount + total_tax + shipping_fee
  amount_paid: number; // total_paid_to_date
  balance_due: number; // grand_total - amount_paid
}

export interface Invoice {
  id: string; // Internal unique ID
  invoice_number: string; // e.g. INV-2026-0001
  issue_date: string; // YYYY-MM-DD
  due_date: string; // YYYY-MM-DD
  status: InvoiceStatus;
  currency: CurrencyCode;
  vendor: VendorInfo;
  customer: CustomerInfo;
  items: InvoiceLineItem[];
  summary: InvoiceSummary;
  global_discount?: number;
  shipping_fee?: number;
  payment_terms: string; // e.g., "Due on Receipt", "Net 30", "Net 15"
  payment_instructions?: string;
  notes?: string;
  order_id?: string; // Optional linked Booking ID (e.g. MH-2026-001)
  created_at: string;
  updated_at: string;
}

export interface Receipt {
  id: string; // Internal unique ID
  receipt_number: string; // e.g. REC-2026-0001
  invoice_reference_id: string; // Associated invoice number, e.g. INV-2026-0001
  order_id?: string; // Associated order/booking ID
  payment_date: string; // YYYY-MM-DD HH:mm:ss
  currency?: CurrencyCode;
  payment_method: PaymentMethod;
  transaction_reference: string; // e.g. TXN-8941203 or MOMO-250257
  amount_received: number;
  vendor: VendorInfo;
  customer: CustomerInfo;
  total_invoice_amount: number;
  total_paid_to_date: number;
  remaining_balance: number;
  payment_status: "FULLY_PAID" | "PARTIALLY_PAID" | "REFUNDED";
  notes?: string;
  created_at: string;
}

export interface PaymentSubmission {
  invoice_number: string;
  amount_received: number;
  payment_method: PaymentMethod;
  transaction_reference?: string;
  payment_date?: string;
  notes?: string;
}

export type AdvanceConsumptionDepartment =
  | "Rooms"
  | "Dining & Bar"
  | "Sauna & Wellness"
  | "Conference & Events"
  | "Other Services"
  | "Bill Settlement";

export interface AdvanceConsumptionEntry {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  mode: "direct_service" | "bill_settlement";
  department: AdvanceConsumptionDepartment;
  reason: string;
  targetType?: "booking" | "conference" | "sauna" | "invoice";
  targetId?: string;
  targetLabel?: string;
  recordedBy?: string;
  createdAt: string;
}

export interface CustomerAdvance {
  id: string;
  guestName: string;
  phone?: string;
  bookingId?: string;
  depositDate: string;
  totalAmount: number;
  consumedAmount: number;
  balanceRemaining: number;
  paymentMethod: PaymentMethod | string;
  status: "Active" | "Fully Consumed" | "Refunded";
  notes?: string;
  consumptions?: AdvanceConsumptionEntry[];
  refundedAmount?: number;
  refundDate?: string;
  refundReason?: string;
  refundedBy?: string;
  createdAt?: string;
}

export interface DayClosure {
  id: string;
  date: string; // YYYY-MM-DD
  status: "Closed" | "Reopened";
  expectedCash: number;
  actualCash: number;
  expectedMomo: number;
  actualMomo: number;
  expectedBank: number;
  actualBank: number;
  expectedCard: number;
  actualCard: number;
  totalExpected: number;
  totalActual: number;
  variance: number;
  totalExpenses: number;
  netCashInHand: number;
  notes?: string;
  closedBy: string;
  closedAt: string;
  reopenedBy?: string;
  reopenedAt?: string;
}

export interface PosPaymentBreakdownItem {
  name: string;
  percent: string;
  amount: number;
  kind: "cash" | "mobile_money" | "card" | "bank_transfer" | "credit" | "other";
}

export interface PosCreditPayment {
  id: string;
  date: string; // YYYY-MM-DD actual collection date
  amount: number;
  paymentMethod: string;
  reference?: string;
  paidBy?: string;
  note?: string;
  recordedBy?: string;
  createdAt: string;
}

export interface PosCredit {
  id: string; // e.g. POSCR-2026-12-25 (auto batch) or POSCR-SPLIT-... / POSCR-MAN-...
  date: string; // YYYY-MM-DD date credit was taken
  source: "pos_work_period" | "pos_split" | "manual";
  parentId?: string; // if split out of a daily POS IDENI batch
  customerName: string;
  phone?: string;
  roomNumber?: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: "Unpaid" | "Partially Paid" | "Paid";
  payments: PosCreditPayment[];
  notes?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}



