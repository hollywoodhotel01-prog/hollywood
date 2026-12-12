"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import {
  CurrencyCode,
  Invoice,
  InvoiceLineItem,
  InvoiceStatus,
  PaymentSubmission,
  Receipt,
  VendorInfo,
} from "@/types/finance";
import {
  calculateInvoiceSummary,
  calculateLineItem,
  DEFAULT_PAYMENT_INSTRUCTIONS,
  DEFAULT_VENDOR,
  generateInvoiceNumber,
  generateReceiptNumber,
  generateTxnReference,
  normalizePaymentInstructions,
  normalizeVendorPaymentInfo,
  round2,
} from "@/lib/financeCalculations";
import { Booking } from "./BookingContext";
import {
  STORES,
  getAllFromStore,
  replaceStoreData,
  putItemToStore,
  deleteItemFromStore,
} from "@/lib/offlineDb";
import { syncEngine } from "@/lib/syncEngine";
import { authFetch } from "@/lib/authFetch";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";

interface CreateInvoiceInput {
  invoice_number?: string;
  issue_date?: string;
  due_date?: string;
  status?: InvoiceStatus;
  currency?: CurrencyCode;
  customer: {
    customer_id: string;
    name: string;
    email: string;
    phone?: string;
    address?: string;
    tax_id?: string;
  };
  vendor?: VendorInfo;
  items: Array<Omit<InvoiceLineItem, "tax_amount" | "line_gross_total" | "line_after_discount" | "line_total">>;
  global_discount?: number;
  shipping_fee?: number;
  payment_terms?: string;
  payment_instructions?: string;
  notes?: string;
  order_id?: string;
}

interface FinanceContextType {
  invoices: Invoice[];
  receipts: Receipt[];
  vendorConfig: VendorInfo;
  setVendorConfig: React.Dispatch<React.SetStateAction<VendorInfo>>;
  createInvoice: (input: CreateInvoiceInput) => Invoice;
  updateInvoice: (id: string, input: Partial<CreateInvoiceInput> & { status?: InvoiceStatus }) => Invoice | null;
  cancelInvoice: (id: string) => boolean;
  deleteInvoice: (id: string) => boolean;
  recordPayment: (payment: PaymentSubmission) => Receipt | null;
  createReceiptDirect: (receiptData: Omit<Receipt, "id" | "created_at">) => Receipt;
  generateInvoiceFromBooking: (booking: Booking, customNotes?: string) => Invoice;
  getInvoiceByNumber: (invoiceNumber: string) => Invoice | undefined;
  getReceiptsForInvoice: (invoiceNumber: string) => Receipt[];
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [vendorConfig, setVendorConfig] = useState<VendorInfo>(DEFAULT_VENDOR);

  // 1. Initial Local Cache Hydration (IndexedDB)
  useEffect(() => {
    async function loadLocalFinance() {
      try {
        const [cachedInvoices, cachedReceipts] = await Promise.all([
          getAllFromStore<Invoice>(STORES.INVOICES),
          getAllFromStore<Receipt>(STORES.RECEIPTS),
        ]);
        if (cachedInvoices.length > 0) {
          setInvoices(
            cachedInvoices.map((inv) => ({
              ...inv,
              vendor: normalizeVendorPaymentInfo(inv.vendor),
              payment_instructions: normalizePaymentInstructions(inv.payment_instructions),
            }))
          );
        }
        if (cachedReceipts.length > 0) {
          setReceipts(
            cachedReceipts.map((rec) => ({
              ...rec,
              vendor: normalizeVendorPaymentInfo(rec.vendor),
            }))
          );
        }
      } catch (err) {
        console.warn("Could not load local finance data from IndexedDB:", err);
      }
    }
    loadLocalFinance();
  }, []);

  // 2. Fetch live data from backend (only when authenticated)
  const loadFinanceData = useCallback(async () => {
    if (!auth.currentUser) {
      return;
    }
    try {
      const safeJson = async (res: Response): Promise<any> => {
        try {
          return await res.json();
        } catch {
          return {};
        }
      };

      const [invRes, recRes] = await Promise.all([
        authFetch("/api/invoices"),
        authFetch("/api/receipts"),
      ]);

      const [invJson, recJson] = await Promise.all([
        safeJson(invRes),
        safeJson(recRes),
      ]);

      if (invJson.success && Array.isArray(invJson.invoices)) {
        const todayStr = new Date().toISOString().split("T")[0];
        const updatedInvoices = invJson.invoices.map((inv: Invoice) => {
          const normalized: Invoice = {
            ...inv,
            vendor: normalizeVendorPaymentInfo(inv.vendor),
            payment_instructions: normalizePaymentInstructions(inv.payment_instructions),
          };
          if (
            (normalized.status === "UNPAID" || normalized.status === "PARTIALLY_PAID" || normalized.status === "ISSUED") &&
            normalized.due_date < todayStr &&
            normalized.summary.balance_due > 0
          ) {
            return { ...normalized, status: "OVERDUE" as InvoiceStatus };
          }
          return normalized;
        });
        setInvoices(updatedInvoices);
        replaceStoreData(STORES.INVOICES, updatedInvoices).catch(console.error);
      }

      if (recJson.success && Array.isArray(recJson.receipts)) {
        const normalizedReceipts = recJson.receipts.map((rec: Receipt) => ({
          ...rec,
          vendor: normalizeVendorPaymentInfo(rec.vendor),
        }));
        setReceipts(normalizedReceipts);
        replaceStoreData(STORES.RECEIPTS, normalizedReceipts).catch(console.error);
      }
    } catch (e) {
      console.warn("Could not load live finance data (offline fallback active):", e);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadFinanceData();
    });
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        void loadFinanceData();
      }
    });
    return unsubAuth;
  }, [loadFinanceData]);

  // Hook syncEngine onSyncComplete to reload server data when Wi-Fi returns
  useEffect(() => {
    const unsub = syncEngine.onSyncComplete(async () => {
      await loadFinanceData();
    });
    return unsub;
  }, [loadFinanceData]);

  const createInvoice = (input: CreateInvoiceInput): Invoice => {
    const calculatedItems = input.items.map((it) => calculateLineItem(it));
    const summary = calculateInvoiceSummary(
      calculatedItems,
      input.global_discount || 0,
      input.shipping_fee || 0,
      0
    );

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const defaultDueDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    const invoiceNumber = input.invoice_number || generateInvoiceNumber(invoices);
    const initialStatus: InvoiceStatus = input.status || "ISSUED";

    const newInvoice: Invoice = {
      id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      invoice_number: invoiceNumber,
      issue_date: input.issue_date || todayStr,
      due_date: input.due_date || defaultDueDate,
      status: initialStatus,
      currency: input.currency || "RWF",
      vendor: input.vendor || vendorConfig,
      customer: input.customer,
      items: calculatedItems,
      summary,
      global_discount: input.global_discount || 0,
      shipping_fee: input.shipping_fee || 0,
      payment_terms: input.payment_terms || "Due in 14 Days",
      payment_instructions:
        input.payment_instructions ||
        DEFAULT_PAYMENT_INSTRUCTIONS,
      notes: input.notes || "Thank you for choosing Hollywood Hotel.",
      order_id: input.order_id,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };

    setInvoices((prev) => [newInvoice, ...prev]);
    putItemToStore(STORES.INVOICES, newInvoice).catch(console.error);

    syncEngine.queueMutation(
      "/api/invoices",
      "POST",
      newInvoice,
      `Create invoice ${newInvoice.invoice_number} for ${newInvoice.customer.name}`
    ).catch(console.error);

    return newInvoice;
  };

  const updateInvoice = (
    id: string,
    input: Partial<CreateInvoiceInput> & { status?: InvoiceStatus }
  ): Invoice | null => {
    const existing = invoices.find((inv) => inv.id === id);
    if (!existing) return null;

    const calculatedItems = input.items
      ? input.items.map((it) => calculateLineItem(it))
      : existing.items;

    const globalDiscount =
      input.global_discount !== undefined ? input.global_discount : existing.global_discount;
    const shippingFee =
      input.shipping_fee !== undefined ? input.shipping_fee : existing.summary.shipping_fee;

    const summary = calculateInvoiceSummary(
      calculatedItems,
      globalDiscount,
      shippingFee,
      existing.summary.amount_paid
    );

    let newStatus = input.status || existing.status;
    if (summary.balance_due <= 0 && existing.summary.amount_paid > 0) {
      newStatus = "PAID";
    } else if (existing.summary.amount_paid > 0 && summary.balance_due > 0) {
      newStatus = "PARTIALLY_PAID";
    }

    const updated: Invoice = {
      ...existing,
      invoice_number: input.invoice_number || existing.invoice_number,
      issue_date: input.issue_date || existing.issue_date,
      due_date: input.due_date || existing.due_date,
      status: newStatus,
      currency: input.currency || existing.currency,
      vendor: input.vendor || existing.vendor,
      customer: input.customer || existing.customer,
      items: calculatedItems,
      summary,
      global_discount: globalDiscount,
      shipping_fee: shippingFee,
      payment_terms: input.payment_terms || existing.payment_terms,
      payment_instructions: input.payment_instructions || existing.payment_instructions,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      order_id: input.order_id || existing.order_id,
      updated_at: new Date().toISOString(),
    };

    setInvoices((prev) => prev.map((inv) => (inv.id === id ? updated : inv)));
    putItemToStore(STORES.INVOICES, updated).catch(console.error);
    syncEngine.queueMutation(
      "/api/invoices",
      "PUT",
      updated,
      `Update invoice ${updated.invoice_number}`
    ).catch(console.error);

    return updated;
  };

  const cancelInvoice = (id: string): boolean => {
    const existing = invoices.find((inv) => inv.id === id);
    if (!existing) return false;

    const targetInv: Invoice = { ...existing, status: "CANCELLED", updated_at: new Date().toISOString() };
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? targetInv : inv)));
    putItemToStore(STORES.INVOICES, targetInv).catch(console.error);
    syncEngine.queueMutation(
      "/api/invoices",
      "PUT",
      { id, status: "CANCELLED" },
      `Cancel invoice ${targetInv.invoice_number}`
    ).catch(console.error);

    return true;
  };

  const deleteInvoice = (id: string): boolean => {
    const exists = invoices.some((inv) => inv.id === id);
    if (!exists) return false;

    setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    deleteItemFromStore(STORES.INVOICES, id).catch(console.error);
    syncEngine.queueMutation(
      `/api/invoices?id=${id}`,
      "DELETE",
      null,
      `Delete invoice ${id}`
    ).catch(console.error);

    return true;
  };

  const recordPayment = (payment: PaymentSubmission): Receipt | null => {
    if (!payment.amount_received || payment.amount_received <= 0) {
      throw new Error("Payment amount must be greater than 0.");
    }

    const targetInvoice = invoices.find(
      (inv) => inv.invoice_number === payment.invoice_number
    );

    if (!targetInvoice) {
      throw new Error(`Invoice ${payment.invoice_number} not found.`);
    }

    const balanceDue = round2(Math.max(0, targetInvoice.summary.balance_due));
    if (balanceDue <= 0) {
      throw new Error(`Invoice ${payment.invoice_number} is already fully paid.`);
    }

    const amountReceived = round2(payment.amount_received);
    if (amountReceived > balanceDue) {
      throw new Error(
        `Payment amount cannot exceed remaining balance due (${balanceDue.toLocaleString()} ${targetInvoice.currency || "RWF"}).`
      );
    }

    const newTotalPaid = round2(targetInvoice.summary.amount_paid + amountReceived);
    const newBalanceDue = round2(Math.max(0, targetInvoice.summary.grand_total - newTotalPaid));
    const newStatus: InvoiceStatus = newBalanceDue <= 0 ? "PAID" : "PARTIALLY_PAID";

    // Update target invoice in state
    const updatedInvoice: Invoice = {
      ...targetInvoice,
      status: newStatus,
      summary: {
        ...targetInvoice.summary,
        amount_paid: newTotalPaid,
        balance_due: newBalanceDue,
      },
      updated_at: new Date().toISOString(),
    };

    setInvoices((prev) =>
      prev.map((inv) => (inv.invoice_number === payment.invoice_number ? updatedInvoice : inv))
    );
    putItemToStore(STORES.INVOICES, updatedInvoice).catch(console.error);

    // Format current date-time for payment
    const now = new Date();
    const formattedDate =
      payment.payment_date || now.toISOString().replace("T", " ").substring(0, 19);

    const receiptNumber = generateReceiptNumber(receipts);
    const txnRef = payment.transaction_reference || generateTxnReference(payment.payment_method);

    const newReceipt: Receipt = {
      id: `rec-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      receipt_number: receiptNumber,
      invoice_reference_id: targetInvoice.invoice_number,
      order_id: targetInvoice.order_id,
      payment_date: formattedDate,
      currency: targetInvoice.currency || "RWF",
      payment_method: payment.payment_method,
      transaction_reference: txnRef,
      amount_received: amountReceived,
      vendor: targetInvoice.vendor,
      customer: targetInvoice.customer,
      total_invoice_amount: targetInvoice.summary.grand_total,
      total_paid_to_date: newTotalPaid,
      remaining_balance: newBalanceDue,
      payment_status: newBalanceDue <= 0 ? "FULLY_PAID" : "PARTIALLY_PAID",
      notes: payment.notes || `Payment recorded for ${targetInvoice.invoice_number}`,
      created_at: now.toISOString(),
    };

    setReceipts((prev) => [newReceipt, ...prev]);
    putItemToStore(STORES.RECEIPTS, newReceipt).catch(console.error);

    // Queue mutations for sync
    syncEngine.queueMutation(
      "/api/receipts",
      "POST",
      newReceipt,
      `Issue receipt ${newReceipt.receipt_number} for invoice ${targetInvoice.invoice_number}`
    ).catch(console.error);

    syncEngine.queueMutation(
      "/api/invoices",
      "PUT",
      {
        invoice_number: targetInvoice.invoice_number,
        status: newStatus,
        summary: {
          ...targetInvoice.summary,
          amount_paid: newTotalPaid,
          balance_due: newBalanceDue,
        },
      },
      `Update invoice ${targetInvoice.invoice_number} payment status`
    ).catch(console.error);

    return newReceipt;
  };

  const createReceiptDirect = (
    receiptData: Omit<Receipt, "id" | "created_at">
  ): Receipt => {
    const now = new Date();
    const newReceipt: Receipt = {
      ...receiptData,
      id: `rec-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      created_at: now.toISOString(),
    };
    setReceipts((prev) => [newReceipt, ...prev]);
    putItemToStore(STORES.RECEIPTS, newReceipt).catch(console.error);

    syncEngine.queueMutation(
      "/api/receipts",
      "POST",
      newReceipt,
      `Direct receipt ${newReceipt.receipt_number}`
    ).catch(console.error);

    return newReceipt;
  };

  const generateInvoiceFromBooking = (booking: Booking, customNotes?: string): Invoice => {
    const d1 = new Date(booking.checkIn);
    const d2 = new Date(booking.checkOut);
    const nights = Math.max(1, Math.round((d2.getTime() - d1.getTime()) / (1000 * 3600 * 24)));

    const roomsCount = booking.numberOfRooms || 1;
    const discount = booking.discount || 0;
    const unitPrice =
      booking.price && booking.price > 0
        ? booking.price
        : Math.round((booking.amount + discount) / (nights * roomsCount));

    const itemInput = {
      item_id: `ROOM-${booking.roomType.substring(0, 2).toUpperCase()}`,
      description: `${roomsCount}x ${booking.roomType} Accommodation (${nights} Night${
        nights > 1 ? "s" : ""
      }: ${booking.checkIn} to ${booking.checkOut})`,
      quantity: nights * roomsCount,
      unit_price: unitPrice,
      discount_amount: discount,
      tax_rate_percent: 18,
    };

    return createInvoice({
      order_id: booking.id,
      status: "ISSUED",
      currency: "RWF",
      customer: {
        customer_id: `CUST-${booking.id.replace(/^(MH|HH)-\d{4}-/, "")}`,
        name: booking.guestName,
        email: "",
        phone: booking.phone || "",
        address: "Hollywood Hotel Guest",
      },
      items: [itemInput],
      notes: customNotes || `Generated for reservation ${booking.id} (${booking.roomType})`,
      payment_terms: "Due on Arrival / Check-in",
    });
  };

  const getInvoiceByNumber = (invoiceNumber: string) => {
    return invoices.find((inv) => inv.invoice_number === invoiceNumber);
  };

  const getReceiptsForInvoice = (invoiceNumber: string) => {
    return receipts.filter((rec) => rec.invoice_reference_id === invoiceNumber);
  };

  return (
    <FinanceContext.Provider
      value={{
        invoices,
        receipts,
        vendorConfig,
        setVendorConfig,
        createInvoice,
        updateInvoice,
        cancelInvoice,
        deleteInvoice,
        recordPayment,
        createReceiptDirect,
        generateInvoiceFromBooking,
        getInvoiceByNumber,
        getReceiptsForInvoice,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (context === undefined) {
    throw new Error("useFinance must be used within a FinanceProvider");
  }
  return context;
}
