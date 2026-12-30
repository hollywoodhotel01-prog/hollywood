"use client";

import { useHotel } from "@/context/HotelContext";
import { useFinance } from "@/context/FinanceContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  getBookingCollectedAmount,
  getEventCollectedAmount,
  getSaunaCollectedAmount,
} from "@/lib/financeCalculations";
import {
  computeFinancialComparison,
  computeFinancialSnapshot,
} from "@/lib/accountingEngine";
import {
  ReportPeriod,
  extractIsoDate,
  formatReadableDate,
  getDateRangeForPeriod,
  getTodayIso,
  isDateInPeriod,
  shiftIsoDate,
} from "@/lib/dateFilters";
import ReportDateFilterBar from "@/components/ReportDateFilterBar";
import PendingBookingsHub from "@/components/PendingBookingsHub";
import CashierTodayPanel from "@/components/CashierTodayPanel";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Calendar, CheckCircle, DollarSign,
  ClipboardList, CreditCard, UserCog, ChevronLeft, ChevronRight,
  TrendingUp, TrendingDown, BarChart3, X, FileText,
  Hotel, ConciergeBell, ArrowUpRight, ArrowDownRight,
  Layers, CalendarDays, Star, Flame,
  Plus, Trash2, Key, AlertCircle, Loader2, ShieldAlert, Wallet,
} from "lucide-react";
import Link from "next/link";
import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";

export default function AdminDashboardPage() {
  const {
    bookings, inHouseGuests, roomsData, conferenceBookings, currentUser,
    expenses, otherRevenues, saunaBookings, dailySalesHistory, customerAdvances, posCredits, dayClosures,
    staffUsers, createStaffUser, deleteStaffUser,
  } = useHotel();
  const { invoices, receipts } = useFinance();
  const { lang, dict } = useLanguage();
  const d = dict.dashboard;

  // ── Staff Management Modal State ─────────────────────────────────
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<"admin" | "manager" | "cashier" | "receptionist" | "accountant">("manager");
  const [newStaffDisplayName, setNewStaffDisplayName] = useState("");
  const [staffActionLoading, setStaffActionLoading] = useState(false);
  const [staffModalError, setStaffModalError] = useState("");
  const [staffModalSuccess, setStaffModalSuccess] = useState("");

  // ── Reports Panel ────────────────────────────────────────────────
  const [showReports, setShowReports] = useState(false);
  const [reportTab, setReportTab] = useState<"daily" | "monthly" | "reception">("daily");
  const [showAuditAlerts, setShowAuditAlerts] = useState(false);

  useEffect(() => {
    if (!showReports) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowReports(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showReports]);

  // ── Date Filtering (for stats: Today by default) ──────────────────
  const today = getTodayIso();
  const [period, setPeriod] = useState<ReportPeriod>("today");
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [drawerDate, setDrawerDate] = useState<string>(() => getTodayIso());
  const activeRange = getDateRangeForPeriod(period, selectedDate, lang);

  // Bookings already settled via an official invoice receipt (prevent double-counting)
  const invoicedBookingIds = useMemo(
    () => new Set(receipts.map((r) => r.order_id).filter((id): id is string => Boolean(id))),
    [receipts]
  );

  // Shared accounting dataset (100% unified with Finance Hub & Reports)
  const accountingDataset = useMemo(
    () => ({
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
    }),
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
    ]
  );

  // Check-ins / bookings scheduled in period (for booking count KPI)
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => isDateInPeriod(b.checkIn, period, selectedDate));
  }, [bookings, period, selectedDate]);

  const filteredConfBookings = useMemo(() => {
    return conferenceBookings.filter((b) => isDateInPeriod(b.date, period, selectedDate));
  }, [conferenceBookings, period, selectedDate]);

  const filteredSaunaBookings = useMemo(() => {
    return saunaBookings.filter((s) => isDateInPeriod(s.date, period, selectedDate));
  }, [saunaBookings, period, selectedDate]);

  // ── Monthly Financial Report (Collected Operating Revenues — excludes unearned Customer Advances) ──
  const monthlyReport = useMemo(() => {
    const reportMap: Record<string, number> = {};
    const addMonth = (dateStr: string | undefined | null, amt: number) => {
      if (!amt || amt <= 0) return;
      const iso = extractIsoDate(dateStr);
      if (!iso) return;
      const month = iso.substring(0, 7);
      reportMap[month] = (reportMap[month] || 0) + amt;
    };

    // Net out advance bill settlements per target so applying an advance never double-counts cash
    const advanceSettledByBooking = new Map<string, number>();
    const advanceSettledBySauna = new Map<string, number>();
    const advanceSettledByConference = new Map<string, number>();
    (customerAdvances || []).forEach((a) => {
      (a.consumptions || []).forEach((c) => {
        if (c.mode !== "bill_settlement" || !c.targetId || (c.amount || 0) <= 0) return;
        if (c.targetType === "booking") {
          advanceSettledByBooking.set(c.targetId, (advanceSettledByBooking.get(c.targetId) || 0) + c.amount);
        } else if (c.targetType === "sauna") {
          advanceSettledBySauna.set(c.targetId, (advanceSettledBySauna.get(c.targetId) || 0) + c.amount);
        } else if (c.targetType === "conference") {
          advanceSettledByConference.set(c.targetId, (advanceSettledByConference.get(c.targetId) || 0) + c.amount);
        }
      });
    });

    bookings.forEach((b) => {
      if (invoicedBookingIds.has(b.id)) return;
      const fresh = Math.max(0, getBookingCollectedAmount(b) - (advanceSettledByBooking.get(b.id) || 0));
      addMonth(b.advanceDate || b.checkIn, fresh);
    });
    receipts.forEach((r) => {
      if (r.payment_method === "ADVANCE_CREDIT" || (r.transaction_reference || "").startsWith("ADV-SETTLE-")) return;
      addMonth(r.payment_date, r.amount_received || 0);
    });
    saunaBookings.forEach((s) => {
      const fresh = Math.max(0, getSaunaCollectedAmount(s) - (advanceSettledBySauna.get(s.id) || 0));
      addMonth(s.paymentDate || s.date, fresh);
    });
    conferenceBookings.forEach((c) => {
      const fresh = Math.max(0, getEventCollectedAmount(c) - (advanceSettledByConference.get(c.id) || 0));
      addMonth(c.paymentDate || c.date, fresh);
    });
    (dailySalesHistory || []).forEach((h) => {
      const hasWp = Boolean(h.hasWorkPeriod) || Number(h.creditAmount || 0) > 0 || h.collectedAmount !== undefined;
      const collectedPos = hasWp
        ? Math.max(0, Number(h.collectedAmount ?? Math.max(0, (h.totalSales || 0) - (h.creditAmount || 0))) || 0)
        : (h.totalSales || 0);
      addMonth(h.date, collectedPos);
    });
    (posCredits || []).forEach((c) => {
      (c.payments || []).forEach((p) => {
        if (p.paymentMethod === "ADVANCE_CREDIT") return;
        addMonth(p.date, Number(p.amount) || 0);
      });
    });
    otherRevenues.forEach((r) => {
      addMonth(r.date, r.amount || 0);
    });
    return Object.entries(reportMap)
      .map(([month, revenue]) => ({ month, revenue }))
      .sort((a, b) => b.month.localeCompare(a.month));
  }, [bookings, invoicedBookingIds, customerAdvances, posCredits, receipts, conferenceBookings, saunaBookings, dailySalesHistory, otherRevenues]);

  const maxMonthlyRevenue = Math.max(...monthlyReport.map(r => r.revenue), 1);

  const formatMonth = (yyyyMm: string) => {
    const [y, m] = yyyyMm.split('-');
    const date = new Date(parseInt(y), parseInt(m) - 1);
    return date.toLocaleString('default', { month: 'long', year: 'numeric' });
  };

  // ── Report Computations (powered by unified Accounting Engine) ────
  const thisMonth = today.substring(0, 7);

  // Drawer Daily (follows drawerDate, Today by default — excludes unearned Customer Advances)
  const dayBookings = bookings.filter((b) => extractIsoDate(b.checkIn) === drawerDate);
  const dayConferences = conferenceBookings.filter((c) => extractIsoDate(c.date) === drawerDate);
  const drawerDaySnapshot = useMemo(
    () => computeFinancialSnapshot(accountingDataset, "today", drawerDate, lang),
    [accountingDataset, drawerDate, lang]
  );
  const dayRevenue = drawerDaySnapshot.cash.collectedRevenues;
  const dayCheckouts = bookings.filter((b) => extractIsoDate(b.checkOut) === drawerDate);

  // Monthly (Current Month — excludes unearned Customer Advances)
  const monthBookings = bookings.filter((b) => (extractIsoDate(b.checkIn) || "").startsWith(thisMonth));
  const thisMonthSnapshot = useMemo(
    () => computeFinancialSnapshot(accountingDataset, "month", today, lang),
    [accountingDataset, today, lang]
  );
  const monthRevenue = thisMonthSnapshot.cash.roomCash + thisMonthSnapshot.cash.invoiceReceiptsCash;
  const monthSaunaRevenue = thisMonthSnapshot.cash.saunaCash;
  const monthConfRevenue = thisMonthSnapshot.cash.conferenceCash;
  const monthPosRevenue = thisMonthSnapshot.cash.diningPosCash;
  const monthExpenses = thisMonthSnapshot.cash.totalExpenses;
  const monthOtherRevenue = thisMonthSnapshot.cash.otherRevenueCash;
  const monthTotalRevenue = thisMonthSnapshot.cash.collectedRevenues;
  const monthProfit = thisMonthSnapshot.cash.collectedNetProfit;

  // Reception / Overall
  const totalGuests = inHouseGuests.length;
  const totalRooms = roomsData.length;
  const occupiedRooms = roomsData.filter(r => r.status === "Occupied").length;
  const availableRooms = roomsData.filter(r => r.status === "Available").length;
  const bookedRooms = roomsData.filter(r => r.status === "Booked").length;
  const maintenanceRooms = roomsData.filter(r => r.status === "Maintenance").length;
  const totalConferences = conferenceBookings.length;
  const confirmedConf = conferenceBookings.filter(b => b.status === "Confirmed" || b.status === "Completed").length;
  const pendingConf = conferenceBookings.filter(b => b.status === "Pending").length;
  const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

  // ── Unified Accounting Engine Comparison (100% identical to Finance Hub & Reports) ──
  const financeComparison = useMemo(
    () => computeFinancialComparison(accountingDataset, period, selectedDate, lang),
    [accountingDataset, period, selectedDate, lang]
  );
  const financeSnapshot = financeComparison.current;
  const prevFinanceSnapshot = financeComparison.previous;

  const pctDelta = (curr: number, prev: number): number | null => {
    if (prev === 0) return curr === 0 ? 0 : null;
    return Math.round(((curr - prev) / Math.abs(prev)) * 1000) / 10;
  };
  const revenueDeltaPct = pctDelta(
    financeSnapshot.cash.collectedRevenues,
    prevFinanceSnapshot.cash.collectedRevenues
  );
  const profitDeltaPct = pctDelta(
    financeSnapshot.cash.collectedNetProfit,
    prevFinanceSnapshot.cash.collectedNetProfit
  );

  // ── Period Collected Revenue Breakdown (Matches Finance Hub & Reports 100% — excludes unearned Customer Advances) ──
  const roomCollectedCalc = financeSnapshot.cash.roomCash;
  const receiptsCollectedCalc = financeSnapshot.cash.invoiceReceiptsCash;
  const saunaCollectedCalc = financeSnapshot.cash.saunaCash;
  const eventsCollectedCalc = financeSnapshot.cash.conferenceCash;
  const posCollectedCalc = financeSnapshot.cash.diningPosCash;
  const otherCollectedCalc = financeSnapshot.cash.otherRevenueCash;

  const totalRevenueCalc = financeSnapshot.cash.collectedRevenues;
  const totalExpensesCalc = financeSnapshot.cash.totalExpenses;
  const totalProfitCalc = financeSnapshot.cash.collectedNetProfit;
  const profitMarginPct =
    totalRevenueCalc > 0 ? Math.round((totalProfitCalc / totalRevenueCalc) * 100) : 0;
  const expenseRatioPct =
    totalRevenueCalc > 0 ? Math.round((totalExpensesCalc / totalRevenueCalc) * 100) : 0;

  const revenueStreamBreakdown = [
    { key: "rooms", label: (d as any).roomBookings || "Room Payments", amount: roomCollectedCalc, color: "bg-emerald-500", text: "text-emerald-700" },
    { key: "invoices", label: "Invoices / Receipts", amount: receiptsCollectedCalc, color: "bg-teal-500", text: "text-teal-700" },
    { key: "pos", label: "Dining & Bar (POS)", amount: posCollectedCalc, color: "bg-orange-500", text: "text-orange-700" },
    { key: "sauna", label: "Sauna & Wellness", amount: saunaCollectedCalc, color: "bg-amber-500", text: "text-amber-700" },
    { key: "events", label: "Conference & Events", amount: eventsCollectedCalc, color: "bg-purple-500", text: "text-purple-700" },
    { key: "other", label: "Other Revenues", amount: otherCollectedCalc, color: "bg-green-500", text: "text-green-700" },
  ].filter((s) => s.amount > 0);

  const collectedLineItems = financeSnapshot.ledger.inflowEntries
    .filter((row) => row.stream !== "Customer Advances")
    .map((row) => ({
      id: row.id,
      date: row.date,
      title: row.description,
      source: row.stream,
      ref: row.reference,
      method: row.paymentMethod,
      amount: row.amount,
    }));

  // Accounts Receivable — 100% unified with Finance Hub (Rooms, Invoices, Conferences, Sauna)
  const unpaidItems = financeSnapshot.receivables.items;
  const totalUnpaidBalance = financeSnapshot.receivables.totalReceivables;

  const activePeriodBookingsCount =
    filteredBookings.filter((b) => b.status !== "Cancelled").length +
    filteredConfBookings.filter((c) => c.status !== "Declined").length +
    filteredSaunaBookings.filter((s) => s.status !== "Cancelled").length;

  const revenueSourcesLine = [
    roomCollectedCalc > 0 ? `Bookings ${roomCollectedCalc.toLocaleString()}` : null,
    posCollectedCalc > 0 ? `POS ${posCollectedCalc.toLocaleString()}` : null,
    saunaCollectedCalc > 0 ? `Sauna ${saunaCollectedCalc.toLocaleString()}` : null,
    eventsCollectedCalc > 0 ? `Events ${eventsCollectedCalc.toLocaleString()}` : null,
    receiptsCollectedCalc > 0 ? `Invoices ${receiptsCollectedCalc.toLocaleString()}` : null,
    otherCollectedCalc > 0 ? `Other ${otherCollectedCalc.toLocaleString()}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const formatDeltaBadge = (pct: number | null) => {
    if (pct === null) return "New";
    if (pct === 0) return "0%";
    const capped = Math.abs(pct) > 999 ? `${pct > 0 ? "+" : "-"}999%+` : `${pct > 0 ? "+" : ""}${pct}%`;
    return capped;
  };

  const shortcuts = [
    { label: d.financeHub || "Finance & Accounting Hub", href: `/${lang}/dashboard/finance`, icon: DollarSign, desc: "Revenues, Advances, AR & Night Audit" },
    { label: d.allBookings, href: `/${lang}/dashboard/bookings`, icon: Calendar, desc: d.viewSearchReservations },
    { label: d.receptionistDesk, href: `/${lang}/dashboard/receptionist`, icon: ClipboardList, desc: d.guestCheckIn },
    { label: d.cashierPosReport, href: `/${lang}/dashboard/cashier`, icon: CreditCard, desc: d.uploadDailyReport },
  ];

  const demoStaff = [
    { roleKey: "admin", email: "admin@hollywoodhotel.rw", href: `/${lang}/dashboard` },
    { roleKey: "manager", email: "manager@hollywoodhotel.rw", href: `/${lang}/dashboard` },
    { roleKey: "cashier", email: "cashier@hollywoodhotel.rw", href: `/${lang}/dashboard/cashier` },
    { roleKey: "receptionist", email: "reception@hollywoodhotel.rw", href: `/${lang}/dashboard/receptionist` },
    { roleKey: "accountant", email: "accounts@hollywoodhotel.rw", href: `/${lang}/dashboard/finance` },
  ];

  const TABS = [
    { key: "daily", label: (d as any).daily || "Daily", icon: CalendarDays },
    { key: "monthly", label: (d as any).monthly || "Monthly", icon: BarChart3 },
    { key: "reception", label: (d as any).reception || "Reception", icon: Hotel },
  ] as const;

  return (
    <>
      <div className="mb-4 sm:mb-7 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6">
        <div>
          <h1 className="text-2xl sm:text-4xl font-heading font-black text-black leading-tight mb-1">
            {currentUser?.role === "manager"
              ? (lang === "rw" ? "Incamake y'Umuyobozi" : "Manager Overview")
              : d.adminOverview}
          </h1>
          <p className="text-gray-500 font-medium text-xs sm:text-base">{d.welcomeBack}. {d.fullControl}</p>
        </div>

        {/* Period Filter + Reports Button */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-2.5 self-start">
          <ReportDateFilterBar
            period={period}
            onPeriodChange={setPeriod}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            lang={lang}
            compact
            align="right"
          />

          <button
            id="open-reports-btn"
            onClick={() => setShowReports(true)}
            className="flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 bg-black text-white rounded-xl sm:rounded-2xl font-bold text-xs sm:text-sm hover:bg-gray-900 transition-all shadow-sm hover:shadow-md group whitespace-nowrap cursor-pointer self-start"
          >
            <FileText size={15} className="text-gold group-hover:scale-110 transition-transform" />
            <span>{(d as any).reportsBtn || "Reports"}</span>
            <span className="ml-1 text-[10px] bg-gold text-black font-black px-1.5 py-0.5 rounded-full">3</span>
          </button>
        </div>
      </div>

      {/* Active Report Period Indicator + Audit Alerts Toggle (Synced with Finance Hub) */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-bold">
          <CalendarDays size={13} className="text-amber-600" />
          {activeRange.label}
        </span>
        <span className="text-gray-400 font-medium">{activeRange.shortRange}</span>
        {financeSnapshot.auditAlerts.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAuditAlerts((prev) => !prev)}
            className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
              financeSnapshot.auditAlerts.some((a) => a.severity === "critical")
                ? "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <ShieldAlert size={13} />
            <span>
              {financeSnapshot.auditAlerts.length} Audit Alert{financeSnapshot.auditAlerts.length === 1 ? "" : "s"}
            </span>
          </button>
        )}
      </div>

      {showAuditAlerts && financeSnapshot.auditAlerts.length > 0 && (
        <div className="mb-5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {financeSnapshot.auditAlerts.map((alert) => (
            <Link
              key={alert.id}
              href={`/${lang}/dashboard/finance`}
              className={`flex items-start justify-between gap-3 p-3.5 rounded-2xl border text-xs transition-colors ${
                alert.severity === "critical"
                  ? "bg-red-50/80 border-red-200 text-red-900 hover:bg-red-50"
                  : alert.severity === "warning"
                  ? "bg-amber-50/80 border-amber-200 text-amber-900 hover:bg-amber-50"
                  : "bg-blue-50/80 border-blue-200 text-blue-900 hover:bg-blue-50"
              }`}
            >
              <div>
                <p className="font-black">{alert.title}</p>
                <p className="opacity-80 mt-0.5">{alert.detail}</p>
              </div>
              <span className="font-black underline shrink-0">Review →</span>
            </Link>
          ))}
        </div>
      )}

      {/* 3 Primary Financial Cards — 100% Identical to Finance & Accounting Hub */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-5 mb-4 sm:mb-5">
        {/* 1. Revenues */}
        <Link
          href={`/${lang}/dashboard/finance`}
          className="block bg-black text-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-black hover:border-gold transition-colors shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-gold">
              {lang === "rw" ? "Amafaranga Yinjiye" : "Revenues"}
            </span>
            <span
              className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                revenueDeltaPct === null || revenueDeltaPct >= 0
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-red-500/20 text-red-300"
              }`}
            >
              {formatDeltaBadge(revenueDeltaPct)}
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-heading font-black tracking-tight tabular-nums">
            RWF {totalRevenueCalc.toLocaleString()}
          </p>
          <p className="text-[11px] text-gray-400 font-medium mt-2 truncate">
            {revenueSourcesLine || (lang === "rw" ? "Nta mafaranga yinjiye muri iki gihe" : "Collected operating cash (excl. advances)")}
          </p>
        </Link>

        {/* 2. Expenses */}
        <Link
          href={`/${lang}/dashboard/finance`}
          className="block bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border-2 border-gray-100 hover:border-red-300 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-gray-500">
              {lang === "rw" ? "Amafaranga Yasohotse" : "Expenses"}
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
              {financeSnapshot.ledger.expenseEntries.length} voucher{financeSnapshot.ledger.expenseEntries.length === 1 ? "" : "s"}
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-red-600 tabular-nums">
            -RWF {totalExpensesCalc.toLocaleString()}
          </p>
          <p className="text-[11px] text-gray-500 font-medium mt-2">
            {expenseRatioPct}% expense ratio · Operating costs
          </p>
        </Link>

        {/* 3. Net Profit */}
        <Link
          href={`/${lang}/dashboard/finance`}
          className={`block bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border-2 transition-colors shadow-xs ${
            totalProfitCalc >= 0 ? "border-gold/60 hover:border-gold" : "border-red-300 hover:border-red-400"
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-amber-800">
              {lang === "rw" ? "Inyungu Nyakuri" : "Net Profit"}
            </span>
            <span
              className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                profitDeltaPct === null || profitDeltaPct >= 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {formatDeltaBadge(profitDeltaPct)}
            </span>
          </div>
          <p
            className={`text-2xl sm:text-3xl font-heading font-black tracking-tight tabular-nums ${
              totalProfitCalc >= 0 ? "text-black" : "text-red-600"
            }`}
          >
            {totalProfitCalc < 0 ? "-" : ""}RWF {Math.abs(totalProfitCalc).toLocaleString()}
          </p>
          <p className="text-[11px] text-gray-500 font-medium mt-2">
            {profitMarginPct}% margin · Revenues minus Expenses
          </p>
        </Link>
      </div>

      {/* Compact Operational Strip (Guests, Bookings, Receivables AR, Advances Held) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mb-6 sm:mb-8">
        <Link
          href={`/${lang}/dashboard/receptionist`}
          className="flex items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-gray-200 hover:border-gold transition-colors"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">{d.inHouseGuests}</p>
            <p className="text-lg font-black text-black leading-tight">{inHouseGuests.length}</p>
            <p className="text-[10px] text-gray-500 font-semibold">{occupancyRate}% occupancy ({occupiedRooms}/{totalRooms})</p>
          </div>
          <Users size={18} className="text-purple-600 shrink-0" />
        </Link>

        <Link
          href={`/${lang}/dashboard/bookings`}
          className="flex items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-gray-200 hover:border-gold transition-colors"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">{d.totalBookings}</p>
            <p className="text-lg font-black text-black leading-tight">{activePeriodBookingsCount}</p>
            <p className="text-[10px] text-gray-500 font-semibold">Rooms · Events · Sauna</p>
          </div>
          <Calendar size={18} className="text-black shrink-0" />
        </Link>

        <Link
          href={`/${lang}/dashboard/finance`}
          className="flex items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-gray-200 hover:border-amber-400 transition-colors"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">Receivables (AR)</p>
            <p className="text-base sm:text-lg font-black text-amber-800 leading-tight tabular-nums">
              RWF {totalUnpaidBalance.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 font-semibold">
              {unpaidItems.length} open account{unpaidItems.length === 1 ? "" : "s"}
            </p>
          </div>
          <AlertCircle size={18} className="text-amber-600 shrink-0" />
        </Link>

        <Link
          href={`/${lang}/dashboard/finance`}
          className="flex items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-gray-200 hover:border-amber-400 transition-colors"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400">Advances Held</p>
            <p className="text-base sm:text-lg font-black text-black leading-tight tabular-nums">
              RWF {financeSnapshot.advances.directAdvancesHeld.toLocaleString()}
            </p>
            <p className="text-[10px] text-gray-500 font-semibold">
              {financeSnapshot.advances.activeDirectCount} active deposit{financeSnapshot.advances.activeDirectCount === 1 ? "" : "s"}
            </p>
          </div>
          <Wallet size={18} className="text-gold shrink-0" />
        </Link>
      </div>

      {/* Today's Cashier Records (Unified across Cashier, Reception, Manager & Admin) */}
      <CashierTodayPanel date={selectedDate} variant="card" className="mb-8 sm:mb-10" />

      {/* Pending Bookings Hub (Rooms, Conference, Sauna from Bookings) */}
      <PendingBookingsHub className="mb-8 sm:mb-10" />

      {/* Revenue Breakdown & Sources (Where Collected Revenue Comes From) */}
      <div className="mb-8 sm:mb-12 space-y-4">
        <div className="bg-white rounded-3xl border-2 border-gray-100 p-5 sm:p-6 shadow-[0_10px_30px_rgba(0,0,0,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-gray-100">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-black">
                {lang === "rw" ? "Inkomoko y'Amafaranga Yinjiye" : "Collected Revenue Breakdown"}
              </h2>
              <p className="text-xs text-gray-500 font-medium">
                {lang === "rw"
                  ? "Amafaranga nyakuri yishyuwe muri iki gihe (ibitarishyurwa ntibibarirwamo)."
                  : "Actual cash, MoMo, card & POS payments received in this period (unpaid balances excluded)."}
              </p>
            </div>
            <span className="text-sm font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl self-start sm:self-auto">
              RWF {totalRevenueCalc.toLocaleString()}
            </span>
          </div>

          {revenueStreamBreakdown.length === 0 ? (
            <p className="text-sm text-gray-400 font-medium py-3">
              {lang === "rw"
                ? "Nta mafaranga yishyuwe yanditswe muri iki gihe."
                : "No payments collected in this period."}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {revenueStreamBreakdown.map((stream) => (
                  <div
                    key={stream.key}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs"
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${stream.color}`} />
                    <span className="font-bold text-gray-700">{stream.label}:</span>
                    <span className={`font-black ${stream.text}`}>RWF {stream.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
                {collectedLineItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-white hover:bg-gray-50/70 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-black truncate">
                        {item.title}
                        <span className="ml-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                          {item.source}
                        </span>
                      </p>
                      <p className="text-[11px] text-gray-400 font-medium mt-0.5">
                        {item.date} · {item.ref} · {item.method}
                      </p>
                    </div>
                    <span className="font-black text-emerald-700 shrink-0">
                      +RWF {item.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {totalUnpaidBalance > 0 && (
          <div className="bg-amber-50/70 rounded-3xl border-2 border-amber-200 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-amber-900">
                  {lang === "rw"
                    ? "Ideni / Ibitarishyurwa (Accounts Receivable)"
                    : "Accounts Receivable — Unpaid Balances (Synced with Accounting)"}
                </h3>
                <p className="text-xs text-amber-800/80 font-medium">
                  {lang === "rw"
                    ? "Amafaranga ategerejwe ku byumba, inyemezabuguzi, sauna n'ibirori (ntibibaze mu nyungu)."
                    : "All open room, invoice, event & sauna balances across the hotel (excluded from Collected Revenues)."}
                </p>
              </div>
              <span className="text-sm font-black text-amber-900 bg-amber-100 border border-amber-300 px-3 py-1 rounded-xl self-start sm:self-auto tabular-nums">
                RWF {totalUnpaidBalance.toLocaleString()}
              </span>
            </div>
            <div className="space-y-2">
              {unpaidItems.slice(0, 8).map((u) => (
                <div
                  key={u.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-white/80 border border-amber-200/80 rounded-xl px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-black">
                      {u.guestOrClient}
                      <span className="ml-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        {u.source}
                      </span>
                      {u.daysOverdue > 0 && (
                        <span className="ml-1.5 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                          {u.daysOverdue}d overdue
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      Due {u.dueDate} · {u.reference} · Total: RWF {u.totalAmount.toLocaleString()} · Paid: RWF {u.paidAmount.toLocaleString()}
                    </p>
                  </div>
                  <span className="font-black text-amber-800 shrink-0 tabular-nums">
                    Due: RWF {u.balanceDue.toLocaleString()}
                  </span>
                </div>
              ))}
              {unpaidItems.length > 8 && (
                <Link
                  href={`/${lang}/dashboard/finance`}
                  className="inline-block text-xs font-black text-amber-900 hover:underline pt-1"
                >
                  View all {unpaidItems.length} open receivables in Finance Hub →
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quick-jump shortcuts */}
      <div className="mb-12">
        <h2 className="text-2xl font-black text-black mb-6">{d.quickAccess}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {shortcuts.map((s, i) => (
            <Link key={i} href={s.href} className="group bg-white p-6 rounded-3xl border-2 border-gray-100 hover:border-gold hover:shadow-[0_10px_30px_rgba(251,191,36,0.1)] transition-all flex flex-col gap-3">
              <div className="w-12 h-12 bg-black rounded-xl flex items-center justify-center text-gold group-hover:bg-gold group-hover:text-black transition-colors shadow-md">
                <s.icon size={22} />
              </div>
              <div>
                <p className="font-black text-black group-hover:text-gold transition-colors">{s.label}</p>
                <p className="text-xs text-gray-500 font-medium mt-1">{s.desc}</p>
              </div>
              <ChevronRight size={16} className="text-gray-300 group-hover:text-gold transition-colors self-end" />
            </Link>
          ))}
        </div>
      </div>

      {/* Staff Accounts Management */}
      <div className="bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden">
        <div className="p-6 md:p-8 border-b-2 border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50/50">
          <div className="flex items-center gap-3">
            <UserCog size={22} className="text-gold" />
            <div>
              <h2 className="text-2xl font-black text-black">{d.staffAccounts}</h2>
              <p className="text-xs text-gray-400 font-medium mt-0.5">
                {lang === "rw"
                  ? "Gucunga abayobozi, ababitsi, abakira abashyitsi n'abacungamari"
                  : "Manage administrators, managers, cashiers, receptionists & accountants"}
              </p>
            </div>
          </div>
          {currentUser?.role === "admin" && (
            <button
              onClick={() => {
                setShowAddStaffModal(true);
                setStaffModalError("");
                setStaffModalSuccess("");
              }}
              className="flex items-center gap-2 px-5 py-2.5 bg-black text-white rounded-xl font-bold text-sm hover:bg-gold hover:text-black transition-all shadow-md group"
            >
              <Plus size={16} className="text-gold group-hover:text-black transition-colors" />
              <span>{d.addStaff}</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white text-gray-400 border-b-2 border-gray-100">
              <tr>
                <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">
                  {lang === "rw" ? "Izina" : "Name / Display"}
                </th>
                <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">{d.role}</th>
                <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">{d.email}</th>
                <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs text-right">
                  {lang === "rw" ? "Ibikorwa" : "Actions"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {(staffUsers && staffUsers.length > 0 ? staffUsers : demoStaff.map((s) => ({
                uid: s.email,
                email: s.email,
                displayName: s.email.split("@")[0],
                role: s.roleKey as any,
              }))).map((staff) => {
                const roleHrefMap: Record<string, string> = {
                  admin: `/${lang}/dashboard`,
                  manager: `/${lang}/dashboard`,
                  cashier: `/${lang}/dashboard/cashier`,
                  receptionist: `/${lang}/dashboard/receptionist`,
                  accountant: `/${lang}/dashboard/finance`,
                };
                const dashboardHref = roleHrefMap[staff.role] || `/${lang}/dashboard`;

                return (
                  <tr key={staff.email} className="hover:bg-gold/5 transition-colors">
                    <td className="px-6 py-5 font-bold text-black flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-black text-white text-xs font-black flex items-center justify-center shrink-0">
                        {staff.displayName ? staff.displayName.charAt(0).toUpperCase() : staff.email.charAt(0).toUpperCase()}
                      </div>
                      <span className="truncate max-w-[180px]">{staff.displayName || staff.email.split("@")[0]}</span>
                    </td>
                    <td className="px-6 py-5">
                      <span className={`inline-block px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider ${
                        staff.role === "admin" ? "bg-amber-500/20 text-amber-700 border border-amber-300" :
                        staff.role === "manager" ? "bg-purple-500/20 text-purple-700 border border-purple-300" :
                        staff.role === "cashier" ? "bg-blue-500/20 text-blue-700 border border-blue-300" :
                        staff.role === "receptionist" ? "bg-emerald-500/20 text-emerald-700 border border-emerald-300" :
                        "bg-gray-100 text-gray-800 border border-gray-300"
                      }`}>
                        {(d as any)[staff.role] || staff.role}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-gray-600 font-medium">{staff.email}</td>
                    <td className="px-6 py-5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={dashboardHref}
                          className="px-2.5 py-1 text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gold hover:text-black rounded-lg transition-colors"
                        >
                          {d.view} →
                        </Link>
                        {(currentUser?.role === "admin" || (currentUser?.role === "manager" && staff.role !== "admin")) && (
                          <Link
                            href={`/${lang}/dashboard/change-password?email=${encodeURIComponent(staff.email)}`}
                            title="Reset password for this user"
                            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg border border-amber-200 transition-colors"
                          >
                            <Key size={14} />
                          </Link>
                        )}
                        {currentUser?.role === "admin" && staff.email !== "admin@hollywoodhotel.rw" && (
                          <button
                            onClick={async () => {
                              if (confirm(`Are you sure you want to delete staff account ${staff.email}?`)) {
                                try {
                                  await deleteStaffUser(staff.uid, staff.email);
                                } catch (err: any) {
                                  alert(err.message || "Failed to delete user");
                                }
                              }
                            }}
                            title="Delete staff account"
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg border border-red-200 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      <AnimatePresence>
        {showAddStaffModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-md w-full shadow-2xl border-2 border-gray-100 overflow-hidden"
            >
              <div className="p-6 bg-black text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-gold text-black rounded-xl">
                    <UserCog size={20} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-lg">Add New Staff User</h3>
                    <p className="text-xs text-gray-400">e.g. manager1, manager2, cashier2</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddStaffModal(false)}
                  className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setStaffModalError("");
                  setStaffModalSuccess("");
                  if (!newStaffEmail || !newStaffPassword) {
                    setStaffModalError("Email and password are required.");
                    return;
                  }
                  if (newStaffPassword.length < 6) {
                    setStaffModalError("Password must be at least 6 characters.");
                    return;
                  }

                  setStaffActionLoading(true);
                  try {
                    await createStaffUser({
                      email: newStaffEmail,
                      password: newStaffPassword,
                      displayName: newStaffDisplayName || newStaffEmail.split("@")[0],
                      role: newStaffRole,
                    });
                    setStaffModalSuccess("Staff account created successfully!");
                    setNewStaffEmail("");
                    setNewStaffPassword("");
                    setNewStaffDisplayName("");
                    setTimeout(() => setShowAddStaffModal(false), 1200);
                  } catch (err: any) {
                    setStaffModalError(err.message || "Failed to create staff account.");
                  } finally {
                    setStaffActionLoading(false);
                  }
                }}
                className="p-6 space-y-4"
              >
                {staffModalError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{staffModalError}</span>
                  </div>
                )}
                {staffModalSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
                    <CheckCircle size={16} className="shrink-0" />
                    <span>{staffModalSuccess}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                    Role
                  </label>
                  <select
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value as any)}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-bold text-gray-900 focus:border-gold outline-none"
                  >
                    <option value="manager">Manager (e.g. manager1, manager2)</option>
                    <option value="cashier">Cashier</option>
                    <option value="receptionist">Receptionist</option>
                    <option value="accountant">Accountant</option>
                    {currentUser?.role === "admin" && <option value="admin">Administrator</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="manager1@hollywoodhotel.rw"
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-semibold text-gray-900 focus:border-gold outline-none"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Users can have unique emails like manager1@..., manager2@...
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                    Display Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Manager 1 (Duty Manager)"
                    value={newStaffDisplayName}
                    onChange={(e) => setNewStaffDisplayName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-semibold text-gray-900 focus:border-gold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                    Initial Password
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Min 6 characters"
                    value={newStaffPassword}
                    onChange={(e) => setNewStaffPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-semibold text-gray-900 focus:border-gold outline-none"
                  />
                </div>

                <div className="pt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddStaffModal(false)}
                    className="flex-1 py-3 text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={staffActionLoading}
                    className="flex-1 py-3 text-sm font-black text-black bg-gold hover:bg-gold-dark rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {staffActionLoading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Creating…</span>
                      </>
                    ) : (
                      <span>Create Account</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Monthly Financial Report Bar Chart */}
      <div className="mt-12 mb-12 bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden">
        <div className="p-6 md:p-8 border-b-2 border-gray-100 flex items-center gap-3 bg-gray-50/50">
          <TrendingUp size={22} className="text-gold" />
          <h2 className="text-2xl font-black text-black">Monthly Financial Report</h2>
        </div>
        <div className="p-6 md:p-8">
          {monthlyReport.length === 0 ? (
            <p className="text-gray-500 font-medium text-center py-10">No revenue data available.</p>
          ) : (
            <div className="space-y-6">
              {monthlyReport.map((report, i) => {
                const widthPercent = Math.max(10, (report.revenue / maxMonthlyRevenue) * 100);
                return (
                  <motion.div key={report.month} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }} className="group">
                    <div className="flex justify-between items-end mb-2">
                      <p className="font-bold text-black">{formatMonth(report.month)}</p>
                      <p className="font-black text-lg text-gold">RWF {report.revenue.toLocaleString()}</p>
                    </div>
                    <div className="w-full h-4 bg-gray-100 rounded-full overflow-hidden flex items-center">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPercent}%` }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        className="h-full bg-black rounded-full relative overflow-hidden"
                      >
                        <div className="absolute inset-0 w-full h-full bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.2)_50%,transparent_75%)] bg-[length:20px_20px]" />
                      </motion.div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Reports Slide-Over Panel ── */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {showReports && (
              <>
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  onClick={() => setShowReports(false)}
                  className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm"
                />

                {/* Panel */}
                <motion.aside
                  initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
                  transition={{ type: "spring", stiffness: 320, damping: 32 }}
                  className="fixed top-0 right-0 z-[70] h-screen w-full max-w-[480px] bg-white shadow-[-40px_0_80px_rgba(0,0,0,0.18)] flex flex-col"
                >
              {/* Panel Header */}
              <div className="bg-black px-6 py-5 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="bg-gold p-2 rounded-xl">
                    <FileText size={18} className="text-black" strokeWidth={2.5} />
                  </div>
                  <div>
                    <h2 className="text-white font-black text-lg leading-tight">{(d as any).reports || "Reports"}</h2>
                    <p className="text-gray-400 text-xs font-medium">{new Date().toLocaleDateString(lang === 'rw' ? "rw-RW" : "en-RW", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
                  </div>
                </div>
                <button
                  id="close-reports-btn"
                  onClick={() => setShowReports(false)}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-400 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Tab Switcher */}
              <div className="bg-gray-50 border-b border-gray-100 px-4 py-3 flex gap-2 shrink-0">
                {TABS.map(tab => (
                  <button
                    key={tab.key}
                    id={`report-tab-${tab.key}`}
                    onClick={() => setReportTab(tab.key)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                      reportTab === tab.key
                        ? "bg-black text-gold shadow-sm"
                        : "text-gray-500 hover:text-black hover:bg-gray-200"
                    }`}
                  >
                    <tab.icon size={13} />
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Panel Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">

                {/* ── DAILY REPORT ── */}
                {reportTab === "daily" && (
                  <motion.div key="daily" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                    <div className="flex flex-col gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <CalendarDays size={15} className="text-gold" />
                        <span className="text-xs font-black text-gray-500 uppercase tracking-wider">
                          {drawerDate === today
                            ? ((d as any).todaysSnapshot || "Today's Snapshot")
                            : (lang === "rw" ? "Raporo y'Umunsi" : "Daily Snapshot")} — {formatReadableDate(drawerDate, lang)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2 py-1.5 self-start">
                        <button
                          type="button"
                          onClick={() => setDrawerDate(shiftIsoDate(drawerDate, -1))}
                          aria-label="Previous day"
                          className="p-1 rounded-lg text-gray-600 hover:text-black hover:bg-gray-200 transition-colors cursor-pointer"
                        >
                          <ChevronLeft size={15} />
                        </button>
                        <input
                          type="date"
                          value={drawerDate}
                          max={today}
                          aria-label="Select snapshot date"
                          onChange={(e) => {
                            if (e.target.value) setDrawerDate(e.target.value);
                          }}
                          className="text-xs font-bold text-black bg-transparent border-none focus:outline-none cursor-pointer"
                        />
                        <button
                          type="button"
                          disabled={drawerDate >= today}
                          onClick={() => {
                            const next = shiftIsoDate(drawerDate, 1);
                            setDrawerDate(next > today ? today : next);
                          }}
                          aria-label="Next day"
                          className="p-1 rounded-lg text-gray-600 hover:text-black hover:bg-gray-200 transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                        >
                          <ChevronRight size={15} />
                        </button>
                        {drawerDate !== today ? (
                          <button
                            type="button"
                            onClick={() => setDrawerDate(today)}
                            className="ml-1 px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-black cursor-pointer"
                          >
                            {lang === "rw" ? "Uyu Munsi" : "Today"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDrawerDate(shiftIsoDate(today, -1))}
                            className="ml-1 px-2 py-0.5 rounded-lg bg-gray-200 text-gray-700 text-[11px] font-bold cursor-pointer"
                          >
                            {lang === "rw" ? "Ejo" : "Yesterday"}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Key metrics */}
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { label: (d as any).newCheckIns || "New Check-ins", value: dayBookings.length, icon: ArrowUpRight, color: "text-emerald-600", bg: "bg-emerald-50" },
                        { label: (d as any).checkOutsToday || "Check-outs", value: dayCheckouts.length, icon: ArrowDownRight, color: "text-red-500", bg: "bg-red-50" },
                        { label: (d as any).conferences || "Conferences", value: dayConferences.length, icon: ConciergeBell, color: "text-purple-600", bg: "bg-purple-50" },
                        { label: drawerDate === today ? ((d as any).revenueToday || "Revenue Today") : (lang === "rw" ? "Inyungu y'Uwo Munsi" : "Day Revenue"), value: `RWF ${dayRevenue.toLocaleString()}`, icon: DollarSign, color: "text-gold", bg: "bg-amber-50" },
                      ].map((m, i) => (
                        <div key={i} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                          <div className={`w-8 h-8 rounded-xl ${m.bg} flex items-center justify-center mb-2`}>
                            <m.icon size={16} className={m.color} />
                          </div>
                          <p className="text-xl font-black text-black">{m.value}</p>
                          <p className="text-[11px] text-gray-500 font-bold uppercase tracking-wide mt-0.5">{m.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* In-house guests */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-xs font-black uppercase tracking-wider text-gray-500">{(d as any).currentlyInHouse || "Currently In-House"}</p>
                        <span className="text-xs font-black text-white bg-black px-2.5 py-1 rounded-full">{inHouseGuests.length} {(d as any).guests || "guests"}</span>
                      </div>
                      {inHouseGuests.length === 0 ? (
                        <p className="text-sm text-gray-400 font-medium text-center py-4">{(d as any).noGuestsCheckedIn || "No guests currently checked in."}</p>
                      ) : (
                        <div className="space-y-2">
                          {inHouseGuests.slice(0, 5).map((g, i) => (
                            <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 bg-black rounded-full flex items-center justify-center text-gold text-xs font-black">
                                  {g.fullName.charAt(0)}
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-black leading-tight">{g.fullName}</p>
                                  <p className="text-[11px] text-gray-400">{g.roomAssigned}</p>
                                </div>
                              </div>
                              <p className="text-xs text-gray-400 font-medium">{(d as any).out || "Out"}: {g.checkOut}</p>
                            </div>
                          ))}
                          {inHouseGuests.length > 5 && (
                            <p className="text-xs text-center text-gray-400 font-medium pt-1">+{inHouseGuests.length - 5} {(d as any).moreGuests || "more guests"}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Room status quick view */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">{(d as any).roomStatusToday || "Room Status Today"}</p>
                      <div className="grid grid-cols-4 gap-2 text-center">
                        {[
                          { label: (d as any).available || "Available", value: availableRooms, color: "text-emerald-600" },
                          { label: (d as any).occupied || "Occupied", value: occupiedRooms, color: "text-red-500" },
                          { label: (d as any).booked || "Booked", value: bookedRooms, color: "text-blue-600" },
                          { label: (d as any).maintenance || "Maintenance", value: maintenanceRooms, color: "text-amber-500" },
                        ].map((r, i) => (
                          <div key={i}>
                            <p className={`text-2xl font-black ${r.color}`}>{r.value}</p>
                            <p className="text-[10px] text-gray-400 font-bold leading-tight mt-0.5">{r.label}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden flex">
                        {totalRooms > 0 && (
                          <>
                            <div style={{ width: `${(occupiedRooms / totalRooms) * 100}%` }} className="bg-red-400 h-full" />
                            <div style={{ width: `${(bookedRooms / totalRooms) * 100}%` }} className="bg-blue-400 h-full" />
                            <div style={{ width: `${(availableRooms / totalRooms) * 100}%` }} className="bg-emerald-400 h-full" />
                            <div style={{ width: `${(maintenanceRooms / totalRooms) * 100}%` }} className="bg-amber-400 h-full" />
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── MONTHLY REPORT ── */}
                {reportTab === "monthly" && (
                  <motion.div key="monthly" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                    <div className="flex items-center gap-2 mb-1">
                      <BarChart3 size={15} className="text-gold" />
                      <span className="text-xs font-black text-gray-500 uppercase tracking-wider">
                        {new Date().toLocaleString(lang === 'rw' ? "rw-RW" : "en-RW", { month: "long", year: "numeric" })} {(d as any).summary || "Summary"}
                      </span>
                    </div>

                    {/* Revenue / Expenses / Profit cards */}
                    <div className="space-y-3">
                      <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-black uppercase tracking-wider text-emerald-700">{(d as any).totalRevenue || "Total Revenue"}</p>
                          <TrendingUp size={16} className="text-emerald-600" />
                        </div>
                        <p className="text-3xl font-black text-emerald-700">RWF {monthTotalRevenue.toLocaleString()}</p>
                        <div className="mt-3 space-y-1.5 text-xs font-medium text-emerald-600">
                          <div className="flex justify-between">
                            <span>{(d as any).roomBookings || "Rooms, Advances & Invoices"}</span>
                            <span className="font-black">RWF {monthRevenue.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>POS Dining</span>
                            <span className="font-black">RWF {monthPosRevenue.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Sauna & Spa</span>
                            <span className="font-black">RWF {monthSaunaRevenue.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{(d as any).otherRevenue || "Events & Other Revenue"}</span>
                            <span className="font-black">RWF {(monthOtherRevenue + monthConfRevenue).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-red-50 border border-red-100 rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-black uppercase tracking-wider text-red-700">{(d as any).totalExpenses || "Total Expenses"}</p>
                          <TrendingDown size={16} className="text-red-500" />
                        </div>
                        <p className="text-3xl font-black text-red-600">RWF {monthExpenses.toLocaleString()}</p>
                        {monthExpenses === 0 && (
                          <p className="text-xs text-red-400 mt-1.5 font-medium">{(d as any).noExpensesLogged || "No expenses logged this month."}</p>
                        )}
                      </div>

                      <div className={`border rounded-2xl p-5 ${monthProfit >= 0 ? "bg-blue-50 border-blue-100" : "bg-orange-50 border-orange-100"}`}>
                        <div className="flex items-center justify-between mb-1">
                          <p className={`text-xs font-black uppercase tracking-wider ${monthProfit >= 0 ? "text-blue-700" : "text-orange-700"}`}>{(d as any).netProfit || "Net Profit"}</p>
                          <Star size={16} className={monthProfit >= 0 ? "text-blue-500" : "text-orange-500"} />
                        </div>
                        <p className={`text-3xl font-black ${monthProfit >= 0 ? "text-blue-700" : "text-orange-600"}`}>
                          {monthProfit < 0 ? "-" : ""}RWF {Math.abs(monthProfit).toLocaleString()}
                        </p>
                        {monthTotalRevenue > 0 && (
                          <p className={`text-xs font-bold mt-1.5 ${monthProfit >= 0 ? "text-blue-500" : "text-orange-500"}`}>
                            {(d as any).margin || "Margin"}: {Math.round((monthProfit / monthTotalRevenue) * 100)}%
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Monthly bookings breakdown */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">{(d as any).thisMonthsBookings || "This Month's Bookings"}</p>
                      <div className="grid grid-cols-3 gap-3 text-center">
                        {[
                          { label: (d as any).total || "Total", value: monthBookings.length, color: "text-black" },
                          { label: (d as any).confirmed || "Confirmed", value: monthBookings.filter(b => b.status === "Confirmed").length, color: "text-emerald-600" },
                          { label: (d as any).pending || "Pending", value: monthBookings.filter(b => b.status === "Pending").length, color: "text-amber-500" },
                        ].map((item, i) => (
                          <div key={i} className="bg-gray-50 rounded-xl py-3">
                            <p className={`text-2xl font-black ${item.color}`}>{item.value}</p>
                            <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wide mt-0.5">{item.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Past months mini list */}
                    {monthlyReport.length > 0 && (
                      <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                        <p className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">{(d as any).revenuePastMonths || "Revenue — Past Months"}</p>
                        <div className="space-y-2.5">
                          {monthlyReport.slice(0, 6).map((r, i) => (
                            <div key={r.month} className="flex items-center gap-3">
                              <p className="text-xs font-bold text-gray-600 w-28 shrink-0">{formatMonth(r.month)}</p>
                              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.max(5, (r.revenue / maxMonthlyRevenue) * 100)}%` }}
                                  transition={{ duration: 0.8, delay: i * 0.05 }}
                                  className="h-full bg-black rounded-full"
                                />
                              </div>
                              <p className="text-xs font-black text-gold w-28 text-right shrink-0">RWF {r.revenue.toLocaleString()}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* ── RECEPTION REPORT ── */}
                {reportTab === "reception" && (
                  <motion.div key="reception" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Hotel size={15} className="text-gold" />
                      <span className="text-xs font-black text-gray-500 uppercase tracking-wider">{(d as any).receptionOverview || "Reception & Operations Overview"}</span>
                    </div>

                    {/* Occupancy Rate */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <p className="text-xs font-black uppercase tracking-wider text-gray-500">{(d as any).occupancyRate || "Occupancy Rate"}</p>
                        <span className="text-xs font-black bg-black text-gold px-2.5 py-1 rounded-full">{totalRooms} {(d as any).totalRooms || "total rooms"}</span>
                      </div>
                      <div className="flex items-end gap-4">
                        <p className="text-5xl font-black text-black">{occupancyRate}<span className="text-2xl text-gray-400">%</span></p>
                        <div className="flex-1 mb-1.5">
                          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${occupancyRate}%` }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className={`h-full rounded-full ${occupancyRate > 70 ? "bg-emerald-500" : occupancyRate > 40 ? "bg-amber-400" : "bg-red-400"}`}
                            />
                          </div>
                          <p className="text-xs text-gray-400 font-medium mt-1">{occupiedRooms} {(d as any).occupiedOf || "occupied of"} {totalRooms} {(d as any).rooms || "rooms"}</p>
                        </div>
                      </div>
                    </div>

                    {/* Room breakdown */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">{(d as any).roomBreakdown || "Room Breakdown"}</p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          { label: (d as any).available || "Available", value: availableRooms, color: "bg-emerald-50 text-emerald-700 border-emerald-100" },
                          { label: (d as any).occupied || "Occupied", value: occupiedRooms, color: "bg-red-50 text-red-700 border-red-100" },
                          { label: (d as any).booked || "Booked", value: bookedRooms, color: "bg-blue-50 text-blue-700 border-blue-100" },
                          { label: (d as any).maintenance || "Maintenance", value: maintenanceRooms, color: "bg-amber-50 text-amber-700 border-amber-100" },
                        ].map((item, i) => (
                          <div key={i} className={`border rounded-xl p-3 ${item.color}`}>
                            <p className="text-2xl font-black">{item.value}</p>
                            <p className="text-[11px] font-bold uppercase tracking-wide opacity-70 mt-0.5">{item.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Guest Summary */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">{(d as any).guestSummary || "Guest Summary"}</p>
                      <div className="space-y-2.5">
                        {[
                          { label: (d as any).currentlyInHouse || "Currently In-House", value: totalGuests, icon: Users },
                          { label: (d as any).totalBookingsAllTime || "Total Bookings (All Time)", value: bookings.length, icon: Calendar },
                          { label: (d as any).confirmedBookings || "Confirmed Bookings", value: bookings.filter(b => b.status === "Confirmed").length, icon: CheckCircle },
                          { label: (d as any).pendingBookings || "Pending Bookings", value: bookings.filter(b => b.status === "Pending").length, icon: Layers },
                        ].map((item, i) => (
                          <div key={i} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                            <div className="flex items-center gap-2">
                              <item.icon size={14} className="text-gray-400" />
                              <span className="text-sm font-medium text-gray-600">{item.label}</span>
                            </div>
                            <span className="text-sm font-black text-black">{item.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Conference Summary */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                      <p className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">{(d as any).conferenceAndEvents || "Conference & Events"}</p>
                      <div className="grid grid-cols-3 gap-2 text-center mb-3">
                        {[
                          { label: (d as any).total || "Total", value: totalConferences, color: "text-black" },
                          { label: (d as any).confirmed || "Confirmed", value: confirmedConf, color: "text-emerald-600" },
                          { label: (d as any).pending || "Pending", value: pendingConf, color: "text-amber-500" },
                        ].map((item, i) => (
                          <div key={i} className="bg-gray-50 rounded-xl py-3">
                            <p className={`text-2xl font-black ${item.color}`}>{item.value}</p>
                            <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wide mt-0.5">{item.label}</p>
                          </div>
                        ))}
                      </div>
                      {conferenceBookings.length === 0 && (
                        <p className="text-xs text-gray-400 text-center font-medium py-1">{(d as any).noConferenceRecord || "No conference bookings on record."}</p>
                      )}
                      {conferenceBookings.slice(0, 3).map((c, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-t border-gray-50">
                          <div>
                            <p className="text-sm font-bold text-black">{c.contactName}</p>
                            <p className="text-[11px] text-gray-400">{c.eventType} · {c.date}</p>
                          </div>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            c.status === "Confirmed" ? "bg-emerald-100 text-emerald-700" :
                            c.status === "Pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                          }`}>{c.status}</span>
                        </div>
                      ))}
                    </div>

                    {/* Sauna Summary */}
                    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-1.5">
                          <Flame size={15} className="text-amber-500" />
                          <p className="text-xs font-black uppercase tracking-wider text-gray-500">Sauna & Wellness Sessions</p>
                        </div>
                        <span className="text-xs font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100">
                          {saunaBookings.filter(s => s.status === "Pending").length} Pending
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center mb-3">
                        {[
                          { label: (d as any).total || "Total", value: saunaBookings.length, color: "text-black" },
                          { label: (d as any).confirmed || "Confirmed", value: saunaBookings.filter(s => s.status === "Confirmed").length, color: "text-emerald-600" },
                          { label: (d as any).pending || "Pending", value: saunaBookings.filter(s => s.status === "Pending").length, color: "text-amber-500" },
                        ].map((item, i) => (
                          <div key={i} className="bg-gray-50 rounded-xl py-3">
                            <p className={`text-2xl font-black ${item.color}`}>{item.value}</p>
                            <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wide mt-0.5">{item.label}</p>
                          </div>
                        ))}
                      </div>
                      {saunaBookings.length === 0 && (
                        <p className="text-xs text-gray-400 text-center font-medium py-1">No sauna bookings on record.</p>
                      )}
                      {saunaBookings.slice(0, 3).map((s, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-t border-gray-50">
                          <div>
                            <p className="text-sm font-bold text-black">{s.guestName}</p>
                            <p className="text-[11px] text-gray-400">{s.sessionType} · {s.date} ({s.timeSlot})</p>
                          </div>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            s.status === "Confirmed" ? "bg-emerald-100 text-emerald-700" :
                            s.status === "Pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                          }`}>{s.status}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Panel Footer */}
              <div className="shrink-0 px-5 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                <p className="text-xs text-gray-400 font-medium">{(d as any).liveData || "Live data · Updated now"}</p>
                <Link
                  href={`/${lang}/dashboard/reports`}
                  onClick={() => setShowReports(false)}
                  className="flex items-center gap-1.5 text-xs font-black text-gold hover:underline"
                >
                  {(d as any).fullReports || "Full Reports"} <ChevronRight size={12} />
                </Link>
              </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
