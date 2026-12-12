"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useFinance } from "@/context/FinanceContext";
import { useHotel } from "@/context/HotelContext";
import { Invoice, PaymentMethod, Receipt } from "@/types/finance";
import { formatCurrency, generateTxnReference } from "@/lib/financeCalculations";
import { extractIsoDate, getTodayIso } from "@/lib/dateFilters";
import {
  X,
  CreditCard,
  CheckCircle,
  Smartphone,
  Building,
  DollarSign,
  FileCheck,
  AlertCircle,
  Wallet,
} from "lucide-react";

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetInvoice?: Invoice | null;
  onReceiptGenerated?: (receipt: Receipt) => void;
}

export default function ReceiptModal({
  isOpen,
  onClose,
  targetInvoice,
  onReceiptGenerated,
}: ReceiptModalProps) {
  const { invoices, recordPayment } = useFinance();
  const { customerAdvances, recordAdvanceConsumption } = useHotel();

  const [selectedInvoiceNumber, setSelectedInvoiceNumber] = useState<string>("");
  const [amountReceived, setAmountReceived] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("MOBILE_MONEY");
  const [selectedAdvanceId, setSelectedAdvanceId] = useState<string>("");
  const [transactionRef, setTransactionRef] = useState<string>("");
  const [paymentDate, setPaymentDate] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active invoice details
  const activeInvoice =
    targetInvoice ||
    invoices.find((inv) => inv.invoice_number === selectedInvoiceNumber);

  // All active customer advances with remaining credit > 0 (matching customer sorted first)
  const activeAdvances = useMemo(() => {
    const customerLower = (activeInvoice?.customer?.name || "").trim().toLowerCase();
    return (customerAdvances || [])
      .map((a) => {
        const remaining =
          a.balanceRemaining !== undefined
            ? Math.max(0, a.balanceRemaining)
            : Math.max(0, (a.totalAmount || 0) - (a.consumedAmount || 0) - (a.refundedAmount || 0));
        return { ...a, remaining };
      })
      .filter((a) => a.status === "Active" && a.remaining > 0)
      .sort((a, b) => {
        const aMatch =
          customerLower && a.guestName.trim().toLowerCase().includes(customerLower) ? 1 : 0;
        const bMatch =
          customerLower && b.guestName.trim().toLowerCase().includes(customerLower) ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
        return b.remaining - a.remaining;
      });
  }, [customerAdvances, activeInvoice]);

  const matchingCustomerAdvance = useMemo(() => {
    const customerLower = (activeInvoice?.customer?.name || "").trim().toLowerCase();
    if (!customerLower) return null;
    return (
      activeAdvances.find(
        (a) =>
          a.guestName.trim().toLowerCase().includes(customerLower) ||
          customerLower.includes(a.guestName.trim().toLowerCase())
      ) || null
    );
  }, [activeAdvances, activeInvoice]);

  const selectedAdvance = useMemo(
    () => activeAdvances.find((a) => a.id === selectedAdvanceId) || null,
    [activeAdvances, selectedAdvanceId]
  );

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => {
      if (targetInvoice) {
        setSelectedInvoiceNumber(targetInvoice.invoice_number);
        setAmountReceived(String(targetInvoice.summary.balance_due));
      } else if (invoices.length > 0) {
        const firstUnpaid = invoices.find(
          (i) => i.status !== "PAID" && i.status !== "CANCELLED"
        );
        if (firstUnpaid) {
          setSelectedInvoiceNumber(firstUnpaid.invoice_number);
          setAmountReceived(String(firstUnpaid.summary.balance_due));
        } else {
          setSelectedInvoiceNumber(invoices[0].invoice_number);
          setAmountReceived(String(invoices[0].summary.balance_due));
        }
      }

      const now = new Date();
      const formattedDate = now.toISOString().replace("T", " ").substring(0, 19);
      setPaymentDate(formattedDate);
      setPaymentMethod("MOBILE_MONEY");
      setSelectedAdvanceId("");
      setTransactionRef(generateTxnReference("MOBILE_MONEY"));
      setNotes("");
      setErrorMsg("");
      setIsSubmitting(false);
    });
  }, [targetInvoice, isOpen, invoices]);

  // Update transaction reference suggestion when payment method changes
  const handleMethodChange = (newMethod: PaymentMethod) => {
    setPaymentMethod(newMethod);
    setErrorMsg("");
    if (newMethod === "ADVANCE_CREDIT") {
      const preferred = matchingCustomerAdvance || activeAdvances[0] || null;
      if (preferred) {
        setSelectedAdvanceId(preferred.id);
        setTransactionRef(`ADV-SETTLE-${preferred.id}`);
        if (activeInvoice && activeInvoice.summary.balance_due > 0) {
          setAmountReceived(String(Math.min(activeInvoice.summary.balance_due, preferred.remaining)));
        }
      } else {
        setSelectedAdvanceId("");
        setTransactionRef(generateTxnReference("ADVANCE_CREDIT"));
      }
    } else {
      setTransactionRef(generateTxnReference(newMethod));
      if (activeInvoice && activeInvoice.summary.balance_due > 0) {
        setAmountReceived(String(activeInvoice.summary.balance_due));
      }
    }
  };

  const handleAdvanceSelect = (advId: string) => {
    setSelectedAdvanceId(advId);
    const chosen = activeAdvances.find((a) => a.id === advId);
    if (chosen) {
      setTransactionRef(`ADV-SETTLE-${chosen.id}`);
      if (activeInvoice && activeInvoice.summary.balance_due > 0) {
        setAmountReceived(String(Math.min(activeInvoice.summary.balance_due, chosen.remaining)));
      }
    }
  };

  const handleInvoiceChange = (invNum: string) => {
    setSelectedInvoiceNumber(invNum);
    const found = invoices.find((i) => i.invoice_number === invNum);
    if (found) {
      if (paymentMethod === "ADVANCE_CREDIT" && selectedAdvance) {
        setAmountReceived(String(Math.min(found.summary.balance_due, selectedAdvance.remaining)));
      } else {
        setAmountReceived(String(found.summary.balance_due));
      }
    }
  };

  if (!isOpen) return null;

  const maxAllowedAmount =
    paymentMethod === "ADVANCE_CREDIT" && selectedAdvance && activeInvoice
      ? Math.min(
          activeInvoice.summary.balance_due > 0 ? activeInvoice.summary.balance_due : selectedAdvance.remaining,
          selectedAdvance.remaining
        )
      : activeInvoice && activeInvoice.summary.balance_due > 0
      ? activeInvoice.summary.balance_due
      : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const numAmount = parseFloat(amountReceived);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg("Amount received must be greater than 0.00.");
      return;
    }

    if (!selectedInvoiceNumber || !activeInvoice) {
      setErrorMsg("Please select a valid invoice.");
      return;
    }

    if (paymentMethod === "ADVANCE_CREDIT") {
      if (!selectedAdvance) {
        setErrorMsg("Please select an active Customer Advance folio to pay from.");
        return;
      }
      if (numAmount > selectedAdvance.remaining) {
        setErrorMsg(
          `Amount exceeds available advance credit (RWF ${selectedAdvance.remaining.toLocaleString()}).`
        );
        return;
      }
      if (activeInvoice.summary.balance_due > 0 && numAmount > activeInvoice.summary.balance_due) {
        setErrorMsg(
          `Amount cannot exceed invoice balance due (${formatCurrency(activeInvoice.summary.balance_due, activeInvoice.currency)}).`
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const settleIso = extractIsoDate(paymentDate) || getTodayIso();
      const finalTxnRef =
        paymentMethod === "ADVANCE_CREDIT" && selectedAdvance
          ? transactionRef || `ADV-SETTLE-${selectedAdvance.id}`
          : transactionRef || generateTxnReference(paymentMethod);

      if (paymentMethod === "ADVANCE_CREDIT" && selectedAdvance) {
        await recordAdvanceConsumption(selectedAdvance.id, numAmount, {
          mode: "bill_settlement",
          department: "Bill Settlement",
          date: settleIso,
          reason: notes.trim() || `Paid Invoice ${selectedInvoiceNumber}`,
          targetType: "invoice",
          targetId: selectedInvoiceNumber,
          targetLabel: `Invoice ${selectedInvoiceNumber} (${activeInvoice.customer.name})`,
        });
      }

      const newReceipt = recordPayment({
        invoice_number: selectedInvoiceNumber,
        amount_received: numAmount,
        payment_method: paymentMethod,
        transaction_reference: finalTxnRef,
        payment_date: paymentDate,
        notes:
          notes.trim() ||
          (paymentMethod === "ADVANCE_CREDIT" && selectedAdvance
            ? `Settled via Customer Advance Folio ${selectedAdvance.id} (${selectedAdvance.guestName})`
            : `Payment recorded for ${selectedInvoiceNumber}`),
      });

      if (newReceipt && onReceiptGenerated) {
        onReceiptGenerated(newReceipt);
      }
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to process payment.";
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 overflow-y-auto">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-8 py-4 sm:py-5 border-b border-gray-100 bg-gray-50/80 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-green-600 text-white rounded-xl shadow-md">
                <FileCheck size={20} />
              </div>
              <div>
                <h2 className="text-xl font-heading font-black text-black">
                  Record Payment &amp; Issue Receipt
                </h2>
                <p className="text-xs text-gray-500 font-medium">
                  Generates an official immutable receipt and updates the invoice balance.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-black hover:bg-gray-100 rounded-xl transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-5 overflow-y-auto">
            {errorMsg && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-sm font-medium">
                <AlertCircle size={18} className="shrink-0" />
                {errorMsg}
              </div>
            )}

            {/* Target Invoice Selector */}
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">
                Select Invoice To Pay *
              </label>
              <select
                value={selectedInvoiceNumber}
                onChange={(e) => handleInvoiceChange(e.target.value)}
                className="w-full bg-white border-2 border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-black focus:outline-none focus:border-gold"
                required
              >
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.invoice_number}>
                    {inv.invoice_number} - {inv.customer.name} (Due: {formatCurrency(inv.summary.balance_due, inv.currency)} / Total: {formatCurrency(inv.summary.grand_total, inv.currency)}) [{inv.status}]
                  </option>
                ))}
              </select>
            </div>

            {/* Invoice Balance Insight Card */}
            {activeInvoice && (
              <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-[11px] font-bold text-gray-400 uppercase">Grand Total</p>
                  <p className="text-base font-black text-black mt-0.5">
                    {formatCurrency(activeInvoice.summary.grand_total, activeInvoice.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-gray-400 uppercase">Paid to Date</p>
                  <p className="text-base font-bold text-green-700 mt-0.5">
                    {formatCurrency(activeInvoice.summary.amount_paid, activeInvoice.currency)}
                  </p>
                </div>
                <div className="bg-red-50 p-2 rounded-xl border border-red-100">
                  <p className="text-[11px] font-bold text-red-600 uppercase">Balance Due</p>
                  <p className="text-lg font-black text-red-700 mt-0.5">
                    {formatCurrency(activeInvoice.summary.balance_due, activeInvoice.currency)}
                  </p>
                </div>
              </div>
            )}

            {/* Smart Callout when Matching Customer Advance Exists */}
            {matchingCustomerAdvance && paymentMethod !== "ADVANCE_CREDIT" && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-950 font-bold">
                  <Wallet size={16} className="text-amber-600 shrink-0" />
                  <span>
                    Active Advance Credit found for <strong>{matchingCustomerAdvance.guestName}</strong>: RWF{" "}
                    {matchingCustomerAdvance.remaining.toLocaleString()} available
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleMethodChange("ADVANCE_CREDIT")}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-[11px] shrink-0 cursor-pointer"
                >
                  Use Advance Credit
                </button>
              </div>
            )}

            {/* Payment Method Selector */}
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">
                Payment Method *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { id: "MOBILE_MONEY", label: "Mobile Money", icon: Smartphone },
                  { id: "BANK_TRANSFER", label: "Bank Transfer", icon: Building },
                  { id: "CREDIT_CARD", label: "Credit Card", icon: CreditCard },
                  { id: "CASH", label: "Cash", icon: DollarSign },
                  { id: "ADVANCE_CREDIT", label: "Pay w/ Advance", icon: Wallet },
                ].map((m) => {
                  const isAdv = m.id === "ADVANCE_CREDIT";
                  const disabled = isAdv && activeAdvances.length === 0;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleMethodChange(m.id as PaymentMethod)}
                      className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border-2 text-xs font-bold transition-all relative ${
                        disabled
                          ? "border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed"
                          : paymentMethod === m.id
                          ? isAdv
                            ? "border-amber-500 bg-amber-500 text-white shadow-md cursor-pointer"
                            : "border-black bg-black text-gold shadow-md cursor-pointer"
                          : "border-gray-200 bg-white text-gray-600 hover:border-gold hover:text-black cursor-pointer"
                      }`}
                    >
                      <m.icon size={19} />
                      <span className="text-center leading-tight">{m.label}</span>
                      {isAdv && activeAdvances.length > 0 && (
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${
                            paymentMethod === m.id
                              ? "bg-black/20 text-white"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {activeAdvances.length} active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Customer Advance Folio Picker (Only when Pay with Advance is active) */}
            {paymentMethod === "ADVANCE_CREDIT" && (
              <div className="p-4 bg-amber-50/70 border-2 border-amber-200 rounded-2xl space-y-3">
                <div>
                  <label className="text-xs font-black text-amber-900 uppercase tracking-wider mb-1.5 block">
                    Select Customer Advance Folio *
                  </label>
                  <select
                    required
                    value={selectedAdvanceId}
                    onChange={(e) => handleAdvanceSelect(e.target.value)}
                    className="w-full bg-white border-2 border-amber-300 rounded-xl px-3.5 py-2.5 text-sm font-bold text-black focus:outline-none focus:border-black"
                  >
                    <option value="">— Choose an active customer advance —</option>
                    {activeAdvances.map((adv) => (
                      <option key={adv.id} value={adv.id}>
                        {adv.guestName} ({adv.id}) — Available: RWF {adv.remaining.toLocaleString()} (Deposited {adv.depositDate})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedAdvance && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 bg-white/80 rounded-xl px-3.5 py-2 border border-amber-200">
                    <span>
                      Available Credit: <strong className="font-black text-amber-700">RWF {selectedAdvance.remaining.toLocaleString()}</strong>
                    </span>
                    <span className="text-[11px] text-amber-800">
                      Deducts advance &amp; clears AR with <strong>zero duplicate cash</strong>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Amount Received & Quick Shortcut */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  {paymentMethod === "ADVANCE_CREDIT"
                    ? `Advance Credit to Apply (${activeInvoice?.currency || "RWF"}) *`
                    : `Amount Received (${activeInvoice?.currency || "RWF"}) *`}
                </label>
                {activeInvoice && activeInvoice.summary.balance_due > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setAmountReceived(
                        String(
                          paymentMethod === "ADVANCE_CREDIT" && selectedAdvance
                            ? Math.min(activeInvoice.summary.balance_due, selectedAdvance.remaining)
                            : activeInvoice.summary.balance_due
                        )
                      )
                    }
                    className="text-xs font-bold text-gold-dark hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {paymentMethod === "ADVANCE_CREDIT" && selectedAdvance
                      ? `Apply Max (${formatCurrency(
                          Math.min(activeInvoice.summary.balance_due, selectedAdvance.remaining),
                          activeInvoice.currency
                        )})`
                      : `Pay Full Balance (${formatCurrency(activeInvoice.summary.balance_due, activeInvoice.currency)})`}
                  </button>
                )}
              </div>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={maxAllowedAmount}
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                className="w-full bg-white border-2 border-gray-200 rounded-xl px-4 py-3 text-xl font-black text-black focus:outline-none focus:border-gold"
                placeholder="0.00"
                required
              />
            </div>

            {/* Transaction Reference & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">
                  Transaction / Gateway Reference *
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-mono font-bold text-black focus:outline-none focus:border-gold"
                  placeholder="e.g. MOMO-948123"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">
                  Payment Date &amp; Time
                </label>
                <input
                  type="text"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium text-black focus:outline-none focus:border-gold"
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">
                Receipt Notes / Remarks
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-xl p-3 text-xs text-black"
                placeholder={
                  paymentMethod === "ADVANCE_CREDIT"
                    ? "e.g. Settled from guest advance credit at checkout..."
                    : "Payment confirmation notes or terminal ID..."
                }
              />
            </div>

            {/* Footer Submit */}
            <div className="pt-4 border-t border-gray-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl border border-gray-300 font-bold text-gray-600 text-sm hover:bg-gray-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`px-7 py-3 rounded-xl text-white font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                  paymentMethod === "ADVANCE_CREDIT"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-green-700 hover:bg-green-800"
                }`}
              >
                <CheckCircle size={18} />
                {paymentMethod === "ADVANCE_CREDIT"
                  ? "Apply Advance & Issue Receipt"
                  : "Confirm & Issue Official Receipt"}
              </button>
            </div>
          </form>
      </div>
    </div>
  );
}
