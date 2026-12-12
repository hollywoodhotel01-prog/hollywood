"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRightLeft,
  ArrowUpRight,
  Banknote,
  BedDouble,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  Info,
  Landmark,
  Lock,
  PieChart,
  Plus,
  Printer,
  Receipt as ReceiptIcon,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  TrendingDown,
  TrendingUp,
  Unlock,
  Wallet,
  X,
} from "lucide-react";
import { useHotel } from "@/context/HotelContext";
import { useFinance } from "@/context/FinanceContext";
import { useLanguage } from "@/context/LanguageContext";
import { AdvanceConsumptionDepartment, CustomerAdvance } from "@/types/finance";
import {
  AgingBucket,
  OTHER_REVENUE_SOURCES,
  PAYMENT_METHODS_ORDER,
  ReceivableItem,
  USALI_EXPENSE_CATEGORIES,
  computeFinancialComparison,
  diffDaysIso,
  generatePeriodAccountingCsv,
  normalizePaymentMethod,
} from "@/lib/accountingEngine";
import {
  getBookingCollectedAmount,
  hasUnverifiedPartialPayment,
} from "@/lib/financeCalculations";
import {
  ReportPeriod,
  extractIsoDate,
  getTodayIso,
} from "@/lib/dateFilters";
import ReportDateFilterBar from "@/components/ReportDateFilterBar";
import FinancePrintReport from "@/components/finance/FinancePrintReport";

export type FinanceHubTab =
  | "overview"
  | "reconciliation"
  | "ledger"
  | "receivables"
  | "advances"
  | "pnl";

interface FinanceHubProps {
  initialTab?: FinanceHubTab;
}

function DeltaPill({
  pct,
  invertGood = false,
}: {
  pct: number | null;
  invertGood?: boolean;
}) {
  if (pct === null) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
        New
      </span>
    );
  }
  const isUp = pct > 0;
  const isFlat = pct === 0;
  const isPositive = invertGood ? !isUp : isUp;
  if (isFlat) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
        0.0%
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[10px] font-black px-2 py-0.5 rounded-full ${
        isPositive
          ? "bg-emerald-100 text-emerald-700"
          : "bg-red-100 text-red-700"
      }`}
    >
      {isUp ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

function StreamBar({
  label,
  cashValue,
  earnedValue,
  maxVal,
  color,
  subtext,
}: {
  label: string;
  cashValue: number;
  earnedValue?: number;
  maxVal: number;
  color: string;
  subtext?: string;
}) {
  const cashPct = maxVal > 0 ? Math.min(100, Math.round((cashValue / maxVal) * 100)) : 0;
  const earnedPct =
    earnedValue !== undefined && maxVal > 0
      ? Math.min(100, Math.round((earnedValue / maxVal) * 100))
      : null;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap justify-between items-baseline gap-2">
        <div>
          <span className="font-bold text-black text-sm">{label}</span>
          {subtext && <span className="text-[11px] text-gray-400 ml-2">{subtext}</span>}
        </div>
        <div className="text-right text-xs sm:text-sm tabular-nums">
          <span className="font-black text-black">RWF {cashValue.toLocaleString()}</span>
          {earnedValue !== undefined && earnedValue !== cashValue && (
            <span className="text-[11px] font-bold text-gray-500 ml-2">
              (Earned: RWF {earnedValue.toLocaleString()})
            </span>
          )}
        </div>
      </div>
      <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${cashPct}%` }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
      {earnedPct !== null && earnedValue !== cashValue && (
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${earnedPct}%` }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.1 }}
            className="h-full rounded-full bg-black/50"
          />
        </div>
      )}
    </div>
  );
}

export default function FinanceHub({ initialTab = "overview" }: FinanceHubProps) {
  const {
    bookings,
    conferenceBookings,
    saunaBookings,
    dailySalesHistory,
    expenses,
    addExpense,
    deleteExpense,
    otherRevenues,
    addOtherRevenue,
    deleteOtherRevenue,
    customerAdvances,
    addCustomerAdvance,
    recordAdvanceConsumption,
    refundCustomerAdvance,
    deleteCustomerAdvance,
    roomsData,
    dayClosures,
    closeBusinessDay,
    reopenBusinessDay,
    updateBooking,
    updateSaunaBooking,
    updateConferenceBooking,
    currentUser,
  } = useHotel();

  const { invoices, receipts, recordPayment } = useFinance();
  const { lang, dict } = useLanguage();
  const isRw = lang === "rw";
  const d = ((dict as unknown as Record<string, Record<string, string>>).finance) || {};

  // ── Filter & Navigation State ──────────────────────────────────────────
  const todayIso = getTodayIso();
  const [period, setPeriod] = useState<ReportPeriod>("today");
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [activeTab, setActiveTab] = useState<FinanceHubTab>(initialTab);

  // ── Unified Accounting Engine Computation ──────────────────────────────
  const comparison = useMemo(
    () =>
      computeFinancialComparison(
        {
          bookings,
          conferenceBookings,
          saunaBookings,
          dailySalesHistory,
          expenses,
          otherRevenues,
          customerAdvances,
          invoices,
          receipts,
          roomsData,
          dayClosures,
        },
        period,
        selectedDate,
        lang
      ),
    [
      bookings,
      conferenceBookings,
      saunaBookings,
      dailySalesHistory,
      expenses,
      otherRevenues,
      customerAdvances,
      invoices,
      receipts,
      roomsData,
      dayClosures,
      period,
      selectedDate,
      lang,
    ]
  );

  const snapshot = comparison.current;
  const { cash, accrual, kpis, advances, receivables, tax, ledger, auditAlerts, range } = snapshot;

  // Check Day Close status for selectedDate (used when period === "today" or recording entries on selectedDate)
  const activeClosure = useMemo(
    () => dayClosures.find((c) => extractIsoDate(c.date) === selectedDate) || null,
    [dayClosures, selectedDate]
  );
  const isSelectedDateLocked = activeClosure?.status === "Closed";

  // Snapshot strictly for selectedDate (for Night Audit / Day Close panel)
  const selectedDaySnapshot = useMemo(() => {
    if (period === "today") return snapshot;
    return computeFinancialComparison(
      {
        bookings,
        conferenceBookings,
        saunaBookings,
        dailySalesHistory,
        expenses,
        otherRevenues,
        customerAdvances,
        invoices,
        receipts,
        roomsData,
        dayClosures,
      },
      "today",
      selectedDate,
      lang
    ).current;
  }, [
    period,
    snapshot,
    bookings,
    conferenceBookings,
    saunaBookings,
    dailySalesHistory,
    expenses,
    otherRevenues,
    customerAdvances,
    invoices,
    receipts,
    roomsData,
    dayClosures,
    selectedDate,
    lang,
  ]);

  // ── Daily Ledger Forms State ───────────────────────────────────────────
  const [expenseCat, setExpenseCat] = useState<string>(USALI_EXPENSE_CATEGORIES[0]);
  const [expenseCustomCat, setExpenseCustomCat] = useState("");
  const [expenseDesc, setExpenseDesc] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseMethod, setExpenseMethod] = useState("Cash");
  const [expenseRef, setExpenseRef] = useState("");

  const [revSource, setRevSource] = useState<string>(OTHER_REVENUE_SOURCES[0]);
  const [revCustomSource, setRevCustomSource] = useState("");
  const [revDesc, setRevDesc] = useState("");
  const [revAmount, setRevAmount] = useState("");
  const [revMethod, setRevMethod] = useState("Cash");
  const [revRef, setRevRef] = useState("");

  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerStreamFilter, setLedgerStreamFilter] = useState("ALL");

  // ── Night Audit / Day Close Reconciliation Inputs ──────────────────────
  const [countedInputs, setCountedInputs] = useState<Record<string, { cash: string; momo: string; bank: string; card: string; notes: string }>>({});
  const currentCount = countedInputs[selectedDate] || {
    cash: activeClosure ? String(activeClosure.actualCash) : "",
    momo: activeClosure ? String(activeClosure.actualMomo) : "",
    bank: activeClosure ? String(activeClosure.actualBank) : "",
    card: activeClosure ? String(activeClosure.actualCard) : "",
    notes: activeClosure?.notes || "",
  };
  const updateCountField = (field: "cash" | "momo" | "bank" | "card" | "notes", value: string) => {
    setCountedInputs((prev) => ({
      ...prev,
      [selectedDate]: {
        cash: prev[selectedDate]?.cash ?? (activeClosure ? String(activeClosure.actualCash) : ""),
        momo: prev[selectedDate]?.momo ?? (activeClosure ? String(activeClosure.actualMomo) : ""),
        bank: prev[selectedDate]?.bank ?? (activeClosure ? String(activeClosure.actualBank) : ""),
        card: prev[selectedDate]?.card ?? (activeClosure ? String(activeClosure.actualCard) : ""),
        notes: prev[selectedDate]?.notes ?? (activeClosure?.notes || ""),
        [field]: value,
      },
    }));
  };
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState("");

  // ── Receivables Filter & Quick Verify Partial Payment Modal ────────────
  const [arSourceFilter, setArSourceFilter] = useState<string>("ALL");
  const [arBucketFilter, setArBucketFilter] = useState<string>("ALL");
  const [verifyPartialTarget, setVerifyPartialTarget] = useState<{
    type: "sauna" | "conference";
    id: string;
    label: string;
    total: number;
  } | null>(null);
  const [verifyPartialAmount, setVerifyPartialAmount] = useState("");

  // ── Advances Modals & Filter ───────────────────────────────────────────
  const [advanceFilter, setAdvanceFilter] = useState<"active" | "period" | "all">("active");
  const [showAddAdvanceModal, setShowAddAdvanceModal] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({
    guestName: "",
    phone: "",
    bookingId: "",
    depositDate: todayIso,
    totalAmount: "",
    paymentMethod: "Cash",
    notes: "",
  });
  const [consumingAdvance, setConsumingAdvance] = useState<CustomerAdvance | null>(null);
  const [consumeForm, setConsumeForm] = useState<{
    amount: string;
    department: AdvanceConsumptionDepartment;
    date: string;
    reason: string;
  }>({
    amount: "",
    department: "Dining & Bar",
    date: todayIso,
    reason: "Dining / Bar tab",
  });
  const [applyingAdvance, setApplyingAdvance] = useState<CustomerAdvance | null>(null);
  const [applyBillForm, setApplyBillForm] = useState<{
    billKey: string;
    amount: string;
    date: string;
    note: string;
  }>({
    billKey: "",
    amount: "",
    date: todayIso,
    note: "",
  });
  const [statementAdvanceId, setStatementAdvanceId] = useState<string | null>(null);
  const statementAdvance = useMemo(
    () => (statementAdvanceId ? customerAdvances.find((a) => a.id === statementAdvanceId) || null : null),
    [customerAdvances, statementAdvanceId]
  );
  const [refundingAdvance, setRefundingAdvance] = useState<CustomerAdvance | null>(null);
  const [refundForm, setRefundForm] = useState({ amount: "", reason: "Guest cancelled / unused balance" });

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleExportCsv = () => {
    const csv = generatePeriodAccountingCsv(snapshot);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Hollywood_Hotel_Finance_${range.start}_to_${range.end}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSelectedDateLocked) return;
    const amt = parseFloat(expenseAmount);
    if (!expenseDesc.trim() || !amt || amt <= 0) return;
    const finalCat = expenseCat === "CUSTOM" ? (expenseCustomCat.trim() || "General & Miscellaneous") : expenseCat;
    addExpense({
      category: finalCat,
      description: expenseDesc.trim(),
      amount: amt,
      date: selectedDate,
      paymentMethod: expenseMethod,
      reference: expenseRef.trim(),
    });
    setExpenseDesc("");
    setExpenseAmount("");
    setExpenseRef("");
    setExpenseCustomCat("");
  };

  const handleAddRevenue = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSelectedDateLocked) return;
    const amt = parseFloat(revAmount);
    if (!revDesc.trim() || !amt || amt <= 0) return;
    const finalSource = revSource === "CUSTOM" ? (revCustomSource.trim() || "General Miscellaneous") : revSource;
    addOtherRevenue({
      source: finalSource,
      description: revDesc.trim(),
      amount: amt,
      date: selectedDate,
      paymentMethod: revMethod,
      reference: revRef.trim(),
    });
    setRevDesc("");
    setRevAmount("");
    setRevRef("");
    setRevCustomSource("");
  };

  const handleCreateAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = parseFloat(advanceForm.totalAmount) || 0;
    if (!advanceForm.guestName.trim() || total <= 0) return;
    await addCustomerAdvance({
      guestName: advanceForm.guestName.trim(),
      phone: advanceForm.phone.trim(),
      bookingId: advanceForm.bookingId.trim(),
      depositDate: advanceForm.depositDate,
      totalAmount: total,
      consumedAmount: 0,
      balanceRemaining: total,
      paymentMethod: advanceForm.paymentMethod,
      status: "Active",
      notes: advanceForm.notes.trim(),
    });
    setShowAddAdvanceModal(false);
    setAdvanceForm({
      guestName: "",
      phone: "",
      bookingId: "",
      depositDate: todayIso,
      totalAmount: "",
      paymentMethod: "Cash",
      notes: "",
    });
  };

  const handleRecordConsumptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consumingAdvance) return;
    const amt = parseFloat(consumeForm.amount) || 0;
    if (amt <= 0) return;
    await recordAdvanceConsumption(consumingAdvance.id, amt, {
      mode: "direct_service",
      department: consumeForm.department,
      date: consumeForm.date || selectedDate,
      reason: consumeForm.reason.trim() || consumeForm.department,
    });
    setConsumingAdvance(null);
    setConsumeForm({ amount: "", department: "Dining & Bar", date: selectedDate, reason: "Dining / Bar tab" });
  };

  // Sorted open bills for "Apply Advance to Open Bill" modal (matching guest name prioritized first)
  const sortedOpenBillsForApply = useMemo(() => {
    if (!applyingAdvance) return [];
    const guestLower = applyingAdvance.guestName.trim().toLowerCase();
    return [...receivables.items].sort((a, b) => {
      const aMatch = a.guestOrClient.toLowerCase().includes(guestLower) ? 1 : 0;
      const bMatch = b.guestOrClient.toLowerCase().includes(guestLower) ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return b.balanceDue - a.balanceDue;
    });
  }, [applyingAdvance, receivables.items]);

  const handleApplyAdvanceToBillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingAdvance || !applyBillForm.billKey) return;
    const target = receivables.items.find((r) => r.id === applyBillForm.billKey);
    if (!target) return;

    const advRemaining =
      applyingAdvance.balanceRemaining !== undefined
        ? applyingAdvance.balanceRemaining
        : Math.max(0, applyingAdvance.totalAmount - applyingAdvance.consumedAmount - (applyingAdvance.refundedAmount || 0));
    const requested = parseFloat(applyBillForm.amount) || 0;
    const applied = Math.min(advRemaining, target.balanceDue, Math.max(0, requested));
    if (applied <= 0) return;

    const settleDate = applyBillForm.date || selectedDate;
    const targetType: "booking" | "conference" | "sauna" | "invoice" =
      target.source === "Room Booking"
        ? "booking"
        : target.source === "Conference"
        ? "conference"
        : target.source === "Sauna"
        ? "sauna"
        : "invoice";

    const rawTargetId = target.reference;

    // 1. Deduct from Advance Folio with structured bill_settlement audit link
    await recordAdvanceConsumption(applyingAdvance.id, applied, {
      mode: "bill_settlement",
      department: "Bill Settlement",
      date: settleDate,
      reason: applyBillForm.note.trim() || `Applied credit to ${target.source} ${target.reference}`,
      targetType,
      targetId: rawTargetId,
      targetLabel: `${target.source} ${target.reference} (${target.guestOrClient})`,
    });

    // 2. Apply credit directly onto the open bill (reduces AR; zero duplicate cash in accountingEngine!)
    if (targetType === "booking") {
      const booking = bookings.find((b) => b.id === rawTargetId);
      if (booking) {
        const nextPaid = getBookingCollectedAmount(booking) + applied;
        const nextStatus =
          nextPaid >= (booking.amount || 0) && (booking.amount || 0) > 0
            ? "Full Paid"
            : "Partially Paid";
        updateBooking(booking.id, {
          advancePaid: nextPaid,
          paymentStatus: nextStatus,
        });
      }
    } else if (targetType === "sauna") {
      const sauna = saunaBookings.find((s) => s.id === rawTargetId);
      if (sauna) {
        const prevPaid = sauna.paymentStatus === "Full Paid" ? sauna.amount : (sauna.paidAmount || 0);
        const nextPaid = prevPaid + applied;
        const nextStatus =
          nextPaid >= (sauna.amount || 0) && (sauna.amount || 0) > 0
            ? "Full Paid"
            : "Partially Paid";
        await updateSaunaBooking(sauna.id, {
          paidAmount: nextPaid,
          paymentStatus: nextStatus,
          paymentDate: settleDate,
        });
      }
    } else if (targetType === "conference") {
      const conf = conferenceBookings.find((c) => c.id === rawTargetId);
      if (conf) {
        const prevPaid = conf.paymentStatus === "Full Paid" ? (conf.amount || 0) : (conf.paidAmount || 0);
        const nextPaid = prevPaid + applied;
        const nextStatus =
          nextPaid >= (conf.amount || 0) && (conf.amount || 0) > 0
            ? "Full Paid"
            : "Partially Paid";
        await updateConferenceBooking(conf.id, {
          paidAmount: nextPaid,
          paymentStatus: nextStatus,
          paymentDate: settleDate,
        });
      }
    } else if (targetType === "invoice") {
      recordPayment({
        invoice_number: rawTargetId,
        amount_received: applied,
        payment_method: "ADVANCE_CREDIT",
        transaction_reference: `ADV-SETTLE-${applyingAdvance.id}`,
        payment_date: `${settleDate} 12:00:00`,
        notes: `Settled from Customer Advance Folio ${applyingAdvance.id} (${applyingAdvance.guestName})`,
      });
    }

    setApplyingAdvance(null);
    setApplyBillForm({ billKey: "", amount: "", date: selectedDate, note: "" });
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundingAdvance) return;
    const amt = parseFloat(refundForm.amount) || 0;
    if (amt <= 0) return;
    await refundCustomerAdvance(
      refundingAdvance.id,
      amt,
      refundForm.reason.trim() || "Customer deposit refund",
      selectedDate
    );
    setRefundingAdvance(null);
    setRefundForm({ amount: "", reason: "Guest cancelled / unused balance" });
  };

  const handleCloseDay = async (e: React.FormEvent) => {
    e.preventDefault();
    const dayPm = selectedDaySnapshot.cash.byPaymentMethod;
    const expectedCash = dayPm["Cash"].net;
    const expectedMomo = dayPm["Mobile Money"].net;
    const expectedBank = dayPm["Bank Transfer"].net;
    const expectedCard = dayPm["Card"].net;

    const actualCash = currentCount.cash === "" ? expectedCash : (parseFloat(currentCount.cash) || 0);
    const actualMomo = currentCount.momo === "" ? expectedMomo : (parseFloat(currentCount.momo) || 0);
    const actualBank = currentCount.bank === "" ? expectedBank : (parseFloat(currentCount.bank) || 0);
    const actualCard = currentCount.card === "" ? expectedCard : (parseFloat(currentCount.card) || 0);

    const totalExpected = expectedCash + expectedMomo + expectedBank + expectedCard;
    const totalActual = actualCash + actualMomo + actualBank + actualCard;
    const variance = totalActual - totalExpected;

    await closeBusinessDay({
      date: selectedDate,
      expectedCash,
      actualCash,
      expectedMomo,
      actualMomo,
      expectedBank,
      actualBank,
      expectedCard,
      actualCard,
      totalExpected,
      totalActual,
      variance,
      totalExpenses: selectedDaySnapshot.cash.totalExpenses,
      netCashInHand: actualCash,
      notes: currentCount.notes.trim(),
    });
  };

  const handleReopenDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reopenReason.trim()) return;
    await reopenBusinessDay(selectedDate, reopenReason.trim());
    setReopenReason("");
    setShowReopenModal(false);
  };

  const handleVerifyPartialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyPartialTarget) return;
    const paid = Math.max(0, parseFloat(verifyPartialAmount) || 0);
    const nextStatus =
      paid >= verifyPartialTarget.total && verifyPartialTarget.total > 0
        ? "Full Paid"
        : paid > 0
        ? "Partially Paid"
        : "Not Yet Paid";

    if (verifyPartialTarget.type === "sauna") {
      await updateSaunaBooking(verifyPartialTarget.id, {
        paidAmount: paid,
        paymentStatus: nextStatus,
        paymentDate: selectedDate,
      });
    } else {
      await updateConferenceBooking(verifyPartialTarget.id, {
        paidAmount: paid,
        paymentStatus: nextStatus,
        paymentDate: selectedDate,
      });
    }
    setVerifyPartialTarget(null);
    setVerifyPartialAmount("");
  };

  // Filtered Ledger rows
  const filteredLedgerRows = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    const combined = [
      ...ledger.inflowEntries.map((r) => ({
        id: r.id,
        date: r.date,
        kind: "inflow" as const,
        stream: r.stream,
        description: r.description,
        reference: r.reference,
        method: r.paymentMethod,
        amount: r.amount,
        recordedBy: "",
        deletableType: null as null | "expense" | "other",
        rawId: r.id,
      })),
      ...ledger.expenseEntries.map((e) => ({
        id: `exp-${e.id}`,
        date: extractIsoDate(e.date) || e.date,
        kind: "expense" as const,
        stream: e.category || "Expense",
        description: e.description,
        reference: e.reference || e.id,
        method: normalizePaymentMethod(e.paymentMethod),
        amount: -Math.abs(e.amount),
        recordedBy: e.recordedBy || "",
        deletableType: "expense" as const,
        rawId: e.id,
      })),
    ];

    // Tag Other Revenues as deletable
    const otherIdSet = new Set(ledger.otherRevenueRows.map((o) => `other-${o.id}`));
    const enriched = combined.map((row) =>
      otherIdSet.has(row.id)
        ? { ...row, deletableType: "other" as const, rawId: row.id.replace(/^other-/, "") }
        : row
    );

    return enriched
      .filter((row) => {
        if (ledgerStreamFilter === "EXPENSES" && row.kind !== "expense") return false;
        if (
          ledgerStreamFilter !== "ALL" &&
          ledgerStreamFilter !== "EXPENSES" &&
          row.stream !== ledgerStreamFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          row.description.toLowerCase().includes(q) ||
          row.reference.toLowerCase().includes(q) ||
          row.stream.toLowerCase().includes(q) ||
          row.method.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [ledger, ledgerSearch, ledgerStreamFilter]);

  // Filtered Receivables
  const filteredReceivables = useMemo(() => {
    return receivables.items.filter((item) => {
      if (arSourceFilter !== "ALL" && item.source !== arSourceFilter) return false;
      if (arBucketFilter !== "ALL" && item.agingBucket !== arBucketFilter) return false;
      return true;
    });
  }, [receivables.items, arSourceFilter, arBucketFilter]);

  // Unverified partial payments (Sauna & Conference)
  const unverifiedPartials = useMemo(() => {
    const items: Array<{ type: "sauna" | "conference"; id: string; label: string; date: string; total: number }> = [];
    saunaBookings.forEach((s) => {
      if (hasUnverifiedPartialPayment(s)) {
        items.push({
          type: "sauna",
          id: s.id,
          label: `${s.guestName} · ${s.sessionType}`,
          date: s.date,
          total: s.amount || 0,
        });
      }
    });
    conferenceBookings.forEach((c) => {
      if (hasUnverifiedPartialPayment(c)) {
        items.push({
          type: "conference",
          id: c.id,
          label: `${c.contactName} · ${c.eventType}`,
          date: c.date,
          total: c.amount || 0,
        });
      }
    });
    return items;
  }, [saunaBookings, conferenceBookings]);

  // Filtered Advances
  const visibleAdvances = useMemo(() => {
    return customerAdvances.filter((a) => {
      if (advanceFilter === "active") return a.status === "Active" && (a.balanceRemaining ?? (a.totalAmount - a.consumedAmount)) > 0;
      if (advanceFilter === "period") {
        const dIso = extractIsoDate(a.depositDate);
        return Boolean(dIso && dIso >= range.start && dIso <= range.end);
      }
      return true;
    });
  }, [customerAdvances, advanceFilter, range.start, range.end]);

  // Max bar reference for Overview chart
  const maxStreamValue = Math.max(
    cash.roomCash,
    accrual.roomsEarned,
    cash.diningPosCash,
    cash.saunaCash,
    accrual.saunaEarned,
    cash.conferenceCash,
    accrual.conferenceEarned,
    cash.invoiceReceiptsCash,
    cash.directAdvancesCash,
    cash.otherRevenueCash,
    1
  );

  // Night Audit preview calculations
  const dayPm = selectedDaySnapshot.cash.byPaymentMethod;
  const previewActualCash = currentCount.cash === "" ? dayPm["Cash"].net : (parseFloat(currentCount.cash) || 0);
  const previewActualMomo = currentCount.momo === "" ? dayPm["Mobile Money"].net : (parseFloat(currentCount.momo) || 0);
  const previewActualBank = currentCount.bank === "" ? dayPm["Bank Transfer"].net : (parseFloat(currentCount.bank) || 0);
  const previewActualCard = currentCount.card === "" ? dayPm["Card"].net : (parseFloat(currentCount.card) || 0);
  const previewExpectedTotal =
    dayPm["Cash"].net + dayPm["Mobile Money"].net + dayPm["Bank Transfer"].net + dayPm["Card"].net;
  const previewActualTotal = previewActualCash + previewActualMomo + previewActualBank + previewActualCard;
  const previewVariance = previewActualTotal - previewExpectedTotal;

  const tabs: Array<{
    key: FinanceHubTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    badge?: string;
    badgeTone?: "gold" | "red" | "green";
  }> = [
    { key: "overview", label: isRw ? "Incamake" : "Executive Overview", icon: PieChart },
    {
      key: "reconciliation",
      label: isRw ? "Ibarura & Gufunga Umunsi" : "Cash Reconciliation & Day Close",
      icon: isSelectedDateLocked ? Lock : ShieldCheck,
      badge: isSelectedDateLocked ? (isRw ? "Yafunzwe" : "Closed") : undefined,
      badgeTone: "green",
    },
    { key: "ledger", label: isRw ? "Ibyasohotse & Igitabo" : "Daily Ledger & Expenses", icon: FileSpreadsheet },
    {
      key: "receivables",
      label: isRw ? "Imyenda (AR)" : "Receivables (AR Aging)",
      icon: ReceiptIcon,
      badge: receivables.items.length > 0 ? String(receivables.items.length) : undefined,
      badgeTone: receivables.overdueReceivables > 0 ? "red" : "gold",
    },
    {
      key: "advances",
      label: isRw ? "Avanse z'Abakiriya" : "Customer Advances",
      icon: Wallet,
      badge: advances.activeDirectCount + advances.activeBookingAdvanceCount > 0
        ? String(advances.activeDirectCount + advances.activeBookingAdvanceCount)
        : undefined,
      badgeTone: "gold",
    },
    { key: "pnl", label: isRw ? "P&L & Umusoro (VAT 18%)" : "P&L & RRA Tax (VAT 18%)", icon: Landmark },
  ];

  return (
    <>
      <div className="max-w-7xl mx-auto space-y-6 print:hidden">
        {/* ── Executive Header ───────────────────────────────────────── */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
              <span className="px-2.5 py-1 rounded-lg bg-black text-gold text-[10px] font-black uppercase tracking-widest">
                USALI Hotel Accounting
              </span>
              {isSelectedDateLocked ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  <Lock size={12} /> {selectedDate} {isRw ? "Yafunzwe" : "Day Closed & Locked"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                  <Unlock size={12} /> {selectedDate} {isRw ? "Irafunguye" : "Open Business Day"}
                </span>
              )}
            </div>
            <h1 className="text-3xl sm:text-4xl font-heading font-black text-black">
              {d.hubTitle || (isRw ? "Ikigo cy'Imari n'Ibaruramari" : "Finance & Accounting Hub")}
            </h1>
            <p className="text-gray-600 font-medium text-sm sm:text-base mt-1">
              {d.hubSubtitle ||
                (isRw
                  ? "Ugenzure cash yinjiye, inyungu nyakuri (USALI), ibyasohotse, imyenda, avanse, n'umusoro wa RRA (VAT 18%)."
                  : "Unified hotel cash reconciliation, USALI earned revenue, expenses, AR aging, unearned deposits & RRA VAT.")}
            </p>
            <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs">
              <CalendarDays size={13} className="text-amber-600" />
              <span className="font-bold text-amber-900">{range.label}</span>
              <span className="text-amber-700/80 font-medium">
                ({range.shortRange} · {range.daysInPeriod} {range.daysInPeriod === 1 ? "day" : "days"})
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start xl:items-end gap-2.5 w-full xl:w-auto">
            <ReportDateFilterBar
              period={period}
              onPeriodChange={setPeriod}
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              lang={lang}
              align="right"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddAdvanceModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer shadow-xs"
              >
                <Wallet size={15} /> {isRw ? "+ Avanse" : "+ Customer Advance"}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer shadow-xs"
              >
                <Download size={15} /> {isRw ? "Sohora Excel (CSV)" : "Export Excel CSV"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-black hover:bg-gold hover:text-black text-white rounded-xl font-bold text-xs transition-colors cursor-pointer shadow-xs"
              >
                <Printer size={15} /> {isRw ? "Sohora Raporo" : "Print Statement"}
              </button>
            </div>
          </div>
        </div>

        {/* ── Audit & Control Alerts Banner ──────────────────────────── */}
        {auditAlerts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {auditAlerts.map((alert) => {
              const styles =
                alert.severity === "critical"
                  ? "bg-red-50 border-red-200 text-red-900"
                  : alert.severity === "warning"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : "bg-blue-50 border-blue-200 text-blue-900";
              const Icon =
                alert.severity === "critical"
                  ? ShieldAlert
                  : alert.severity === "warning"
                  ? AlertTriangle
                  : Info;
              return (
                <div
                  key={alert.id}
                  className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 ${styles}`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon size={17} className="shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-black">{alert.title}</p>
                      <p className="text-[11px] opacity-85 mt-0.5">{alert.detail}</p>
                    </div>
                  </div>
                  {alert.actionTab && (
                    <button
                      type="button"
                      onClick={() => setActiveTab(alert.actionTab!)}
                      className="shrink-0 text-[11px] font-black underline hover:opacity-75 cursor-pointer"
                    >
                      {isRw ? "Reba" : "Review →"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── Top 4 Executive Financial Cards ────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* 1. Net Cash Inflow */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-black text-white p-5 rounded-3xl border-2 border-gold/60 shadow-sm flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] text-gold font-bold uppercase tracking-widest">
                {isRw ? "Amafaranga Yinjiye (Cash)" : "Net Cash Inflow"}
              </span>
              <DeltaPill pct={comparison.deltas.netCashInflow.pctChange} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              RWF {cash.netCashInflow.toLocaleString()}
            </h2>
            <p className="text-[11px] text-gray-400 mt-2 font-medium">
              Cash: <strong className="text-white">{cash.byPaymentMethod["Cash"].inflow.toLocaleString()}</strong> · MoMo:{" "}
              <strong className="text-white">{cash.byPaymentMethod["Mobile Money"].inflow.toLocaleString()}</strong>
              {cash.refundsOutflow > 0 && (
                <span className="text-red-300 block">
                  Refunds deducted: -RWF {cash.refundsOutflow.toLocaleString()}
                </span>
              )}
            </p>
          </motion.div>

          {/* 2. Earned Operational Revenue (Accrual / USALI) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="bg-white p-5 rounded-3xl border-2 border-gray-100 shadow-sm flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] text-indigo-700 font-bold uppercase tracking-widest">
                {isRw ? "Inyungu Nyakuri (USALI)" : "Earned Revenue (USALI)"}
              </span>
              <DeltaPill pct={comparison.deltas.totalEarnedRevenue.pctChange} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-black tabular-nums">
              RWF {accrual.totalEarnedRevenue.toLocaleString()}
            </h2>
            <p className="text-[11px] text-gray-500 mt-2 font-medium">
              Rooms: <strong className="text-black">{accrual.roomsEarned.toLocaleString()}</strong> · POS:{" "}
              <strong className="text-black">{accrual.diningEarned.toLocaleString()}</strong> · Collection:{" "}
              <strong className="text-indigo-700">{kpis.collectionRatioPct}%</strong>
            </p>
          </motion.div>

          {/* 3. Operating Expenses */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white p-5 rounded-3xl border-2 border-gray-100 shadow-sm flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] text-red-600 font-bold uppercase tracking-widest">
                {isRw ? "Ibyasohotse Byose" : "Operating Expenses"}
              </span>
              <DeltaPill pct={comparison.deltas.totalExpenses.pctChange} invertGood />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-red-600 tabular-nums">
              -RWF {cash.totalExpenses.toLocaleString()}
            </h2>
            <p className="text-[11px] text-gray-500 mt-2 font-medium">
              {ledger.expenseEntries.length} voucher(s) · Expense Ratio:{" "}
              <strong className="text-black">{kpis.expenseRatioPct}%</strong>
            </p>
          </motion.div>

          {/* 4. Net Cash Flow & GOP */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-gold p-5 rounded-3xl border-2 border-gold shadow-[0_10px_30px_rgba(251,191,36,0.22)] flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] text-black/80 font-black uppercase tracking-widest">
                {isRw ? "Cash Isigara / GOP" : "Net Cash Flow & GOP"}
              </span>
              <DeltaPill pct={comparison.deltas.netCashFlow.pctChange} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-black tabular-nums">
              RWF {cash.netCashFlow.toLocaleString()}
            </h2>
            <p className="text-[11px] text-black/80 mt-2 font-bold">
              GOP (Accrual): RWF {accrual.gop.toLocaleString()} ({accrual.gopMarginPct}% margin)
            </p>
          </motion.div>
        </div>

        {/* ── USALI Hospitality KPI Strip ────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-gray-50 border border-gray-200/80 rounded-2xl p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Occupancy</p>
            <p className="text-xl font-black text-black mt-0.5 tabular-nums">{kpis.occupancyPct}%</p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              {kpis.soldRoomNights}/{kpis.availableRoomNights} room-nights
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200/80 rounded-2xl p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">ADR (Avg Rate)</p>
            <p className="text-xl font-black text-black mt-0.5 tabular-nums">
              RWF {kpis.adr.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">Per sold room-night</p>
          </div>

          <div className="bg-gray-50 border border-gray-200/80 rounded-2xl p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">RevPAR</p>
            <p className="text-xl font-black text-black mt-0.5 tabular-nums">
              RWF {kpis.revPar.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              TRevPAR: RWF {kpis.tRevPar.toLocaleString()}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("advances")}
            className="text-left bg-amber-50/70 hover:bg-amber-50 border border-amber-200 rounded-2xl p-3.5 transition-colors cursor-pointer"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
              Unearned Advances
            </p>
            <p className="text-xl font-black text-amber-700 mt-0.5 tabular-nums">
              RWF {advances.totalUnearnedLiability.toLocaleString()}
            </p>
            <p className="text-[10px] text-amber-700/80 mt-0.5">Customer deposit liability</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("receivables")}
            className="text-left bg-red-50/60 hover:bg-red-50 border border-red-200 rounded-2xl p-3.5 transition-colors cursor-pointer"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
              Receivables (AR)
            </p>
            <p className="text-xl font-black text-red-600 mt-0.5 tabular-nums">
              RWF {receivables.totalReceivables.toLocaleString()}
            </p>
            <p className="text-[10px] text-red-600/80 mt-0.5">
              Overdue: RWF {receivables.overdueReceivables.toLocaleString()}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pnl")}
            className="text-left bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 transition-colors cursor-pointer"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Est. RRA VAT (18%)
            </p>
            <p className="text-xl font-black text-emerald-700 mt-0.5 tabular-nums">
              RWF {tax.totalEstimatedOutputVat.toLocaleString()}
            </p>
            <p className="text-[10px] text-emerald-700/80 mt-0.5">Output VAT for period</p>
          </button>
        </div>

        {/* ── Navigation Tabs ────────────────────────────────────────── */}
        <div className="flex flex-wrap gap-1.5 border-b-2 border-gray-100 pb-3">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                  active
                    ? "bg-black text-gold shadow-sm"
                    : "bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-black"
                }`}
              >
                <Icon size={15} />
                <span>{t.label}</span>
                {t.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      t.badgeTone === "red"
                        ? "bg-red-500 text-white"
                        : t.badgeTone === "green"
                        ? "bg-emerald-500 text-white"
                        : active
                        ? "bg-gold text-black"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* TAB 1: EXECUTIVE OVERVIEW & REVENUE MIX                         */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Departmental Cash vs Earned Revenue Mix */}
              <div className="lg:col-span-2 bg-white rounded-3xl border-2 border-gray-100 p-6 sm:p-8 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                  <div>
                    <h2 className="text-xl font-black text-black">
                      {isRw ? "Inkomoko y'Amafaranga (Cash vs Inyungu)" : "Departmental Revenue & Cash Streams"}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Colored bar = Cash collected · Thin dark bar = USALI Earned operational revenue
                    </p>
                  </div>
                  <Link
                    href={`/${lang}/dashboard/cashier?date=${selectedDate}`}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700"
                  >
                    Open POS / Cashier →
                  </Link>
                </div>

                <div className="space-y-5">
                  <StreamBar
                    label="Rooms & Accommodation"
                    subtext={`${ledger.bookingRows.length} paid booking(s)`}
                    cashValue={cash.roomCash}
                    earnedValue={accrual.roomsEarned}
                    maxVal={maxStreamValue}
                    color="bg-gold"
                  />
                  <StreamBar
                    label="Dining & Bar (SimbaPOS)"
                    subtext={`${ledger.posRows.length} POS report(s)`}
                    cashValue={cash.diningPosCash}
                    earnedValue={accrual.diningEarned}
                    maxVal={maxStreamValue}
                    color="bg-orange-500"
                  />
                  <StreamBar
                    label="Sauna & Wellness"
                    subtext={`${ledger.saunaRows.length} session(s)`}
                    cashValue={cash.saunaCash}
                    earnedValue={accrual.saunaEarned}
                    maxVal={maxStreamValue}
                    color="bg-amber-500"
                  />
                  <StreamBar
                    label="Conference & Events"
                    subtext={`${ledger.conferenceRows.length} event(s)`}
                    cashValue={cash.conferenceCash}
                    earnedValue={accrual.conferenceEarned}
                    maxVal={maxStreamValue}
                    color="bg-purple-500"
                  />
                  <StreamBar
                    label="Official Invoices & Receipts"
                    subtext={`${ledger.receiptRows.length} receipt(s)`}
                    cashValue={cash.invoiceReceiptsCash}
                    earnedValue={accrual.nonBookingInvoicesEarned}
                    maxVal={maxStreamValue}
                    color="bg-teal-500"
                  />
                  <StreamBar
                    label="Other Operating Revenue"
                    subtext={`${ledger.otherRevenueRows.length} entry(ies)`}
                    cashValue={cash.otherRevenueCash}
                    earnedValue={accrual.otherEarned}
                    maxVal={maxStreamValue}
                    color="bg-emerald-500"
                  />
                  {cash.directAdvancesCash > 0 && (
                    <StreamBar
                      label="Customer Advance Deposits (Unearned Cash)"
                      subtext={`${ledger.advanceRows.length} deposit(s) · Liability`}
                      cashValue={cash.directAdvancesCash}
                      maxVal={maxStreamValue}
                      color="bg-indigo-500"
                    />
                  )}
                </div>
              </div>

              {/* Expense Category Mix + Payment Channels Mini Summary */}
              <div className="space-y-6">
                <div className="bg-white rounded-3xl border-2 border-gray-100 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-black text-black">
                      {isRw ? "Ibyasohotse ku Byiciro" : "Expense Breakdown"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab("ledger")}
                      className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      + Log Expense
                    </button>
                  </div>
                  {accrual.expensesByCategory.length === 0 ? (
                    <p className="text-sm text-gray-400 italic py-6 text-center">
                      No operating expenses in this period.
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {accrual.expensesByCategory.slice(0, 6).map((cat) => (
                        <div key={cat.category}>
                          <div className="flex justify-between text-xs font-bold mb-1">
                            <span className="text-gray-800 truncate pr-2">{cat.category}</span>
                            <span className="text-red-600 tabular-nums shrink-0">
                              RWF {cat.amount.toLocaleString()} ({cat.sharePct}%)
                            </span>
                          </div>
                          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-red-500 rounded-full"
                              style={{ width: `${Math.min(100, cat.sharePct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-3xl border-2 border-gray-100 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-black text-black">Channel Net Position</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab("reconciliation")}
                      className="text-xs font-bold text-black hover:text-gold cursor-pointer"
                    >
                      Reconcile →
                    </button>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    {PAYMENT_METHODS_ORDER.map((m) => {
                      const pm = cash.byPaymentMethod[m];
                      if (pm.inflow === 0 && pm.outflow === 0) return null;
                      return (
                        <div
                          key={m}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 border border-gray-100"
                        >
                          <span className="font-bold text-gray-700">{pm.method}</span>
                          <span className={`font-black tabular-nums ${pm.net >= 0 ? "text-black" : "text-red-600"}`}>
                            RWF {pm.net.toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                    {cash.grossCashInflow === 0 && cash.totalExpenses === 0 && (
                      <p className="text-sm text-gray-400 italic text-center py-4">
                        No cash movement in this period.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Operational Logs Quick Deck (Rooms, Sauna, Conferences) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Room Bookings Collected */}
              <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BedDouble size={18} className="text-gold" />
                    <h3 className="font-black text-black text-sm">Room Collections</h3>
                  </div>
                  <span className="text-xs font-black text-emerald-700 tabular-nums">
                    RWF {cash.roomCash.toLocaleString()}
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 text-xs">
                  {ledger.bookingRows.length === 0 ? (
                    <p className="p-6 text-center text-gray-400">No room payments in this period.</p>
                  ) : (
                    ledger.bookingRows.map((b, i) => {
                      const col = getBookingCollectedAmount(b);
                      return (
                        <div key={`${b.id}-${i}`} className="px-5 py-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 truncate">{b.guestName}</p>
                            <p className="text-[11px] text-gray-400">
                              {b.roomType} · {b.days || 1}n · {normalizePaymentMethod(b.paymentMethod)}
                            </p>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="font-black text-emerald-600">+RWF {col.toLocaleString()}</p>
                            <p className="text-[10px] text-gray-400">Stay: {(b.amount || 0).toLocaleString()}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Sauna & Wellness Collected */}
              <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame size={18} className="text-amber-500" />
                    <h3 className="font-black text-black text-sm">Sauna &amp; Wellness</h3>
                  </div>
                  <span className="text-xs font-black text-amber-700 tabular-nums">
                    RWF {cash.saunaCash.toLocaleString()}
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 text-xs">
                  {ledger.saunaRows.length === 0 ? (
                    <p className="p-6 text-center text-gray-400">No sauna sessions in this period.</p>
                  ) : (
                    ledger.saunaRows.map((s, i) => (
                      <div key={`${s.id}-${i}`} className="px-5 py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 truncate">{s.guestName}</p>
                          <p className="text-[11px] text-gray-400">
                            {s.sessionType} ({s.guests}p) · {s.paymentStatus || "Not Yet Paid"}
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="font-black text-emerald-600">
                            +RWF {(s.paymentStatus === "Full Paid" ? s.amount : (s.paidAmount || 0)).toLocaleString()}
                          </p>
                          <p className="text-[10px] text-gray-400">{s.date}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Conferences Collected */}
              <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 size={18} className="text-purple-500" />
                    <h3 className="font-black text-black text-sm">Conferences &amp; Events</h3>
                  </div>
                  <span className="text-xs font-black text-purple-700 tabular-nums">
                    RWF {cash.conferenceCash.toLocaleString()}
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 text-xs">
                  {ledger.conferenceRows.length === 0 ? (
                    <p className="p-6 text-center text-gray-400">No conferences in this period.</p>
                  ) : (
                    ledger.conferenceRows.map((c, i) => (
                      <div key={`${c.id}-${i}`} className="px-5 py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 truncate">{c.eventType}</p>
                          <p className="text-[11px] text-gray-400">
                            {c.contactName} · {c.guests} guests
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="font-black text-purple-600">
                            +RWF {(c.paymentStatus === "Full Paid" ? (c.amount || 0) : (c.paidAmount || 0)).toLocaleString()}
                          </p>
                          <p className="text-[10px] text-gray-400">{c.date}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* TAB 2: CASH RECONCILIATION & NIGHT AUDIT DAY CLOSE              */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {activeTab === "reconciliation" && (
          <div className="space-y-6">
            {/* Period Payment Channel Matrix */}
            <div className="bg-white rounded-3xl border-2 border-gray-100 p-6 sm:p-8 shadow-xs">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-6">
                <div>
                  <h2 className="text-xl font-black text-black">
                    Payment Channel Reconciliation ({range.label})
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Match expected system balances against physical Cash Drawer, MTN/Airtel MoMo, Bank Statement, and POS Card terminal.
                  </p>
                </div>
                <span className="text-xs font-black px-3 py-1.5 rounded-xl bg-gray-100 text-black tabular-nums">
                  Net Expected Across Channels: RWF {cash.netCashFlow.toLocaleString()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { key: "Cash" as const, icon: Banknote, accent: "border-emerald-200 bg-emerald-50/40", iconBg: "bg-emerald-100 text-emerald-700" },
                  { key: "Mobile Money" as const, icon: Smartphone, accent: "border-amber-200 bg-amber-50/40", iconBg: "bg-amber-100 text-amber-700" },
                  { key: "Bank Transfer" as const, icon: Landmark, accent: "border-blue-200 bg-blue-50/40", iconBg: "bg-blue-100 text-blue-700" },
                  { key: "Card" as const, icon: CreditCard, accent: "border-purple-200 bg-purple-50/40", iconBg: "bg-purple-100 text-purple-700" },
                ].map(({ key, icon: Icon, accent, iconBg }) => {
                  const pm = cash.byPaymentMethod[key];
                  return (
                    <div key={key} className={`p-5 rounded-2xl border-2 ${accent}`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className={`p-2 rounded-xl ${iconBg}`}>
                          <Icon size={18} />
                        </div>
                        <span className="text-[10px] font-bold text-gray-500 uppercase">
                          {pm.transactionCount} txn(s)
                        </span>
                      </div>
                      <p className="text-xs font-black text-gray-700 uppercase tracking-wider">{pm.method}</p>
                      <p className="text-2xl font-black text-black mt-1 tabular-nums">
                        RWF {pm.net.toLocaleString()}
                      </p>
                      <div className="mt-3 pt-2.5 border-t border-black/10 text-[11px] flex justify-between text-gray-600 tabular-nums">
                        <span>In: +{pm.inflow.toLocaleString()}</span>
                        <span className="text-red-600">Out: -{pm.outflow.toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Night Audit / Day Close Form for selectedDate */}
            <div className="bg-white rounded-3xl border-2 border-gray-100 p-6 sm:p-8 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-2xl ${isSelectedDateLocked ? "bg-emerald-600 text-white" : "bg-black text-gold"}`}>
                    {isSelectedDateLocked ? <Lock size={22} /> : <ShieldCheck size={22} />}
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-black">
                      Night Audit &amp; Business Day Close — {selectedDate}
                    </h2>
                    <p className="text-xs text-gray-500">
                      {isSelectedDateLocked
                        ? `Closed by ${activeClosure?.closedBy} on ${new Date(activeClosure?.closedAt || "").toLocaleString()}. Day is locked against new edits.`
                        : "Enter actual counted cash & verified channel totals to check variance and lock this business day."}
                    </p>
                  </div>
                </div>
                {isSelectedDateLocked && (
                  <button
                    type="button"
                    onClick={() => setShowReopenModal(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-red-200 bg-red-50 text-red-700 hover:bg-red-100 font-bold text-xs cursor-pointer"
                  >
                    <Unlock size={14} /> Reopen Day (Audit Logged)
                  </button>
                )}
              </div>

              <form onSubmit={handleCloseDay} className="space-y-5">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 text-xs uppercase">
                      <tr>
                        <th className="px-4 py-3 font-bold">Payment Channel</th>
                        <th className="px-4 py-3 font-bold text-right">System Expected (RWF)</th>
                        <th className="px-4 py-3 font-bold text-right">Actual Counted / Verified (RWF)</th>
                        <th className="px-4 py-3 font-bold text-right">Variance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 tabular-nums">
                      {[
                        { label: "Cash Drawer (Net of Cash Expenses)", expected: dayPm["Cash"].net, field: "cash" as const, actual: previewActualCash },
                        { label: "Mobile Money (MTN / Airtel MoMo)", expected: dayPm["Mobile Money"].net, field: "momo" as const, actual: previewActualMomo },
                        { label: "Bank Transfer / Cheque", expected: dayPm["Bank Transfer"].net, field: "bank" as const, actual: previewActualBank },
                        { label: "Credit / Debit Card Terminal", expected: dayPm["Card"].net, field: "card" as const, actual: previewActualCard },
                      ].map((row) => {
                        const rowVar = row.actual - row.expected;
                        return (
                          <tr key={row.field}>
                            <td className="px-4 py-3.5 font-bold text-gray-900">{row.label}</td>
                            <td className="px-4 py-3.5 text-right font-bold text-gray-700">
                              RWF {row.expected.toLocaleString()}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <input
                                type="number"
                                disabled={isSelectedDateLocked}
                                value={currentCount[row.field]}
                                placeholder={String(row.expected)}
                                onChange={(e) => updateCountField(row.field, e.target.value)}
                                className="w-40 text-right px-3 py-2 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-black focus:outline-none focus:border-gold disabled:opacity-60"
                              />
                            </td>
                            <td className="px-4 py-3.5 text-right font-black">
                              <span
                                className={
                                  rowVar === 0
                                    ? "text-emerald-600"
                                    : rowVar > 0
                                    ? "text-blue-600"
                                    : "text-red-600"
                                }
                              >
                                {rowVar === 0
                                  ? "Balanced (0)"
                                  : `${rowVar > 0 ? "+" : ""}RWF ${rowVar.toLocaleString()}`}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-gray-50 font-black border-t-2 border-gray-200 tabular-nums">
                        <td className="px-4 py-3.5 text-black">TOTAL RECONCILED ({selectedDate})</td>
                        <td className="px-4 py-3.5 text-right">RWF {previewExpectedTotal.toLocaleString()}</td>
                        <td className="px-4 py-3.5 text-right">RWF {previewActualTotal.toLocaleString()}</td>
                        <td className="px-4 py-3.5 text-right">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs ${
                              previewVariance === 0
                                ? "bg-emerald-100 text-emerald-800"
                                : previewVariance > 0
                                ? "bg-blue-100 text-blue-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {previewVariance === 0
                              ? "Exact Match"
                              : `${previewVariance > 0 ? "+" : ""}RWF ${previewVariance.toLocaleString()}`}
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                      Auditor / Night Audit Notes (Explain any variance)
                    </label>
                    <input
                      type="text"
                      disabled={isSelectedDateLocked}
                      value={currentCount.notes}
                      onChange={(e) => updateCountField("notes", e.target.value)}
                      placeholder="e.g. Verified physical cash drawer + MoMo merchant SMS statement"
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-medium text-black focus:outline-none focus:border-gold disabled:opacity-60"
                    />
                  </div>
                  {!isSelectedDateLocked && (
                    <button
                      type="submit"
                      className="px-6 py-3 bg-black hover:bg-gold hover:text-black text-white rounded-xl font-black text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                    >
                      <Lock size={16} /> Close &amp; Lock {selectedDate}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Day Close History */}
            <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
              <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/70">
                <h3 className="font-black text-black">Recent Night Audit &amp; Day Close Log</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 border-b border-gray-100 uppercase">
                    <tr>
                      <th className="px-5 py-3 font-bold">Date</th>
                      <th className="px-5 py-3 font-bold">Status</th>
                      <th className="px-5 py-3 font-bold text-right">Expected</th>
                      <th className="px-5 py-3 font-bold text-right">Actual</th>
                      <th className="px-5 py-3 font-bold text-right">Variance</th>
                      <th className="px-5 py-3 font-bold">Auditor &amp; Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tabular-nums">
                    {dayClosures.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-gray-400">
                          No business days closed yet. Complete your first Night Audit above.
                        </td>
                      </tr>
                    ) : (
                      dayClosures.slice(0, 14).map((c) => (
                        <tr key={c.id} className="hover:bg-gray-50">
                          <td className="px-5 py-3 font-black text-black">{c.date}</td>
                          <td className="px-5 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                c.status === "Closed"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right font-semibold">RWF {c.totalExpected.toLocaleString()}</td>
                          <td className="px-5 py-3 text-right font-black">RWF {c.totalActual.toLocaleString()}</td>
                          <td
                            className={`px-5 py-3 text-right font-black ${
                              c.variance === 0 ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {c.variance === 0 ? "0" : `${c.variance > 0 ? "+" : ""}${c.variance.toLocaleString()}`}
                          </td>
                          <td className="px-5 py-3 text-gray-600">
                            <span className="font-bold text-black">{c.closedBy}</span>
                            {c.notes && <span className="block text-[11px] text-gray-400">{c.notes}</span>}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* TAB 3: DAILY LEDGER, EXPENSES & OTHER REVENUES                  */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {activeTab === "ledger" && (
          <div className="space-y-6">
            {isSelectedDateLocked && (
              <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex items-center justify-between gap-4 text-emerald-900 text-xs font-bold">
                <div className="flex items-center gap-2.5">
                  <Lock size={16} />
                  <span>
                    Business date {selectedDate} is locked by Night Audit. To add or delete entries on this date, switch to another date or reopen the day in Reconciliation.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("reconciliation")}
                  className="underline font-black shrink-0 cursor-pointer"
                >
                  Manage Lock →
                </button>
              </div>
            )}

            {/* Entry Forms */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Record USALI Expense */}
              <div className="bg-white p-6 rounded-3xl border-2 border-gray-100 shadow-xs">
                <h3 className="text-lg font-black text-black mb-1 flex items-center gap-2">
                  <TrendingDown size={18} className="text-red-500" />
                  {d.addExpenditure || "Record Operating Expense"} ({selectedDate})
                </h3>
                <p className="text-xs text-gray-400 mb-4">Categorized per USALI hospitality chart of accounts</p>
                <form onSubmit={handleAddExpense} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        USALI Category *
                      </label>
                      <select
                        disabled={isSelectedDateLocked}
                        value={expenseCat}
                        onChange={(e) => setExpenseCat(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-semibold text-black focus:outline-none focus:border-gold disabled:opacity-50"
                      >
                        {USALI_EXPENSE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                        <option value="CUSTOM">Custom Category...</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Amount (RWF) *
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        disabled={isSelectedDateLocked}
                        value={expenseAmount}
                        onChange={(e) => setExpenseAmount(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-black text-black focus:outline-none focus:border-gold disabled:opacity-50"
                        placeholder="0"
                      />
                    </div>
                  </div>
                  {expenseCat === "CUSTOM" && (
                    <input
                      type="text"
                      required
                      disabled={isSelectedDateLocked}
                      value={expenseCustomCat}
                      onChange={(e) => setExpenseCustomCat(e.target.value)}
                      placeholder="Enter custom expense category"
                      className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-medium text-black focus:outline-none focus:border-gold"
                    />
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Paid Via
                      </label>
                      <select
                        disabled={isSelectedDateLocked}
                        value={expenseMethod}
                        onChange={(e) => setExpenseMethod(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-semibold text-black focus:outline-none focus:border-gold disabled:opacity-50"
                      >
                        <option value="Cash">Cash Drawer</option>
                        <option value="Mobile Money">Mobile Money (MoMo)</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Card">Card</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Voucher / EBM Receipt #
                      </label>
                      <input
                        type="text"
                        disabled={isSelectedDateLocked}
                        value={expenseRef}
                        onChange={(e) => setExpenseRef(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-medium text-black focus:outline-none focus:border-gold disabled:opacity-50"
                        placeholder="e.g. VCH-042 / EBM-..."
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Description *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isSelectedDateLocked}
                      value={expenseDesc}
                      onChange={(e) => setExpenseDesc(e.target.value)}
                      className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-medium text-black focus:outline-none focus:border-gold disabled:opacity-50"
                      placeholder="Vendor & purpose of expenditure"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSelectedDateLocked}
                    className="w-full bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus size={16} /> Record Expenditure
                  </button>
                </form>
              </div>

              {/* Record Other Revenue */}
              <div className="bg-white p-6 rounded-3xl border-2 border-gray-100 shadow-xs">
                <h3 className="text-lg font-black text-black mb-1 flex items-center gap-2">
                  <TrendingUp size={18} className="text-emerald-600" />
                  {d.addOtherRevenue || "Record Other Operating Revenue"} ({selectedDate})
                </h3>
                <p className="text-xs text-gray-400 mb-4">Ancillary hotel services (Laundry, Shuttle, Garden, Gym, etc.)</p>
                <form onSubmit={handleAddRevenue} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Department / Source *
                      </label>
                      <select
                        disabled={isSelectedDateLocked}
                        value={revSource}
                        onChange={(e) => setRevSource(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-semibold text-black focus:outline-none focus:border-gold disabled:opacity-50"
                      >
                        {OTHER_REVENUE_SOURCES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                        <option value="CUSTOM">Custom Source...</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Amount (RWF) *
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        disabled={isSelectedDateLocked}
                        value={revAmount}
                        onChange={(e) => setRevAmount(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-black text-black focus:outline-none focus:border-gold disabled:opacity-50"
                        placeholder="0"
                      />
                    </div>
                  </div>
                  {revSource === "CUSTOM" && (
                    <input
                      type="text"
                      required
                      disabled={isSelectedDateLocked}
                      value={revCustomSource}
                      onChange={(e) => setRevCustomSource(e.target.value)}
                      placeholder="Enter custom revenue source"
                      className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-medium text-black focus:outline-none focus:border-gold"
                    />
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Payment Method
                      </label>
                      <select
                        disabled={isSelectedDateLocked}
                        value={revMethod}
                        onChange={(e) => setRevMethod(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-semibold text-black focus:outline-none focus:border-gold disabled:opacity-50"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Mobile Money">Mobile Money (MoMo)</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Card">Card</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                        Receipt / Reference #
                      </label>
                      <input
                        type="text"
                        disabled={isSelectedDateLocked}
                        value={revRef}
                        onChange={(e) => setRevRef(e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-medium text-black focus:outline-none focus:border-gold disabled:opacity-50"
                        placeholder="e.g. REC-108 / Room 204"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Description *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isSelectedDateLocked}
                      value={revDesc}
                      onChange={(e) => setRevDesc(e.target.value)}
                      className="w-full p-2.5 bg-gray-50 border-2 border-gray-100 rounded-xl text-sm font-medium text-black focus:outline-none focus:border-gold disabled:opacity-50"
                      placeholder="Guest or service details"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSelectedDateLocked}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus size={16} /> Record Other Revenue
                  </button>
                </form>
              </div>
            </div>

            {/* Unified Period Transaction Ledger */}
            <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
              <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-black">
                    Complete Transaction Ledger ({range.label})
                  </h3>
                  <p className="text-xs text-gray-500">
                    {filteredLedgerRows.length} posted transaction(s) across all departments
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="Search guest, ref, note..."
                      className="pl-8 pr-3 py-2 text-xs font-medium bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-gold"
                    />
                  </div>
                  <select
                    value={ledgerStreamFilter}
                    onChange={(e) => setLedgerStreamFilter(e.target.value)}
                    className="px-3 py-2 text-xs font-bold bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-gold"
                  >
                    <option value="ALL">All Streams</option>
                    <option value="Room Bookings">Room Bookings</option>
                    <option value="Dining & Bar (POS)">Dining &amp; Bar (POS)</option>
                    <option value="Sauna & Wellness">Sauna &amp; Wellness</option>
                    <option value="Conference & Events">Conference &amp; Events</option>
                    <option value="Invoices & Receipts">Invoices &amp; Receipts</option>
                    <option value="Customer Advances">Customer Advances</option>
                    <option value="Other Revenue">Other Revenue</option>
                    <option value="EXPENSES">Expenses Only</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 border-b border-gray-100 uppercase sticky top-0">
                    <tr>
                      <th className="px-5 py-3 font-bold">Date</th>
                      <th className="px-5 py-3 font-bold">Stream / Category</th>
                      <th className="px-5 py-3 font-bold">Description</th>
                      <th className="px-5 py-3 font-bold">Method</th>
                      <th className="px-5 py-3 font-bold">Ref / Staff</th>
                      <th className="px-5 py-3 font-bold text-right">Amount (RWF)</th>
                      <th className="px-4 py-3 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredLedgerRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-gray-400">
                          No ledger entries match the current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredLedgerRows.map((row) => {
                        const rowLocked = dayClosures.some(
                          (c) => extractIsoDate(c.date) === row.date && c.status === "Closed"
                        );
                        return (
                          <tr key={row.id} className="hover:bg-gray-50/80">
                            <td className="px-5 py-3 font-bold text-gray-600 tabular-nums whitespace-nowrap">
                              {row.date}
                            </td>
                            <td className="px-5 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                                  row.kind === "expense"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-gray-100 text-gray-800"
                                }`}
                              >
                                {row.stream}
                              </span>
                            </td>
                            <td className="px-5 py-3 font-semibold text-gray-900">{row.description}</td>
                            <td className="px-5 py-3 font-bold text-gray-600 whitespace-nowrap">{row.method}</td>
                            <td className="px-5 py-3 text-gray-500">
                              <span className="font-mono text-[11px]">{row.reference}</span>
                              {row.recordedBy && (
                                <span className="block text-[10px] text-gray-400">{row.recordedBy}</span>
                              )}
                            </td>
                            <td
                              className={`px-5 py-3 text-right font-black tabular-nums whitespace-nowrap ${
                                row.amount >= 0 ? "text-emerald-600" : "text-red-600"
                              }`}
                            >
                              {row.amount >= 0 ? "+" : "-"}RWF {Math.abs(row.amount).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {row.deletableType && !rowLocked && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (row.deletableType === "expense") deleteExpense(row.rawId);
                                    if (row.deletableType === "other") deleteOtherRevenue(row.rawId);
                                  }}
                                  className="text-gray-300 hover:text-red-600 transition-colors cursor-pointer"
                                  title="Delete entry"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                              {row.deletableType && rowLocked && (
                                <span title="Day is locked">
                                  <Lock size={12} className="text-gray-300 inline" />
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* TAB 4: ACCOUNTS RECEIVABLE (AR AGING)                           */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {activeTab === "receivables" && (
          <div className="space-y-6">
            {/* Unverified Partially Paid Items Callout */}
            {unverifiedPartials.length > 0 && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-5 space-y-3">
                <div className="flex items-center gap-2.5 text-amber-900">
                  <AlertTriangle size={18} />
                  <h3 className="font-black text-sm">
                    Action Required: Verify Exact Paid Amount on {unverifiedPartials.length} Partially Paid Record(s)
                  </h3>
                </div>
                <p className="text-xs text-amber-800">
                  To uphold strict audit accuracy, partially paid Sauna and Conference bookings without an explicit paid amount are counted as RWF 0 collected until you confirm the exact RWF received.
                </p>
                <div className="flex flex-wrap gap-2">
                  {unverifiedPartials.map((u) => (
                    <button
                      key={`${u.type}-${u.id}`}
                      type="button"
                      onClick={() => {
                        setVerifyPartialTarget({ type: u.type, id: u.id, label: u.label, total: u.total });
                        setVerifyPartialAmount("");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:border-black text-xs font-bold text-black cursor-pointer"
                    >
                      Verify {u.label} ({u.date}) — Total RWF {u.total.toLocaleString()} →
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* AR Aging Buckets */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {([
                { key: "current" as AgingBucket, label: "Current (Not Yet Due)", tone: "border-gray-200 text-black" },
                { key: "1-30" as AgingBucket, label: "1–30 Days Overdue", tone: "border-amber-200 bg-amber-50/40 text-amber-800" },
                { key: "31-60" as AgingBucket, label: "31–60 Days Overdue", tone: "border-orange-200 bg-orange-50/40 text-orange-800" },
                { key: "60+" as AgingBucket, label: "60+ Days Critical", tone: "border-red-200 bg-red-50/50 text-red-700" },
              ]).map((b) => {
                const stats = receivables.byBucket[b.key];
                const selected = arBucketFilter === b.key;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setArBucketFilter(selected ? "ALL" : b.key)}
                    className={`text-left p-5 rounded-3xl border-2 transition-all cursor-pointer ${b.tone} ${
                      selected ? "ring-2 ring-black" : ""
                    }`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">{b.label}</p>
                    <p className="text-2xl font-black mt-1 tabular-nums">
                      RWF {stats.amount.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-semibold opacity-75 mt-1">
                      {stats.count} open account{stats.count === 1 ? "" : "s"}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Receivables Ledger */}
            <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
              <div className="p-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-black">Outstanding Accounts Receivable Ledger</h3>
                  <p className="text-xs text-gray-500">
                    Total Unpaid Balances: <strong className="text-red-600">RWF {receivables.totalReceivables.toLocaleString()}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(["ALL", "Room Booking", "Invoice", "Conference", "Sauna"] as const).map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setArSourceFilter(src)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        arSourceFilter === src
                          ? "bg-black text-gold"
                          : "bg-gray-100 text-gray-600 hover:text-black"
                      }`}
                    >
                      {src === "ALL" ? "All Sources" : src}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 border-b border-gray-100 uppercase">
                    <tr>
                      <th className="px-5 py-3 font-bold">Source</th>
                      <th className="px-5 py-3 font-bold">Guest / Client</th>
                      <th className="px-5 py-3 font-bold">Reference</th>
                      <th className="px-5 py-3 font-bold">Due Date</th>
                      <th className="px-5 py-3 font-bold text-right">Total</th>
                      <th className="px-5 py-3 font-bold text-right">Paid</th>
                      <th className="px-5 py-3 font-bold text-right">Balance Due</th>
                      <th className="px-5 py-3 font-bold">Aging</th>
                      <th className="px-5 py-3 font-bold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tabular-nums">
                    {filteredReceivables.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-5 py-10 text-center text-gray-400">
                          <CheckCircle2 size={24} className="mx-auto text-emerald-500 mb-2" />
                          No outstanding balances match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredReceivables.map((item: ReceivableItem) => (
                        <tr key={item.id} className="hover:bg-gray-50">
                          <td className="px-5 py-3.5">
                            <span className="px-2 py-0.5 rounded-md bg-gray-100 font-bold text-[10px] text-gray-800">
                              {item.source}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 font-bold text-gray-900">{item.guestOrClient}</td>
                          <td className="px-5 py-3.5 font-mono text-gray-500">{item.reference}</td>
                          <td className="px-5 py-3.5 font-medium text-gray-600">{item.dueDate}</td>
                          <td className="px-5 py-3.5 text-right text-gray-700">RWF {item.totalAmount.toLocaleString()}</td>
                          <td className="px-5 py-3.5 text-right text-emerald-600 font-semibold">
                            RWF {item.paidAmount.toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5 text-right font-black text-red-600">
                            RWF {item.balanceDue.toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                item.daysOverdue === 0
                                  ? "bg-gray-100 text-gray-600"
                                  : item.daysOverdue <= 30
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-red-100 text-red-700"
                              }`}
                            >
                              {item.daysOverdue === 0 ? "Current" : `${item.daysOverdue}d overdue`}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Link
                              href={
                                item.source === "Invoice"
                                  ? `/${lang}/dashboard/invoices`
                                  : `/${lang}/dashboard/bookings`
                              }
                              className="px-2.5 py-1 rounded-lg bg-black hover:bg-gold hover:text-black text-white font-bold text-[11px] transition-colors inline-block"
                            >
                              Settle →
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* TAB 5: CUSTOMER ADVANCES & UNEARNED REVENUE                     */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {activeTab === "advances" && (
          <div className="space-y-6">
            <div className="p-5 bg-amber-50 border-2 border-amber-200 rounded-3xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="p-3 bg-amber-500 text-white rounded-2xl shrink-0">
                  <Wallet size={22} />
                </div>
                <div>
                  <h3 className="font-black text-base text-amber-950">
                    Unearned Revenue Liability Control — RWF {advances.totalUnearnedLiability.toLocaleString()}
                  </h3>
                  <p className="text-xs text-amber-900/85 mt-0.5">
                    Direct Deposit Folios: <strong>RWF {advances.directAdvancesHeld.toLocaleString()}</strong> · Prepaid Room Nights Not Yet Consumed:{" "}
                    <strong>RWF {advances.bookingAdvancesHeld.toLocaleString()}</strong>.
                    {advances.deduplicatedLinkedCount > 0 && (
                      <span className="ml-1 font-bold">
                        ({advances.deduplicatedLinkedCount} linked folio auto-deduplicated from double-counting.)
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAdvanceModal(true)}
                className="px-4 py-2.5 bg-black hover:bg-gold hover:text-black text-white rounded-xl font-bold text-xs transition-colors shrink-0 cursor-pointer"
              >
                + Receive Deposit
              </button>
            </div>

            {/* Direct Customer Advances Table */}
            <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
              <div className="p-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-black">Direct Customer Deposit Folios</h3>
                  <p className="text-xs text-gray-500">Track deposits, service deductions, age held, and audited refunds</p>
                </div>
                <div className="flex gap-1.5 bg-gray-100 p-1 rounded-xl">
                  {(
                    [
                      { key: "active", label: "Active Only" },
                      { key: "period", label: "In Selected Period" },
                      { key: "all", label: "All History" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setAdvanceFilter(f.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        advanceFilter === f.key ? "bg-black text-gold" : "text-gray-600 hover:text-black"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 border-b border-gray-100 uppercase">
                    <tr>
                      <th className="px-5 py-3 font-bold">Guest / Client</th>
                      <th className="px-5 py-3 font-bold">Deposit Date &amp; Age</th>
                      <th className="px-5 py-3 font-bold">Method</th>
                      <th className="px-5 py-3 font-bold text-right">Deposited</th>
                      <th className="px-5 py-3 font-bold text-right">Consumed</th>
                      <th className="px-5 py-3 font-bold text-right">Refunded</th>
                      <th className="px-5 py-3 font-bold text-right">Remaining</th>
                      <th className="px-5 py-3 font-bold">Status</th>
                      <th className="px-5 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tabular-nums">
                    {visibleAdvances.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-5 py-10 text-center text-gray-400">
                          No customer deposit folios match this filter.
                        </td>
                      </tr>
                    ) : (
                      visibleAdvances.map((adv, idx) => {
                        const refunded = adv.refundedAmount || 0;
                        const remaining =
                          adv.balanceRemaining !== undefined
                            ? adv.balanceRemaining
                            : Math.max(0, adv.totalAmount - adv.consumedAmount - refunded);
                        const ageDays = Math.max(0, diffDaysIso(adv.depositDate, todayIso));
                        const isLinkedDup = advances.linkedAdvanceIds.has(adv.id);
                        return (
                          <tr key={`${adv.id}-${idx}`} className="hover:bg-amber-50/20">
                            <td className="px-5 py-3.5 font-bold text-gray-900">
                              {adv.guestName}
                              {adv.phone && <span className="block text-[11px] font-normal text-gray-400">{adv.phone}</span>}
                              {adv.bookingId && (
                                <span className="inline-block mt-0.5 text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-bold">
                                  Linked: {adv.bookingId}{isLinkedDup ? " (Deduped)" : ""}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-gray-600">
                              <span className="font-bold">{adv.depositDate}</span>
                              <span className={`block text-[10px] ${ageDays > 30 && remaining > 0 ? "text-red-600 font-bold" : "text-gray-400"}`}>
                                {ageDays}d old
                              </span>
                            </td>
                            <td className="px-5 py-3.5 font-bold text-gray-700">{adv.paymentMethod}</td>
                            <td className="px-5 py-3.5 text-right font-black text-black">RWF {adv.totalAmount.toLocaleString()}</td>
                            <td className="px-5 py-3.5 text-right font-bold text-orange-600">-RWF {adv.consumedAmount.toLocaleString()}</td>
                            <td className="px-5 py-3.5 text-right font-bold text-red-600">
                              {refunded > 0 ? `-RWF ${refunded.toLocaleString()}` : "—"}
                            </td>
                            <td className="px-5 py-3.5 text-right font-black text-amber-700">RWF {remaining.toLocaleString()}</td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  adv.status === "Refunded"
                                    ? "bg-red-100 text-red-700"
                                    : remaining <= 0
                                    ? "bg-gray-100 text-gray-600"
                                    : "bg-emerald-100 text-emerald-700"
                                }`}
                              >
                                {adv.status === "Refunded"
                                  ? "Refunded"
                                  : remaining <= 0
                                  ? "Fully Consumed"
                                  : "Active Credit"}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                {remaining > 0 && adv.status === "Active" && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConsumingAdvance(adv);
                                        setConsumeForm({
                                          amount: "",
                                          department: "Dining & Bar",
                                          date: selectedDate,
                                          reason: "Dining / Bar tab",
                                        });
                                      }}
                                      className="px-2.5 py-1 bg-black hover:bg-gold hover:text-black text-white rounded-lg text-[11px] font-bold cursor-pointer"
                                      title="Deduct for direct service & recognize USALI earned revenue"
                                    >
                                      Consume
                                    </button>
                                    {receivables.items.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const guestLower = adv.guestName.trim().toLowerCase();
                                          const preferred =
                                            receivables.items.find((r) =>
                                              r.guestOrClient.toLowerCase().includes(guestLower)
                                            ) || receivables.items[0];
                                          setApplyingAdvance(adv);
                                          setApplyBillForm({
                                            billKey: preferred ? preferred.id : "",
                                            amount: preferred
                                              ? String(Math.min(remaining, preferred.balanceDue))
                                              : "",
                                            date: selectedDate,
                                            note: "",
                                          });
                                        }}
                                        className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                                        title="Apply credit to an unpaid Booking, Event, Sauna, or Invoice"
                                      >
                                        Apply to Bill
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRefundingAdvance(adv);
                                        setRefundForm({ amount: String(remaining), reason: "Guest cancelled / unused balance" });
                                      }}
                                      className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                    >
                                      <RotateCcw size={11} /> Refund
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setStatementAdvanceId(adv.id)}
                                  className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                                  title="View itemized folio statement & guest receipt"
                                >
                                  <FileText size={11} /> Statement
                                </button>
                                {adv.consumedAmount === 0 && refunded === 0 && (
                                  <button
                                    type="button"
                                    onClick={() => deleteCustomerAdvance(adv.id)}
                                    className="p-1 text-gray-300 hover:text-red-500 cursor-pointer"
                                    title="Delete erroneous entry (no activity)"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* TAB 6: USALI DEPARTMENTAL P&L & RRA TAX (VAT 18%)               */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {activeTab === "pnl" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* USALI Departmental Income Statement */}
            <div className="lg:col-span-2 bg-white rounded-3xl border-2 border-gray-100 p-6 sm:p-8 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                <div>
                  <h2 className="text-xl font-black text-black">
                    USALI Departmental Profit &amp; Loss ({range.label})
                  </h2>
                  <p className="text-xs text-gray-500">
                    Accrual-basis hotel operating statement vs cash basis reconciliation
                    {accrual.advanceRecognizedRevenue > 0 && (
                      <span className="ml-2 inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                        Includes RWF {accrual.advanceRecognizedRevenue.toLocaleString()} recognized from consumed advances
                      </span>
                    )}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-black ${
                    accrual.gop >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                  }`}
                >
                  GOP Margin: {accrual.gopMarginPct}%
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular-nums">
                  <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3 font-bold">Operating Department / Account</th>
                      <th className="px-4 py-3 font-bold text-right">Earned Revenue (USALI)</th>
                      <th className="px-4 py-3 font-bold text-right">Share</th>
                      <th className="px-4 py-3 font-bold text-right">Cash Collected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[
                      { name: "Rooms Department (Nightly Stay Recognition)", earned: accrual.roomsEarned, cashVal: cash.roomCash },
                      { name: "Food & Beverage (Restaurant & Bar POS)", earned: accrual.diningEarned, cashVal: cash.diningPosCash },
                      { name: "Sauna & Wellness Department", earned: accrual.saunaEarned, cashVal: cash.saunaCash },
                      { name: "Conference & Banquet Events", earned: accrual.conferenceEarned, cashVal: cash.conferenceCash },
                      { name: "Corporate Invoices (Non-Room Billing)", earned: accrual.nonBookingInvoicesEarned, cashVal: cash.invoiceReceiptsCash },
                      { name: "Other Operating Departments", earned: accrual.otherEarned, cashVal: cash.otherRevenueCash },
                    ].map((row) => {
                      const pct =
                        accrual.totalEarnedRevenue > 0
                          ? ((row.earned / accrual.totalEarnedRevenue) * 100).toFixed(1)
                          : "0.0";
                      return (
                        <tr key={row.name} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-bold text-gray-800">{row.name}</td>
                          <td className="px-4 py-3 text-right font-black text-black">RWF {row.earned.toLocaleString()}</td>
                          <td className="px-4 py-3 text-right text-gray-500 text-xs">{pct}%</td>
                          <td className="px-4 py-3 text-right text-gray-600">RWF {row.cashVal.toLocaleString()}</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-black text-white font-black">
                      <td className="px-4 py-3">TOTAL OPERATING REVENUE</td>
                      <td className="px-4 py-3 text-right text-gold">RWF {accrual.totalEarnedRevenue.toLocaleString()}</td>
                      <td className="px-4 py-3 text-right">100%</td>
                      <td className="px-4 py-3 text-right">RWF {cash.netCashInflow.toLocaleString()}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Operating Expenses Schedule */}
              <div className="mt-6">
                <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-3">
                  Less: Operating Expenses by USALI Category
                </h3>
                <div className="space-y-2 text-sm tabular-nums">
                  {accrual.expensesByCategory.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">No expenses posted in this period.</p>
                  ) : (
                    accrual.expensesByCategory.map((e) => (
                      <div key={e.category} className="flex justify-between py-2 border-b border-gray-100">
                        <span className="font-semibold text-gray-700">
                          {e.category} <span className="text-xs text-gray-400">({e.count})</span>
                        </span>
                        <span className="font-bold text-red-600">-RWF {e.amount.toLocaleString()}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-4 p-4 rounded-2xl bg-gold/15 border-2 border-gold flex items-center justify-between">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-black">
                      Gross Operating Profit (GOP)
                    </p>
                    <p className="text-[11px] text-gray-600">
                      Earned Revenue minus Operating Expenses · Expense Ratio: {kpis.expenseRatioPct}%
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className={`text-2xl font-black ${accrual.gop >= 0 ? "text-black" : "text-red-600"}`}>
                      RWF {accrual.gop.toLocaleString()}
                    </p>
                    <p className="text-xs font-bold text-gray-700">{accrual.gopMarginPct}% Margin</p>
                  </div>
                </div>
              </div>
            </div>

            {/* RRA VAT (18%) Compliance Panel */}
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-xs">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 bg-emerald-600 text-white rounded-xl">
                    <Landmark size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-black">RRA VAT Summary (18%)</h3>
                    <p className="text-[11px] text-gray-500">Rwanda Revenue Authority declaration guide</p>
                  </div>
                </div>

                <div className="space-y-3 text-xs tabular-nums">
                  <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1.5">
                    <p className="font-black text-gray-700 uppercase text-[10px]">
                      1. Explicit VAT on Formal Invoices
                    </p>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Taxable Base:</span>
                      <span className="font-bold">RWF {tax.invoicedTaxableBase.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Output VAT (18%):</span>
                      <span className="font-black text-emerald-700">RWF {tax.invoicedOutputVat.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1.5">
                    <p className="font-black text-gray-700 uppercase text-[10px]">
                      2. Direct Operational Revenue (VAT-Inclusive 18/118)
                    </p>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Gross Operational Sales:</span>
                      <span className="font-bold">RWF {tax.operationalGrossRevenue.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Net Ex-VAT:</span>
                      <span className="font-bold">RWF {tax.estimatedOperationalNet.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Extracted VAT (18/118):</span>
                      <span className="font-black text-emerald-700">RWF {tax.estimatedOperationalVat.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-700 text-white space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-200">
                      Total Estimated Output VAT
                    </p>
                    <p className="text-2xl font-black">RWF {tax.totalEstimatedOutputVat.toLocaleString()}</p>
                    <p className="text-[11px] text-emerald-100">
                      Net Revenue Ex-VAT: RWF {tax.totalNetRevenueExVat.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-gray-100 text-[11px] text-gray-500 space-y-1">
                  <p className="font-bold text-gray-700">RRA Filing Checklist:</p>
                  <p>• Reconcile Output VAT against EBM v2.1 Z-Report.</p>
                  <p>• Deduct verified Input VAT from supplier EBM purchase receipts before filing by the 15th of next month.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* MODALS                                                          */}
      {/* ═══════════════════════════════════════════════════════════════ */}

      {/* Modal: Receive Customer Advance */}
      {showAddAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-7 w-full max-w-md shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setShowAddAdvanceModal(false)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 bg-amber-500 text-white rounded-2xl">
                <Wallet size={20} />
              </div>
              <div>
                <h3 className="text-xl font-black text-black">Receive Customer Advance</h3>
                <p className="text-xs text-gray-500">Recorded as Unearned Liability until consumed</p>
              </div>
            </div>
            <form onSubmit={handleCreateAdvance} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Guest / Client Name *</label>
                <input
                  required
                  type="text"
                  value={advanceForm.guestName}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, guestName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-medium text-black focus:outline-none focus:border-gold"
                  placeholder="e.g. Jean Paul Mugabo"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Phone</label>
                  <input
                    type="tel"
                    value={advanceForm.phone}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                    placeholder="+250..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Deposit Date *</label>
                  <input
                    required
                    type="date"
                    value={advanceForm.depositDate}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, depositDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Amount (RWF) *</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={advanceForm.totalAmount}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, totalAmount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-black text-black focus:outline-none focus:border-gold"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Payment Method</label>
                  <select
                    value={advanceForm.paymentMethod}
                    onChange={(e) => setAdvanceForm({ ...advanceForm, paymentMethod: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Mobile Money">Mobile Money (MoMo)</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Linked Booking ID (Optional)</label>
                <input
                  type="text"
                  value={advanceForm.bookingId}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, bookingId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  placeholder="Leave blank if separate from room booking"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Notes / Purpose</label>
                <input
                  type="text"
                  value={advanceForm.notes}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  placeholder="e.g. Dining, bar tab & sauna credit"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAdvanceModal(false)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-bold bg-black text-white hover:bg-gold hover:text-black cursor-pointer"
                >
                  Save Deposit
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Modal: Consume Advance for Direct Service (Recognizes USALI Earned Revenue) */}
      {consumingAdvance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-7 w-full max-w-md shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setConsumingAdvance(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-black text-gold rounded-2xl">
                <ArrowRightLeft size={20} />
              </div>
              <div>
                <h3 className="text-xl font-black text-black">Consume Advance for Service</h3>
                <p className="text-xs text-gray-500">Guest: {consumingAdvance.guestName} · {consumingAdvance.id}</p>
              </div>
            </div>
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl mb-4 text-xs space-y-1">
              <div className="flex justify-between font-black text-amber-800">
                <span>Available Credit:</span>
                <span>RWF {(consumingAdvance.balanceRemaining ?? 0).toLocaleString()}</span>
              </div>
              <p className="text-[11px] text-amber-900/80">
                Reduces Unearned Liability &amp; recognizes USALI Earned Revenue on the consumption date (no new cash added to drawer).
              </p>
            </div>
            <form onSubmit={handleRecordConsumptionSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Amount (RWF) *</label>
                  <input
                    required
                    type="number"
                    min="1"
                    max={consumingAdvance.balanceRemaining}
                    value={consumeForm.amount}
                    onChange={(e) => setConsumeForm({ ...consumeForm, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-black focus:outline-none focus:border-gold"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Service Date *</label>
                  <input
                    required
                    type="date"
                    value={consumeForm.date}
                    onChange={(e) => setConsumeForm({ ...consumeForm, date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-bold text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">USALI Department *</label>
                <select
                  value={consumeForm.department}
                  onChange={(e) =>
                    setConsumeForm({
                      ...consumeForm,
                      department: e.target.value as AdvanceConsumptionDepartment,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-semibold text-black focus:outline-none focus:border-gold"
                >
                  <option value="Dining & Bar">Dining &amp; Bar (F&amp;B)</option>
                  <option value="Rooms">Rooms &amp; Accommodation</option>
                  <option value="Sauna & Wellness">Sauna &amp; Wellness</option>
                  <option value="Conference & Events">Conference &amp; Events</option>
                  <option value="Other Services">Other Services (Laundry / Shuttle / Extras)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Service Details *</label>
                <input
                  required
                  type="text"
                  value={consumeForm.reason}
                  onChange={(e) => setConsumeForm({ ...consumeForm, reason: e.target.value })}
                  placeholder="e.g. Dinner & drinks table 4, Express laundry..."
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-medium text-black focus:outline-none focus:border-gold"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConsumingAdvance(null)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-bold bg-black text-white hover:bg-gold hover:text-black cursor-pointer"
                >
                  Post Service Revenue
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Modal: Apply Advance Credit to Open Unpaid Bill (AR Settlement, Zero Cash Double-Count) */}
      {applyingAdvance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-7 w-full max-w-lg shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setApplyingAdvance(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-indigo-600 text-white rounded-2xl">
                <ReceiptIcon size={20} />
              </div>
              <div>
                <h3 className="text-xl font-black text-black">Apply Advance to Open Bill</h3>
                <p className="text-xs text-gray-500">
                  Folio {applyingAdvance.id} · {applyingAdvance.guestName} · Credit: RWF{" "}
                  {(applyingAdvance.balanceRemaining ?? 0).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-2xl mb-4 text-[11px] text-indigo-900">
              Settles both the Customer Advance and the selected unpaid bill (Room, Event, Sauna, or Invoice) in one step — reducing Accounts Receivable with <strong>zero duplicate cash</strong> in today&apos;s drawer.
            </div>
            <form onSubmit={handleApplyAdvanceToBillSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Select Open Unpaid Bill *</label>
                <select
                  required
                  value={applyBillForm.billKey}
                  onChange={(e) => {
                    const nextKey = e.target.value;
                    const chosen = receivables.items.find((r) => r.id === nextKey);
                    const avail = applyingAdvance.balanceRemaining ?? 0;
                    setApplyBillForm({
                      ...applyBillForm,
                      billKey: nextKey,
                      amount: chosen ? String(Math.min(avail, chosen.balanceDue)) : "",
                    });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-xs sm:text-sm font-semibold text-black focus:outline-none focus:border-gold"
                >
                  <option value="">— Choose an open bill —</option>
                  {sortedOpenBillsForApply.map((bill) => (
                    <option key={bill.id} value={bill.id}>
                      [{bill.source}] {bill.guestOrClient} · {bill.reference} — Due: RWF{" "}
                      {bill.balanceDue.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Credit to Apply (RWF) *</label>
                  <input
                    required
                    type="number"
                    min="1"
                    max={Math.min(
                      applyingAdvance.balanceRemaining ?? 0,
                      receivables.items.find((r) => r.id === applyBillForm.billKey)?.balanceDue ??
                        (applyingAdvance.balanceRemaining ?? 0)
                    )}
                    value={applyBillForm.amount}
                    onChange={(e) => setApplyBillForm({ ...applyBillForm, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-indigo-700 focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Settlement Date *</label>
                  <input
                    required
                    type="date"
                    value={applyBillForm.date}
                    onChange={(e) => setApplyBillForm({ ...applyBillForm, date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-bold text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Settlement Note (Optional)</label>
                <input
                  type="text"
                  value={applyBillForm.note}
                  onChange={(e) => setApplyBillForm({ ...applyBillForm, note: e.target.value })}
                  placeholder="e.g. Applied at checkout per guest authorization"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyingAdvance(null)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  Apply Credit to Bill
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Modal: Guest Advance Folio Statement & Printable Receipt */}
      {statementAdvance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-7 w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setStatementAdvanceId(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="flex items-start justify-between gap-4 border-b-2 border-gray-100 pb-4 mb-5 pr-8">
              <div>
                <span className="px-2 py-0.5 rounded bg-black text-gold text-[10px] font-black uppercase tracking-widest">
                  Hollywood Hotel · Guest Advance Folio
                </span>
                <h3 className="text-2xl font-black text-black mt-1.5">{statementAdvance.guestName}</h3>
                <p className="text-xs text-gray-500">
                  Folio ID: <strong className="font-mono text-black">{statementAdvance.id}</strong>
                  {statementAdvance.phone ? ` · ${statementAdvance.phone}` : ""}
                  {statementAdvance.bookingId ? ` · Linked Booking: ${statementAdvance.bookingId}` : ""}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="text-gray-500">Deposit Date</p>
                <p className="font-black text-black">{statementAdvance.depositDate}</p>
                <p className="text-gray-500 mt-1">{statementAdvance.paymentMethod}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 tabular-nums">
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <p className="text-[10px] font-bold uppercase text-gray-500">Deposited</p>
                <p className="text-base font-black text-black">RWF {statementAdvance.totalAmount.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-2xl bg-orange-50/70 border border-orange-200">
                <p className="text-[10px] font-bold uppercase text-orange-700">Consumed</p>
                <p className="text-base font-black text-orange-700">-RWF {statementAdvance.consumedAmount.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-2xl bg-red-50/70 border border-red-200">
                <p className="text-[10px] font-bold uppercase text-red-700">Refunded</p>
                <p className="text-base font-black text-red-700">-RWF {(statementAdvance.refundedAmount || 0).toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-300">
                <p className="text-[10px] font-bold uppercase text-amber-800">Remaining Credit</p>
                <p className="text-base font-black text-amber-800">
                  RWF {(statementAdvance.balanceRemaining ?? 0).toLocaleString()}
                </p>
              </div>
            </div>

            <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-2">
              Itemized Activity Ledger
            </h4>
            <div className="border border-gray-200 rounded-2xl overflow-hidden mb-5">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 uppercase">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Date</th>
                    <th className="px-4 py-2.5 font-bold">Type / Dept</th>
                    <th className="px-4 py-2.5 font-bold">Details</th>
                    <th className="px-4 py-2.5 font-bold text-right">Amount (RWF)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="px-4 py-2.5 font-bold">{statementAdvance.depositDate}</td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                        Deposit Received
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-gray-700">
                      Initial advance via {statementAdvance.paymentMethod}
                    </td>
                    <td className="px-4 py-2.5 text-right font-black text-emerald-600">
                      +RWF {statementAdvance.totalAmount.toLocaleString()}
                    </td>
                  </tr>
                  {(statementAdvance.consumptions || []).map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-bold">{c.date}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            c.mode === "bill_settlement"
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {c.mode === "bill_settlement" ? "Bill Settlement" : c.department}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-gray-700">
                        {c.reason}
                        {c.targetLabel && <span className="block text-[10px] text-indigo-600 font-bold">{c.targetLabel}</span>}
                        {c.recordedBy && <span className="block text-[10px] text-gray-400">By {c.recordedBy}</span>}
                      </td>
                      <td className="px-4 py-2.5 text-right font-black text-orange-600">
                        -RWF {c.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {(statementAdvance.refundedAmount || 0) > 0 && (
                    <tr>
                      <td className="px-4 py-2.5 font-bold">{statementAdvance.refundDate || statementAdvance.depositDate}</td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px]">
                          Refund Issued
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-gray-700">
                        {statementAdvance.refundReason || "Deposit refund"}
                        {statementAdvance.refundedBy && (
                          <span className="block text-[10px] text-gray-400">By {statementAdvance.refundedBy}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-black text-red-600">
                        -RWF {(statementAdvance.refundedAmount || 0).toLocaleString()}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {statementAdvance.notes && (
              <p className="text-[11px] text-gray-500 bg-gray-50 p-3 rounded-xl border border-gray-100 mb-5">
                <strong>Audit Notes:</strong> {statementAdvance.notes}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStatementAdvanceId(null)}
                className="px-4 py-2 rounded-xl border-2 border-gray-200 text-gray-600 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const win = window.open("", "_blank", "width=760,height=900");
                  if (!win) return;
                  const rowsHtml = [
                    `<tr><td>${statementAdvance.depositDate}</td><td>Deposit (${statementAdvance.paymentMethod})</td><td>Initial advance credit</td><td style="text-align:right;font-weight:700;color:#059669">+RWF ${statementAdvance.totalAmount.toLocaleString()}</td></tr>`,
                    ...(statementAdvance.consumptions || []).map(
                      (c) =>
                        `<tr><td>${c.date}</td><td>${c.mode === "bill_settlement" ? "Bill Settlement" : c.department}</td><td>${c.reason}${c.targetLabel ? ` (${c.targetLabel})` : ""}</td><td style="text-align:right;font-weight:700;color:#c2410c">-RWF ${c.amount.toLocaleString()}</td></tr>`
                    ),
                    ...((statementAdvance.refundedAmount || 0) > 0
                      ? [
                          `<tr><td>${statementAdvance.refundDate || statementAdvance.depositDate}</td><td>Refund</td><td>${statementAdvance.refundReason || "Refund"}</td><td style="text-align:right;font-weight:700;color:#dc2626">-RWF ${(statementAdvance.refundedAmount || 0).toLocaleString()}</td></tr>`,
                        ]
                      : []),
                  ].join("");
                  win.document.write(`<!doctype html><html><head><title>Advance Folio ${statementAdvance.id}</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#111}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px}th,td{border:1px solid #d1d5db;padding:8px;text-align:left}th{background:#f3f4f6}.hdr{display:flex;justify-content:space-between;border-bottom:2px solid #000;padding-bottom:12px;margin-bottom:16px}.box{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:16px 0}.card{border:1px solid #d1d5db;padding:10px;border-radius:6px}</style></head><body><div class="hdr"><div><h2 style="margin:0">HOLLYWOOD HOTEL</h2><p style="margin:4px 0 0;font-size:11px;color:#555">Rwimiyaga, Nyagatare · Tel: +250 788 876 479</p></div><div style="text-align:right"><h3 style="margin:0">GUEST ADVANCE FOLIO</h3><p style="margin:4px 0 0;font-size:11px">${statementAdvance.id} · ${statementAdvance.status}</p></div></div><p style="font-size:13px"><strong>Guest / Client:</strong> ${statementAdvance.guestName}${statementAdvance.phone ? ` (${statementAdvance.phone})` : ""}</p><div class="box"><div class="card"><div style="font-size:10px;color:#666">DEPOSITED</div><strong>RWF ${statementAdvance.totalAmount.toLocaleString()}</strong></div><div class="card"><div style="font-size:10px;color:#666">CONSUMED</div><strong>-RWF ${statementAdvance.consumedAmount.toLocaleString()}</strong></div><div class="card"><div style="font-size:10px;color:#666">REFUNDED</div><strong>-RWF ${(statementAdvance.refundedAmount || 0).toLocaleString()}</strong></div><div class="card" style="background:#fef3c7"><div style="font-size:10px;color:#92400e">REMAINING CREDIT</div><strong>RWF ${(statementAdvance.balanceRemaining ?? 0).toLocaleString()}</strong></div></div><table><thead><tr><th>Date</th><th>Type</th><th>Description</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rowsHtml}</tbody></table><p style="margin-top:32px;font-size:11px;color:#666">Issued by ${currentUser?.displayName || currentUser?.email || "Hollywood Hotel Accounts"} · Printed ${new Date().toLocaleString()}</p></body></html>`);
                  win.document.close();
                  win.focus();
                  win.print();
                }}
                className="px-4 py-2 rounded-xl bg-black hover:bg-gold hover:text-black text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} /> Print Guest Statement
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Modal: Audited Refund Deposit */}
      {refundingAdvance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-7 w-full max-w-md shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setRefundingAdvance(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <div className="flex items-center gap-3 mb-5">
              <div className="p-3 bg-red-600 text-white rounded-2xl">
                <RotateCcw size={20} />
              </div>
              <div>
                <h3 className="text-xl font-black text-black">Refund Customer Deposit</h3>
                <p className="text-xs text-gray-500">
                  Audited refund for {refundingAdvance.guestName} · Deducts cash outflow cleanly
                </p>
              </div>
            </div>
            <form onSubmit={handleRefundSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Refund Amount (RWF) *</label>
                <input
                  required
                  type="number"
                  min="1"
                  max={refundingAdvance.balanceRemaining}
                  value={refundForm.amount}
                  onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-red-600 focus:outline-none focus:border-gold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">Refund Reason (Audit Trail) *</label>
                <input
                  required
                  type="text"
                  value={refundForm.reason}
                  onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRefundingAdvance(null)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                >
                  Process Refund
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Modal: Reopen Closed Business Day */}
      {showReopenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-7 w-full max-w-md shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setShowReopenModal(false)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="text-xl font-black text-black mb-1">Reopen Closed Day ({selectedDate})</h3>
            <p className="text-xs text-gray-500 mb-4">
              Reopening a locked business day is recorded in the Night Audit trail with your name and reason.
            </p>
            <form onSubmit={handleReopenDay} className="space-y-4">
              <input
                required
                type="text"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Reason for reopening (e.g. Late supplier invoice received)"
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
              />
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowReopenModal(false)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                >
                  Confirm Reopen
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Modal: Verify Exact Paid Amount on Partially Paid Sauna/Conference */}
      {verifyPartialTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-7 w-full max-w-md shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setVerifyPartialTarget(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="text-xl font-black text-black mb-1">Verify Exact Amount Paid</h3>
            <p className="text-xs text-gray-500 mb-4">
              {verifyPartialTarget.label} · Total Bill: <strong>RWF {verifyPartialTarget.total.toLocaleString()}</strong>
            </p>
            <form onSubmit={handleVerifyPartialSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1 uppercase">
                  Exact Cash / MoMo Received (RWF) *
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  max={verifyPartialTarget.total > 0 ? verifyPartialTarget.total : undefined}
                  value={verifyPartialAmount}
                  onChange={(e) => setVerifyPartialAmount(e.target.value)}
                  placeholder="Enter exact amount collected"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-black focus:outline-none focus:border-gold"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setVerifyPartialTarget(null)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-bold bg-black text-white hover:bg-gold hover:text-black cursor-pointer"
                >
                  Save Verified Amount
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ── Official Print-Only Executive Financial Statement ─────────── */}
      <FinancePrintReport
        snapshot={snapshot}
        preparedBy={currentUser?.displayName || currentUser?.email}
        preparedRole={currentUser?.role}
        dayClosure={activeClosure}
      />
    </>
  );
}
