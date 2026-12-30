"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { AdvanceConsumptionDepartment, CustomerAdvance, PosCredit } from "@/types/finance";
import {
  AgingBucket,
  OTHER_REVENUE_SOURCES,
  PAYMENT_METHODS_ORDER,
  ReceivableItem,
  USALI_EXPENSE_CATEGORIES,
  computeFinancialComparison,
  computeFinancialSnapshot,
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
  const abs = Math.abs(pct);
  const formatted = abs >= 999 ? "999%+" : `${abs.toFixed(1)}%`;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[10px] font-black px-2 py-0.5 rounded-full ${
        isPositive
          ? "bg-emerald-100 text-emerald-700"
          : "bg-red-100 text-red-700"
      }`}
    >
      {isUp ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
      {formatted}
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
        <div
          style={{ width: `${cashPct}%` }}
          className={`h-full rounded-full transition-[width] duration-300 ease-out ${color}`}
        />
      </div>
      {earnedPct !== null && earnedValue !== cashValue && (
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            style={{ width: `${earnedPct}%` }}
            className="h-full rounded-full bg-black/50 transition-[width] duration-300 ease-out"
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
    posCredits,
    addPosCredit,
    splitPosCredit,
    collectPosCreditPayment,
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
  const [showAlerts, setShowAlerts] = useState(false);
  const [ledgerVisibleCount, setLedgerVisibleCount] = useState(25);
  const [isPrinting, setIsPrinting] = useState(false);

  // Lazy-mount FinancePrintReport only when actually printing (saves 300+ hidden DOM nodes on mobile)
  useEffect(() => {
    const onBeforePrint = () => setIsPrinting(true);
    const onAfterPrint = () => setIsPrinting(false);
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, []);

  const handlePrintStatement = () => {
    setIsPrinting(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  };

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
          posCredits,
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
      posCredits,
      period,
      selectedDate,
      lang,
    ]
  );

  const snapshot = comparison.current;
  const { cash, accrual, kpis, advances, receivables, tax, ledger, auditAlerts, range } = snapshot;

  // Pure collected revenues (from shared accountingEngine — matches Reports & Admin Overview 100%)
  const collectedRevenues = cash.collectedRevenues;
  const prevCash = comparison.previous.cash;
  const prevCollectedRevenues = prevCash.collectedRevenues;
  const collectedRevenuesPctChange =
    prevCollectedRevenues === 0
      ? null
      : Math.round(((collectedRevenues - prevCollectedRevenues) / Math.abs(prevCollectedRevenues)) * 1000) / 10;

  const collectedNetProfit = cash.collectedNetProfit;
  const prevCollectedNetProfit = prevCash.collectedNetProfit;
  const collectedNetProfitPctChange =
    prevCollectedNetProfit === 0
      ? null
      : Math.round(((collectedNetProfit - prevCollectedNetProfit) / Math.abs(prevCollectedNetProfit)) * 1000) / 10;
  const collectedMarginPct =
    collectedRevenues > 0 ? Math.round((collectedNetProfit / collectedRevenues) * 1000) / 10 : 0;

  // Precompute closed dates Set (O(1) lookup instead of scanning dayClosures inside every table row)
  const closedDateSet = useMemo(
    () =>
      new Set(
        dayClosures
          .filter((c) => c.status === "Closed")
          .map((c) => extractIsoDate(c.date))
          .filter((d): d is string => Boolean(d))
      ),
    [dayClosures]
  );

  // Check Day Close status for selectedDate
  const activeClosure = useMemo(
    () => dayClosures.find((c) => extractIsoDate(c.date) === selectedDate) || null,
    [dayClosures, selectedDate]
  );
  const isSelectedDateLocked = activeClosure?.status === "Closed";

  // Snapshot strictly for selectedDate — computed ONLY when Reconciliation tab is open!
  const selectedDaySnapshot = useMemo(() => {
    if (period === "today" || activeTab !== "reconciliation") return snapshot;
    return computeFinancialSnapshot(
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
        posCredits,
      },
      "today",
      selectedDate,
      lang
    );
  }, [
    period,
    activeTab,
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
    posCredits,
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

  // ── POS Credit (IDENI) Follow-up & Collection Modals ───────────────────
  const [collectingCredit, setCollectingCredit] = useState<PosCredit | null>(null);
  const [collectCreditForm, setCollectCreditForm] = useState({
    amount: "",
    paymentMethod: "Cash",
    date: todayIso,
    paidBy: "",
    reference: "",
    note: "",
  });
  const [splittingCredit, setSplittingCredit] = useState<PosCredit | null>(null);
  const [splitCreditForm, setSplitCreditForm] = useState({
    customerName: "",
    phone: "",
    roomNumber: "",
    amount: "",
    notes: "",
  });
  const [showAddCreditModal, setShowAddCreditModal] = useState(false);
  const [addCreditForm, setAddCreditForm] = useState({
    customerName: "",
    phone: "",
    roomNumber: "",
    amount: "",
    date: todayIso,
    notes: "",
  });
  const [creditHistoryTarget, setCreditHistoryTarget] = useState<PosCredit | null>(null);
  const [creditBusy, setCreditBusy] = useState(false);
  const [creditError, setCreditError] = useState<string | null>(null);
  const [showSettledCredits, setShowSettledCredits] = useState(false);

  const settledPosCredits = useMemo(
    () => posCredits.filter((c) => c.status === "Paid" && c.totalAmount > 0),
    [posCredits]
  );

  const handleCollectCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingCredit) return;
    const amt = parseFloat(collectCreditForm.amount) || 0;
    if (amt <= 0) return;
    setCreditBusy(true);
    setCreditError(null);
    try {
      await collectPosCreditPayment({
        id: collectingCredit.id,
        amount: amt,
        paymentMethod: collectCreditForm.paymentMethod,
        date: collectCreditForm.date || todayIso,
        paidBy: collectCreditForm.paidBy.trim() || undefined,
        reference: collectCreditForm.reference.trim() || undefined,
        note: collectCreditForm.note.trim() || undefined,
      });
      setCollectingCredit(null);
    } catch (err: unknown) {
      setCreditError(err instanceof Error ? err.message : "Failed to record collection.");
    } finally {
      setCreditBusy(false);
    }
  };

  const handleSplitCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!splittingCredit) return;
    const amt = parseFloat(splitCreditForm.amount) || 0;
    if (!splitCreditForm.customerName.trim() || amt <= 0) return;
    setCreditBusy(true);
    setCreditError(null);
    try {
      await splitPosCredit({
        parentId: splittingCredit.id,
        customerName: splitCreditForm.customerName.trim(),
        phone: splitCreditForm.phone.trim() || undefined,
        roomNumber: splitCreditForm.roomNumber.trim() || undefined,
        amount: amt,
        notes: splitCreditForm.notes.trim() || undefined,
      });
      setSplittingCredit(null);
    } catch (err: unknown) {
      setCreditError(err instanceof Error ? err.message : "Failed to assign debtor.");
    } finally {
      setCreditBusy(false);
    }
  };

  const handleAddCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(addCreditForm.amount) || 0;
    if (!addCreditForm.customerName.trim() || amt <= 0) return;
    setCreditBusy(true);
    setCreditError(null);
    try {
      await addPosCredit({
        customerName: addCreditForm.customerName.trim(),
        phone: addCreditForm.phone.trim() || undefined,
        roomNumber: addCreditForm.roomNumber.trim() || undefined,
        totalAmount: amt,
        date: addCreditForm.date || todayIso,
        notes: addCreditForm.notes.trim() || undefined,
      });
      setShowAddCreditModal(false);
      setAddCreditForm({
        customerName: "",
        phone: "",
        roomNumber: "",
        amount: "",
        date: todayIso,
        notes: "",
      });
    } catch (err: unknown) {
      setCreditError(err instanceof Error ? err.message : "Failed to create POS credit.");
    } finally {
      setCreditBusy(false);
    }
  };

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
    const isPosCreditTarget = target.source === "POS Credit (IDENI)";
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
      department: isPosCreditTarget ? "Dining & Bar" : "Bill Settlement",
      date: settleDate,
      reason: applyBillForm.note.trim() || `Applied credit to ${target.source} ${target.reference}`,
      targetType: isPosCreditTarget ? undefined : targetType,
      targetId: rawTargetId,
      targetLabel: `${target.source} ${target.reference} (${target.guestOrClient})`,
    });

    // 2. Apply credit directly onto the open bill (reduces AR; zero duplicate cash in accountingEngine!)
    if (isPosCreditTarget && target.posCreditId) {
      await collectPosCreditPayment({
        id: target.posCreditId,
        amount: applied,
        paymentMethod: "ADVANCE_CREDIT",
        date: settleDate,
        paidBy: applyingAdvance.guestName,
        reference: `ADV-${applyingAdvance.id}`,
        note: applyBillForm.note.trim() || `Settled from Customer Advance ${applyingAdvance.id}`,
      });
    } else if (targetType === "booking") {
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

  // Filtered Ledger rows (computed only when Ledger tab is active to save mobile CPU)
  const filteredLedgerRows = useMemo(() => {
    if (activeTab !== "ledger") return [];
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
  }, [activeTab, ledger, ledgerSearch, ledgerStreamFilter]);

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

  // Max bar reference for Overview collected revenue chart
  const maxStreamValue = Math.max(
    cash.roomCash,
    cash.diningPosCash,
    cash.saunaCash,
    cash.conferenceCash,
    cash.invoiceReceiptsCash,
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
    { key: "overview", label: isRw ? "Incamake" : "Overview", icon: PieChart },
    {
      key: "reconciliation",
      label: isRw ? "Ibarura" : "Reconcile",
      icon: isSelectedDateLocked ? Lock : ShieldCheck,
      badge: isSelectedDateLocked ? (isRw ? "Locked" : "Closed") : undefined,
      badgeTone: "green",
    },
    { key: "ledger", label: isRw ? "Igitabo" : "Ledger", icon: FileSpreadsheet },
    {
      key: "receivables",
      label: isRw ? "Imyenda" : "Receivables",
      icon: ReceiptIcon,
      badge: receivables.items.length > 0 ? String(receivables.items.length) : undefined,
      badgeTone: receivables.overdueReceivables > 0 ? "red" : "gold",
    },
    {
      key: "advances",
      label: isRw ? "Avanse" : "Advances",
      icon: Wallet,
      badge:
        advances.activeDirectCount > 0
          ? String(advances.activeDirectCount)
          : undefined,
      badgeTone: "gold",
    },
    { key: "pnl", label: isRw ? "P&L & VAT" : "P&L & Tax", icon: Landmark },
  ];

  const criticalAlertCount = auditAlerts.filter((a) => a.severity === "critical").length;

  return (
    <>
      <div className="max-w-7xl mx-auto space-y-5 print:hidden">
        {/* ── Clean Compact Header ───────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-gray-100">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-heading font-black text-black tracking-tight">
                {d.hubTitle || (isRw ? "Imari n'Ibaruramari" : "Finance & Accounting")}
              </h1>
              {isSelectedDateLocked ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                  <Lock size={11} /> {isRw ? "Yafunzwe" : "Day Closed"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-bold">
                  <Unlock size={11} /> {isRw ? "Irafunguye" : "Open Day"}
                </span>
              )}
              {auditAlerts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAlerts((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black transition-colors cursor-pointer border ${
                    criticalAlertCount > 0
                      ? "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                      : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  {criticalAlertCount > 0 ? <ShieldAlert size={12} /> : <AlertTriangle size={12} />}
                  <span>
                    {auditAlerts.length} {auditAlerts.length === 1 ? "Alert" : "Alerts"}
                  </span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5 font-semibold text-gray-700">
                <CalendarDays size={13} className="text-gold" />
                {range.label}
              </span>
              <span className="text-gray-300">·</span>
              <span>{range.shortRange}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5 w-full lg:w-auto lg:justify-end">
            <ReportDateFilterBar
              period={period}
              onPeriodChange={setPeriod}
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              lang={lang}
              compact
              align="right"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowAddAdvanceModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-black hover:bg-gold hover:text-black text-white rounded-xl font-bold text-xs transition-colors cursor-pointer"
                title="Receive Customer Advance"
              >
                <Wallet size={14} /> {isRw ? "+ Avanse" : "+ Advance"}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                title="Export Excel CSV"
              >
                <Download size={14} /> CSV
              </button>
              <button
                type="button"
                onClick={handlePrintStatement}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                title="Print Financial Statement"
              >
                <Printer size={14} /> {isRw ? "Sohora" : "Print"}
              </button>
            </div>
          </div>
        </div>

        {/* ── Collapsible Audit Alerts Drawer (Hidden by default to keep workspace clean) ── */}
        {showAlerts && auditAlerts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-gray-50/70 p-3 rounded-2xl border border-gray-200">
            {auditAlerts.map((alert) => {
              const styles =
                alert.severity === "critical"
                  ? "bg-white border-red-200 text-red-900"
                  : alert.severity === "warning"
                  ? "bg-white border-amber-200 text-amber-900"
                  : "bg-white border-blue-200 text-blue-900";
              const Icon =
                alert.severity === "critical"
                  ? ShieldAlert
                  : alert.severity === "warning"
                  ? AlertTriangle
                  : Info;
              return (
                <div
                  key={alert.id}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${styles}`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <Icon size={15} className="shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-black">{alert.title}</p>
                      <p className="text-[11px] opacity-80 mt-0.5">{alert.detail}</p>
                    </div>
                  </div>
                  {alert.actionTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab(alert.actionTab!);
                        setShowAlerts(false);
                      }}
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

        {/* ── Single-Row Navigation Tabs + Contextual Ribbon ─────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-200 pb-2.5">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-black text-gold shadow-xs"
                      : "text-gray-600 hover:bg-gray-100 hover:text-black"
                  }`}
                >
                  <Icon size={14} />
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
                          : "bg-gray-200 text-gray-800"
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Slim 1-line summary when on secondary tabs (visible on mobile & desktop!) */}
          {activeTab !== "overview" && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-xs tabular-nums bg-gray-50 border border-gray-200/80 rounded-xl px-3 py-1.5 shrink-0">
              <span className="text-gray-500">
                {isRw ? "Inyungu" : "Revenues"}: <strong className="text-black">RWF {collectedRevenues.toLocaleString()}</strong>
              </span>
              <span className="text-gray-300">|</span>
              <span className="text-gray-500">
                {isRw ? "Ibyasohotse" : "Expenses"}: <strong className="text-red-600">RWF {cash.totalExpenses.toLocaleString()}</strong>
              </span>
              <span className="text-gray-300">|</span>
              <span className="text-gray-500">
                {isRw ? "Inyungu Isigara" : "Net Profit"}: <strong className={collectedNetProfit >= 0 ? "text-emerald-700" : "text-red-600"}>RWF {collectedNetProfit.toLocaleString()}</strong>
              </span>
            </div>
          )}
        </div>

        {/* ═══════════════════════════════════════════════════════════════ */}
        {/* TAB 1: EXECUTIVE OVERVIEW & REVENUE MIX                         */}
        {/* ═══════════════════════════════════════════════════════════════ */}
        {activeTab === "overview" && (
          <div className="space-y-5">
            {/* Clean 3-Card Deck: Revenues (Collected), Expenses, Net Profit */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Revenues (Collected Money Only — Includes Bookings, No Advances) */}
              <div className="bg-black text-white p-5 rounded-2xl border border-black shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] text-gold font-bold uppercase tracking-wider">
                    {isRw ? "Amafaranga Yinjiye (Revenues)" : "Revenues"}
                  </span>
                  <DeltaPill pct={collectedRevenuesPctChange} />
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                  RWF {collectedRevenues.toLocaleString()}
                </h2>
                <p className="text-[11px] text-gray-400 mt-2">
                  Bookings <strong className="text-white">{cash.roomCash.toLocaleString()}</strong> · POS{" "}
                  <strong className="text-white">{cash.diningPosCash.toLocaleString()}</strong>
                  {cash.saunaCash + cash.conferenceCash + cash.invoiceReceiptsCash + cash.otherRevenueCash > 0 && (
                    <>
                      {" "}· Other{" "}
                      <strong className="text-white">
                        {(cash.saunaCash + cash.conferenceCash + cash.invoiceReceiptsCash + cash.otherRevenueCash).toLocaleString()}
                      </strong>
                    </>
                  )}
                </p>
              </div>

              {/* 2. Expenses */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] text-gray-500 font-bold uppercase tracking-wider">
                    {isRw ? "Ibyasohotse (Expenses)" : "Expenses"}
                  </span>
                  <DeltaPill pct={comparison.deltas.totalExpenses.pctChange} invertGood />
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-red-600 tabular-nums">
                  -RWF {cash.totalExpenses.toLocaleString()}
                </h2>
                <p className="text-[11px] text-gray-500 mt-2">
                  {ledger.expenseEntries.length} expense voucher{ledger.expenseEntries.length === 1 ? "" : "s"}
                </p>
              </div>

              {/* 3. Net Profit */}
              <div className="bg-white p-5 rounded-2xl border-2 border-gold/80 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] text-amber-800 font-bold uppercase tracking-wider">
                    {isRw ? "Inyungu Isigara (Net Profit)" : "Net Profit"}
                  </span>
                  <DeltaPill pct={collectedNetProfitPctChange} />
                </div>
                <h2
                  className={`text-2xl sm:text-3xl font-black tabular-nums ${
                    collectedNetProfit >= 0 ? "text-black" : "text-red-600"
                  }`}
                >
                  RWF {collectedNetProfit.toLocaleString()}
                </h2>
                <p className="text-[11px] text-gray-600 mt-2 font-medium">
                  {collectedMarginPct}% profit margin (Revenues minus Expenses)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Collected Revenue Breakdown */}
              <div className="lg:col-span-2 bg-white rounded-3xl border-2 border-gray-100 p-5 sm:p-8 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                  <div>
                    <h2 className="text-xl font-black text-black">
                      {isRw ? "Inkomoko y'Amafaranga Yinjiye" : "Collected Revenue Breakdown"}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Actual money collected by department (excludes unearned customer advances)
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
                    label="Room Bookings"
                    subtext={`${ledger.bookingRows.length} paid booking(s)`}
                    cashValue={cash.roomCash}
                    maxVal={maxStreamValue}
                    color="bg-gold"
                  />
                  <StreamBar
                    label="Dining & Bar (SimbaPOS)"
                    subtext={`${ledger.posRows.length} POS report(s)`}
                    cashValue={cash.diningPosCash}
                    maxVal={maxStreamValue}
                    color="bg-orange-500"
                  />
                  <StreamBar
                    label="Sauna & Wellness"
                    subtext={`${ledger.saunaRows.length} session(s)`}
                    cashValue={cash.saunaCash}
                    maxVal={maxStreamValue}
                    color="bg-amber-500"
                  />
                  <StreamBar
                    label="Conference & Events"
                    subtext={`${ledger.conferenceRows.length} event(s)`}
                    cashValue={cash.conferenceCash}
                    maxVal={maxStreamValue}
                    color="bg-purple-500"
                  />
                  <StreamBar
                    label="Official Invoices & Receipts"
                    subtext={`${ledger.receiptRows.length} receipt(s)`}
                    cashValue={cash.invoiceReceiptsCash}
                    maxVal={maxStreamValue}
                    color="bg-teal-500"
                  />
                  <StreamBar
                    label="Other Operating Revenue"
                    subtext={`${ledger.otherRevenueRows.length} entry(ies)`}
                    cashValue={cash.otherRevenueCash}
                    maxVal={maxStreamValue}
                    color="bg-emerald-500"
                  />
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
                {/* Mobile Stacked Channel Inputs */}
                <div className="block md:hidden space-y-3 tabular-nums">
                  {[
                    { label: "Cash Drawer (Net)", expected: dayPm["Cash"].net, field: "cash" as const, actual: previewActualCash },
                    { label: "Mobile Money (MoMo)", expected: dayPm["Mobile Money"].net, field: "momo" as const, actual: previewActualMomo },
                    { label: "Bank Transfer / Cheque", expected: dayPm["Bank Transfer"].net, field: "bank" as const, actual: previewActualBank },
                    { label: "Card Terminal", expected: dayPm["Card"].net, field: "card" as const, actual: previewActualCard },
                  ].map((row) => {
                    const rowVar = row.actual - row.expected;
                    return (
                      <div key={row.field} className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-xs text-black">{row.label}</span>
                          <span className="text-[11px] font-bold text-gray-500">
                            Exp: RWF {row.expected.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            inputMode="numeric"
                            disabled={isSelectedDateLocked}
                            value={currentCount[row.field]}
                            placeholder={String(row.expected)}
                            onChange={(e) => updateCountField(row.field, e.target.value)}
                            className="flex-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-white font-black text-sm text-black focus:outline-none focus:border-gold disabled:opacity-60"
                          />
                          <span
                            className={`text-xs font-black shrink-0 ${
                              rowVar === 0
                                ? "text-emerald-600"
                                : rowVar > 0
                                ? "text-blue-600"
                                : "text-red-600"
                            }`}
                          >
                            {rowVar === 0 ? "0" : `${rowVar > 0 ? "+" : ""}${rowVar.toLocaleString()}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div className="p-3.5 rounded-2xl bg-black text-white flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-gold">Total Reconciled</p>
                      <p className="text-base font-black">RWF {previewActualTotal.toLocaleString()}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-black ${
                        previewVariance === 0
                          ? "bg-emerald-500 text-white"
                          : "bg-red-500 text-white"
                      }`}
                    >
                      {previewVariance === 0
                        ? "Exact Match"
                        : `${previewVariance > 0 ? "+" : ""}${previewVariance.toLocaleString()}`}
                    </span>
                  </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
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
                                inputMode="numeric"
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

            {/* Settled POS Credits (IDENI) Audit History */}
            {settledPosCredits.length > 0 && (
              <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => setShowSettledCredits((v) => !v)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-sm font-black text-black">
                      Settled POS Credits / IDENI ({settledPosCredits.length})
                    </h4>
                    <p className="text-xs text-gray-500">
                      Fully collected bar &amp; restaurant credits with payment dates and channels
                    </p>
                  </div>
                  <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                    {showSettledCredits ? "Hide" : "View History"}
                  </span>
                </button>
                {showSettledCredits && (
                  <div className="border-t border-gray-100 divide-y divide-gray-100">
                    {settledPosCredits.map((c) => (
                      <div key={c.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold text-black">
                            {c.customerName}
                            <span className="ml-2 font-mono text-[10px] text-gray-400">{c.id}</span>
                          </p>
                          <p className="text-[11px] text-gray-500">
                            Credit Date: {c.date} · {c.payments.length} payment(s) collected
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-emerald-700 tabular-nums">
                            RWF {c.paidAmount.toLocaleString()} Collected
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreditHistoryTarget(c)}
                            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-black font-bold text-[11px] cursor-pointer"
                          >
                            View Log
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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
                        inputMode="numeric"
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
                        inputMode="numeric"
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

              {/* Mobile Ledger Card View (Paginated for 60fps on phones) */}
              <div className="block md:hidden divide-y divide-gray-100">
                {filteredLedgerRows.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-gray-400">
                    No ledger entries match the current filter.
                  </p>
                ) : (
                  filteredLedgerRows.slice(0, ledgerVisibleCount).map((row) => {
                    const rowLocked = closedDateSet.has(row.date);
                    return (
                      <div key={row.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                                row.kind === "expense"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-gray-100 text-gray-800"
                              }`}
                            >
                              {row.stream}
                            </span>
                            <span className="text-[10px] font-bold text-gray-400 tabular-nums">{row.date}</span>
                            <span className="text-[10px] font-semibold text-gray-500">· {row.method}</span>
                          </div>
                          <p className="text-xs font-bold text-gray-900 leading-snug">{row.description}</p>
                          <p className="text-[10px] font-mono text-gray-400 truncate">
                            {row.reference}{row.recordedBy ? ` · ${row.recordedBy}` : ""}
                          </p>
                        </div>
                        <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                          <span
                            className={`text-sm font-black tabular-nums ${
                              row.amount >= 0 ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {row.amount >= 0 ? "+" : "-"}RWF {Math.abs(row.amount).toLocaleString()}
                          </span>
                          {row.deletableType && !rowLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                if (row.deletableType === "expense") deleteExpense(row.rawId);
                                if (row.deletableType === "other") deleteOtherRevenue(row.rawId);
                              }}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              aria-label="Delete entry"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto max-h-[500px] overflow-y-auto">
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
                      filteredLedgerRows.slice(0, ledgerVisibleCount).map((row) => {
                        const rowLocked = closedDateSet.has(row.date);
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

              {filteredLedgerRows.length > ledgerVisibleCount && (
                <div className="p-3 border-t border-gray-100 bg-gray-50/50 text-center">
                  <button
                    type="button"
                    onClick={() => setLedgerVisibleCount((c) => c + 25)}
                    className="px-4 py-2 rounded-xl bg-white border border-gray-300 hover:border-black text-xs font-bold text-black cursor-pointer"
                  >
                    Load more ({filteredLedgerRows.length - ledgerVisibleCount} remaining)
                  </button>
                </div>
              )}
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

            {/* AR Aging Buckets (Clean unified bar) */}
            <div className="bg-white border border-gray-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-gray-100 overflow-hidden">
              {([
                { key: "current" as AgingBucket, label: "Current", numClass: "text-black" },
                { key: "1-30" as AgingBucket, label: "1–30 Days Overdue", numClass: "text-amber-600" },
                { key: "31-60" as AgingBucket, label: "31–60 Days Overdue", numClass: "text-orange-600" },
                { key: "60+" as AgingBucket, label: "60+ Days Critical", numClass: "text-red-600" },
              ]).map((b) => {
                const stats = receivables.byBucket[b.key];
                const selected = arBucketFilter === b.key;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setArBucketFilter(selected ? "ALL" : b.key)}
                    className={`text-left p-4 transition-colors cursor-pointer ${
                      selected ? "bg-amber-50/70 ring-inset ring-2 ring-black" : "hover:bg-gray-50"
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{b.label}</p>
                    <p className={`text-xl font-black mt-0.5 tabular-nums ${b.numClass}`}>
                      RWF {stats.amount.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-medium text-gray-500 mt-0.5">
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
                <div className="flex flex-wrap items-center gap-2">
                  {(["ALL", "POS Credit (IDENI)", "Room Booking", "Invoice", "Conference", "Sauna"] as const).map((src) => {
                    const srcCount =
                      src === "ALL"
                        ? receivables.items.length
                        : receivables.bySource[src]?.count || 0;
                    return (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setArSourceFilter(src)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                          arSourceFilter === src
                            ? "bg-black text-gold"
                            : src === "POS Credit (IDENI)" && srcCount > 0
                            ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                            : "bg-gray-100 text-gray-600 hover:text-black"
                        }`}
                      >
                        {src === "ALL" ? "All Sources" : src}
                        {srcCount > 0 ? ` (${srcCount})` : ""}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setCreditError(null);
                      setShowAddCreditModal(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black transition-colors cursor-pointer"
                  >
                    <Plus size={13} /> Record Credit
                  </button>
                </div>
              </div>

              {/* Mobile Receivables Cards */}
              <div className="block md:hidden divide-y divide-gray-100 tabular-nums">
                {filteredReceivables.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-gray-400">
                    <CheckCircle2 size={22} className="mx-auto text-emerald-500 mb-1.5" />
                    No outstanding balances match this filter.
                  </div>
                ) : (
                  filteredReceivables.map((item: ReceivableItem) => (
                    <div key={item.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="px-2 py-0.5 rounded-md bg-gray-100 font-bold text-[10px] text-gray-800">
                              {item.source}
                            </span>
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
                          </div>
                          <p className="text-sm font-black text-gray-900 truncate">{item.guestOrClient}</p>
                          <p className="text-[11px] font-mono text-gray-400">
                            {item.reference} · Due {item.dueDate}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-black text-red-600">RWF {item.balanceDue.toLocaleString()}</p>
                          <p className="text-[10px] text-gray-400">of {item.totalAmount.toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        {item.source === "POS Credit (IDENI)" && item.posCreditId ? (
                          (() => {
                            const creditObj = posCredits.find((c) => c.id === item.posCreditId);
                            if (!creditObj) return null;
                            return (
                              <>
                                {creditObj.source === "pos_work_period" && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCreditError(null);
                                      setSplittingCredit(creditObj);
                                      setSplitCreditForm({
                                        customerName: "",
                                        phone: "",
                                        roomNumber: "",
                                        amount: "",
                                        notes: "",
                                      });
                                    }}
                                    className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs cursor-pointer"
                                  >
                                    Assign Guest
                                  </button>
                                )}
                                {creditObj.payments.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setCreditHistoryTarget(creditObj)}
                                    className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-black font-bold text-xs cursor-pointer"
                                  >
                                    History ({creditObj.payments.length})
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCreditError(null);
                                    setCollectingCredit(creditObj);
                                    setCollectCreditForm({
                                      amount: String(creditObj.balanceDue),
                                      paymentMethod: "Cash",
                                      date: todayIso,
                                      paidBy:
                                        creditObj.source === "pos_work_period" ? "" : creditObj.customerName,
                                      reference: "",
                                      note: "",
                                    });
                                  }}
                                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer"
                                >
                                  Collect Payment
                                </button>
                              </>
                            );
                          })()
                        ) : (
                          <Link
                            href={
                              item.source === "Invoice"
                                ? `/${lang}/dashboard/invoices`
                                : `/${lang}/dashboard/bookings`
                            }
                            className="px-3.5 py-2 rounded-xl bg-black hover:bg-gold hover:text-black text-white font-bold text-xs transition-colors"
                          >
                            Settle Account →
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Receivables Table */}
              <div className="hidden md:block overflow-x-auto">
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
                            {item.source === "POS Credit (IDENI)" && item.posCreditId ? (
                              (() => {
                                const creditObj = posCredits.find((c) => c.id === item.posCreditId);
                                if (!creditObj) return null;
                                return (
                                  <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                                    {creditObj.source === "pos_work_period" && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCreditError(null);
                                          setSplittingCredit(creditObj);
                                          setSplitCreditForm({
                                            customerName: "",
                                            phone: "",
                                            roomNumber: "",
                                            amount: "",
                                            notes: "",
                                          });
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px] cursor-pointer"
                                        title="Assign part or all of this IDENI batch to a named guest"
                                      >
                                        Assign Guest
                                      </button>
                                    )}
                                    {creditObj.payments.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setCreditHistoryTarget(creditObj)}
                                        className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-[11px] cursor-pointer"
                                      >
                                        Log ({creditObj.payments.length})
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCreditError(null);
                                        setCollectingCredit(creditObj);
                                        setCollectCreditForm({
                                          amount: String(creditObj.balanceDue),
                                          paymentMethod: "Cash",
                                          date: todayIso,
                                          paidBy:
                                            creditObj.source === "pos_work_period" ? "" : creditObj.customerName,
                                          reference: "",
                                          note: "",
                                        });
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] cursor-pointer"
                                    >
                                      Collect →
                                    </button>
                                  </div>
                                );
                              })()
                            ) : (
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
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Settled POS Credits (IDENI) Audit History */}
            {settledPosCredits.length > 0 && (
              <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => setShowSettledCredits((v) => !v)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-sm font-black text-black">
                      Settled POS Credits / IDENI ({settledPosCredits.length})
                    </h4>
                    <p className="text-xs text-gray-500">
                      Fully collected bar &amp; restaurant credits with payment dates and channels
                    </p>
                  </div>
                  <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                    {showSettledCredits ? "Hide" : "View History"}
                  </span>
                </button>
                {showSettledCredits && (
                  <div className="border-t border-gray-100 divide-y divide-gray-100">
                    {settledPosCredits.map((c) => (
                      <div key={c.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold text-black">
                            {c.customerName}
                            <span className="ml-2 font-mono text-[10px] text-gray-400">{c.id}</span>
                          </p>
                          <p className="text-[11px] text-gray-500">
                            Credit Date: {c.date} · {c.payments.length} payment(s) collected
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-emerald-700 tabular-nums">
                            RWF {c.paidAmount.toLocaleString()} Collected
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreditHistoryTarget(c)}
                            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-black font-bold text-[11px] cursor-pointer"
                          >
                            View Log
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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

              {/* Mobile Advances Cards */}
              <div className="block md:hidden divide-y divide-gray-100 tabular-nums">
                {visibleAdvances.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-gray-400">
                    No customer deposit folios match this filter.
                  </p>
                ) : (
                  visibleAdvances.map((adv, idx) => {
                    const refunded = adv.refundedAmount || 0;
                    const remaining =
                      adv.balanceRemaining !== undefined
                        ? adv.balanceRemaining
                        : Math.max(0, adv.totalAmount - adv.consumedAmount - refunded);
                    const ageDays = Math.max(0, diffDaysIso(adv.depositDate, todayIso));
                    return (
                      <div key={`m-adv-${adv.id}-${idx}`} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-black text-gray-900 truncate">{adv.guestName}</p>
                            <p className="text-[11px] text-gray-500">
                              {adv.depositDate} ({ageDays}d) · {adv.paymentMethod}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-base font-black text-amber-700">RWF {remaining.toLocaleString()}</p>
                            <p className="text-[10px] text-gray-400">
                              of {adv.totalAmount.toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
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
                                className="flex-1 py-2 px-2.5 bg-black text-white rounded-xl text-xs font-bold cursor-pointer"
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
                                  className="flex-1 py-2 px-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold cursor-pointer"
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
                                className="py-2 px-3 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs font-bold cursor-pointer"
                              >
                                Refund
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setStatementAdvanceId(adv.id)}
                            className="py-2 px-3 bg-gray-100 text-gray-800 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <FileText size={12} /> Statement
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Advances Table */}
              <div className="hidden md:block overflow-x-auto">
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

            {/* Settled POS Credits (IDENI) Audit History */}
            {settledPosCredits.length > 0 && (
              <div className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => setShowSettledCredits((v) => !v)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div>
                    <h4 className="text-sm font-black text-black">
                      Settled POS Credits / IDENI ({settledPosCredits.length})
                    </h4>
                    <p className="text-xs text-gray-500">
                      Fully collected bar &amp; restaurant credits with payment dates and channels
                    </p>
                  </div>
                  <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                    {showSettledCredits ? "Hide" : "View History"}
                  </span>
                </button>
                {showSettledCredits && (
                  <div className="border-t border-gray-100 divide-y divide-gray-100">
                    {settledPosCredits.map((c) => (
                      <div key={c.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold text-black">
                            {c.customerName}
                            <span className="ml-2 font-mono text-[10px] text-gray-400">{c.id}</span>
                          </p>
                          <p className="text-[11px] text-gray-500">
                            Credit Date: {c.date} · {c.payments.length} payment(s) collected
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-emerald-700 tabular-nums">
                            RWF {c.paidAmount.toLocaleString()} Collected
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreditHistoryTarget(c)}
                            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-black font-bold text-[11px] cursor-pointer"
                          >
                            View Log
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative"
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
          </div>
        </div>
      )}

      {/* Modal: Consume Advance for Direct Service (Recognizes USALI Earned Revenue) */}
      {consumingAdvance && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative"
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
          </div>
        </div>
      )}

      {/* Modal: Apply Advance Credit to Open Unpaid Bill (AR Settlement, Zero Cash Double-Count) */}
      {applyingAdvance && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-2xl relative"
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
          </div>
        </div>
      )}

      {/* Modal: Guest Advance Folio Statement & Printable Receipt */}
      {statementAdvance && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-2xl max-h-[90dvh] overflow-y-auto shadow-2xl relative"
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
          </div>
        </div>
      )}

      {/* Modal: Audited Refund Deposit */}
      {refundingAdvance && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative"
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
          </div>
        </div>
      )}

      {/* Modal: Reopen Closed Business Day */}
      {showReopenModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative"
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
          </div>
        </div>
      )}

      {/* Modal: Verify Exact Paid Amount on Partially Paid Sauna/Conference */}
      {verifyPartialTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative"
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
          </div>
        </div>
      )}

      {/* Modal: Collect Payment on POS Credit (IDENI) */}
      {collectingCredit && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative">
            <button
              type="button"
              onClick={() => setCollectingCredit(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="text-xl font-black text-black mb-1">Collect POS Credit (IDENI)</h3>
            <p className="text-xs text-gray-500 mb-4">
              {collectingCredit.customerName} ({collectingCredit.id}) · Remaining Balance:{" "}
              <strong className="text-red-600">RWF {collectingCredit.balanceDue.toLocaleString()}</strong>
            </p>
            {creditError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {creditError}
              </div>
            )}
            <form onSubmit={handleCollectCreditSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Amount Collected (RWF) *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    max={collectingCredit.balanceDue}
                    value={collectCreditForm.amount}
                    onChange={(e) => setCollectCreditForm({ ...collectCreditForm, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-black focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={collectCreditForm.paymentMethod}
                    onChange={(e) => setCollectCreditForm({ ...collectCreditForm, paymentMethod: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-bold text-black focus:outline-none focus:border-gold"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Mobile Money">Mobile Money (MoMo / CODE)</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Collection Date *
                  </label>
                  <input
                    required
                    type="date"
                    max={todayIso}
                    value={collectCreditForm.date}
                    onChange={(e) => setCollectCreditForm({ ...collectCreditForm, date: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-bold text-black focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Paid By (Guest Name)
                  </label>
                  <input
                    type="text"
                    value={collectCreditForm.paidBy}
                    onChange={(e) => setCollectCreditForm({ ...collectCreditForm, paidBy: e.target.value })}
                    placeholder="e.g. Jean Paul"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-semibold text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Receipt / MoMo Ref
                  </label>
                  <input
                    type="text"
                    value={collectCreditForm.reference}
                    onChange={(e) => setCollectCreditForm({ ...collectCreditForm, reference: e.target.value })}
                    placeholder="Optional ref #"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Note
                  </label>
                  <input
                    type="text"
                    value={collectCreditForm.note}
                    onChange={(e) => setCollectCreditForm({ ...collectCreditForm, note: e.target.value })}
                    placeholder="e.g. Bar tab settled"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 font-medium">
                Collected cash/MoMo will automatically post to {collectCreditForm.date || todayIso}&apos;s Cash Flow &amp; Night Audit without double-counting earned POS revenue.
              </p>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setCollectingCredit(null)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creditBusy}
                  className="flex-1 py-2.5 rounded-xl font-black bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                >
                  {creditBusy ? "Saving..." : "Confirm Collection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign / Split Named Guest from Daily SimbaPOS IDENI Batch */}
      {splittingCredit && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative">
            <button
              type="button"
              onClick={() => setSplittingCredit(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="text-xl font-black text-black mb-1">Assign Guest to POS Credit</h3>
            <p className="text-xs text-gray-500 mb-4">
              Split part or all of <strong>{splittingCredit.id}</strong> (Unassigned:{" "}
              <strong>RWF {splittingCredit.balanceDue.toLocaleString()}</strong>) to a named customer for individual follow-up. Total credit stays unchanged.
            </p>
            {creditError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {creditError}
              </div>
            )}
            <form onSubmit={handleSplitCreditSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Customer / Guest Name *
                </label>
                <input
                  required
                  type="text"
                  value={splitCreditForm.customerName}
                  onChange={(e) => setSplitCreditForm({ ...splitCreditForm, customerName: e.target.value })}
                  placeholder="e.g. Eric Niyonsenga"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-bold text-black focus:outline-none focus:border-gold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Amount Owed (RWF) *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    max={splittingCredit.balanceDue}
                    value={splitCreditForm.amount}
                    onChange={(e) => setSplitCreditForm({ ...splitCreditForm, amount: e.target.value })}
                    placeholder={String(splittingCredit.balanceDue)}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-black focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    value={splitCreditForm.phone}
                    onChange={(e) => setSplitCreditForm({ ...splitCreditForm, phone: e.target.value })}
                    placeholder="+250 78..."
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Room # (Optional)
                  </label>
                  <input
                    type="text"
                    value={splitCreditForm.roomNumber}
                    onChange={(e) => setSplitCreditForm({ ...splitCreditForm, roomNumber: e.target.value })}
                    placeholder="e.g. Room 204"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={splitCreditForm.notes}
                    onChange={(e) => setSplitCreditForm({ ...splitCreditForm, notes: e.target.value })}
                    placeholder="e.g. Dinner & drinks"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSplittingCredit(null)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creditBusy}
                  className="flex-1 py-2.5 rounded-xl font-black bg-black hover:bg-gold hover:text-black text-white cursor-pointer disabled:opacity-50"
                >
                  {creditBusy ? "Assigning..." : "Assign Debtor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Manual POS / Bar Credit */}
      {showAddCreditModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowAddCreditModal(false)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="text-xl font-black text-black mb-1">Record Customer Credit (IDENI)</h3>
            <p className="text-xs text-gray-500 mb-4">
              Log a customer credit outside the SimbaPOS Work Period upload so the Accountant can follow up and collect it.
            </p>
            {creditError && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {creditError}
              </div>
            )}
            <form onSubmit={handleAddCreditSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Customer / Guest Name *
                </label>
                <input
                  required
                  type="text"
                  value={addCreditForm.customerName}
                  onChange={(e) => setAddCreditForm({ ...addCreditForm, customerName: e.target.value })}
                  placeholder="Full name or company"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-bold text-black focus:outline-none focus:border-gold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Credit Amount (RWF) *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={addCreditForm.amount}
                    onChange={(e) => setAddCreditForm({ ...addCreditForm, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 font-black text-black focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Date *
                  </label>
                  <input
                    required
                    type="date"
                    max={todayIso}
                    value={addCreditForm.date}
                    onChange={(e) => setAddCreditForm({ ...addCreditForm, date: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-bold text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={addCreditForm.phone}
                    onChange={(e) => setAddCreditForm({ ...addCreditForm, phone: e.target.value })}
                    placeholder="+250..."
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                    Room #
                  </label>
                  <input
                    type="text"
                    value={addCreditForm.roomNumber}
                    onChange={(e) => setAddCreditForm({ ...addCreditForm, roomNumber: e.target.value })}
                    placeholder="Optional"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Description / Items Taken
                </label>
                <input
                  type="text"
                  value={addCreditForm.notes}
                  onChange={(e) => setAddCreditForm({ ...addCreditForm, notes: e.target.value })}
                  placeholder="e.g. Restaurant drinks & food on credit"
                  className="w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm text-black focus:outline-none focus:border-gold"
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddCreditModal(false)}
                  className="flex-1 py-2.5 rounded-xl font-bold border-2 border-gray-200 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creditBusy}
                  className="flex-1 py-2.5 rounded-xl font-black bg-black hover:bg-gold hover:text-black text-white cursor-pointer disabled:opacity-50"
                >
                  {creditBusy ? "Saving..." : "Save Credit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: POS Credit Collection Log */}
      {creditHistoryTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 print:hidden">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-2xl relative">
            <button
              type="button"
              onClick={() => setCreditHistoryTarget(null)}
              className="absolute top-5 right-5 p-2 text-gray-400 hover:text-black rounded-full cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="text-xl font-black text-black mb-1">POS Credit Collection History</h3>
            <p className="text-xs text-gray-500 mb-4">
              {creditHistoryTarget.customerName} ({creditHistoryTarget.id}) · Total: RWF{" "}
              {creditHistoryTarget.totalAmount.toLocaleString()} · Paid: RWF{" "}
              {creditHistoryTarget.paidAmount.toLocaleString()} · Balance: RWF{" "}
              {creditHistoryTarget.balanceDue.toLocaleString()}
            </p>
            <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl overflow-hidden">
              {creditHistoryTarget.payments.length === 0 ? (
                <p className="p-6 text-center text-xs text-gray-400">No collections recorded yet.</p>
              ) : (
                creditHistoryTarget.payments.map((p) => (
                  <div key={p.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-black">
                        {p.paidBy || creditHistoryTarget.customerName}
                        <span className="ml-2 px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-bold">
                          {p.paymentMethod}
                        </span>
                      </p>
                      <p className="text-[11px] text-gray-500">
                        {p.date}
                        {p.reference ? ` · Ref: ${p.reference}` : ""}
                        {p.note ? ` · ${p.note}` : ""}
                        {p.recordedBy ? ` · by ${p.recordedBy}` : ""}
                      </p>
                    </div>
                    <span className="font-black text-emerald-700 tabular-nums shrink-0">
                      +RWF {p.amount.toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Official Print-Only Executive Financial Statement (Lazy-Mounted!) ── */}
      {isPrinting && (
        <FinancePrintReport
          snapshot={snapshot}
          preparedBy={currentUser?.displayName || currentUser?.email}
          preparedRole={currentUser?.role}
          dayClosure={activeClosure}
        />
      )}
    </>
  );
}
