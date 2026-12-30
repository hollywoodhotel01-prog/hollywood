"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  CreditCard,
  Flame,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Banknote,
  Smartphone,
  Receipt,
  Clock,
} from "lucide-react";
import { useHotel } from "@/context/HotelContext";
import { useLanguage } from "@/context/LanguageContext";
import { extractIsoDate, formatReadableDate, getTodayIso } from "@/lib/dateFilters";
import { getSaunaCollectedAmount, isActiveSaunaSession } from "@/lib/financeCalculations";

interface CashierTodayPanelProps {
  /** ISO YYYY-MM-DD date to display (defaults strictly to Today) */
  date?: string;
  /** Whether to show link buttons to full Cashier / Accountant Receivables pages */
  showActions?: boolean;
  /** Show compact layout (e.g. inside Overview cards) or full view (e.g. Reception Cashier tab) */
  variant?: "card" | "full";
  className?: string;
}

interface PosHistoryRow {
  date?: string;
  hasWorkPeriod?: boolean;
  hasItemSales?: boolean;
  totalSales?: number;
  totalItemsSold?: number;
  cashAmount?: number;
  codePosAmount?: number;
  cardAmount?: number;
  creditAmount?: number;
  collectedAmount?: number;
  voidCount?: number;
  voidAmount?: number;
  ticketCount?: number;
  orderCount?: number;
  salesDetail?: Array<{ item: string; quantity: number; amount: number }>;
  groupSalesByAmount?: Array<{ category: string; percent?: string; value: number }>;
}

function fmt(n: number) {
  return Math.round(n || 0).toLocaleString();
}

export default function CashierTodayPanel({
  date,
  showActions = true,
  variant = "card",
  className = "",
}: CashierTodayPanelProps) {
  const { dailySalesHistory, saunaBookings, posCredits, currentUser } = useHotel();
  const { lang } = useLanguage();
  const isRw = lang === "rw";
  const todayIso = getTodayIso();
  const activeDate = extractIsoDate(date) || todayIso;

  const dayEntry = useMemo(
    () =>
      ((dailySalesHistory || []) as PosHistoryRow[]).find(
        (e) => extractIsoDate(e.date) === activeDate
      ) || null,
    [dailySalesHistory, activeDate]
  );

  const daySauna = useMemo(
    () => saunaBookings.filter((s) => extractIsoDate(s.date) === activeDate),
    [saunaBookings, activeDate]
  );

  const saunaCollectedToday = useMemo(
    () =>
      saunaBookings
        .filter((s) => extractIsoDate(s.paymentDate || s.date) === activeDate)
        .reduce((sum, s) => sum + getSaunaCollectedAmount(s), 0),
    [saunaBookings, activeDate]
  );

  const saunaUnpaidCount = useMemo(
    () =>
      daySauna.filter((s) => isActiveSaunaSession(s.status) && s.paymentStatus !== "Full Paid").length,
    [daySauna]
  );

  // POS Credits taken on activeDate & POS Credit payments collected on activeDate
  const dayPosCredits = useMemo(
    () => posCredits.filter((c) => extractIsoDate(c.date) === activeDate && c.totalAmount > 0),
    [posCredits, activeDate]
  );

  const creditCollectedOnDate = useMemo(() => {
    let total = 0;
    for (const c of posCredits) {
      for (const p of c.payments || []) {
        if (extractIsoDate(p.date) === activeDate && p.paymentMethod !== "ADVANCE_CREDIT") {
          total += Number(p.amount) || 0;
        }
      }
    }
    return total;
  }, [posCredits, activeDate]);

  const totalOpenPosCredits = useMemo(
    () => posCredits.reduce((sum, c) => sum + Math.max(0, Number(c.balanceDue) || 0), 0),
    [posCredits]
  );

  const hasWorkPeriod = Boolean(dayEntry?.hasWorkPeriod);
  const hasItemSales = Boolean(dayEntry?.hasItemSales || (dayEntry?.salesDetail?.length || 0) > 0);
  const posGross = Number(dayEntry?.totalSales) || 0;
  const posCash = Number(dayEntry?.cashAmount) || 0;
  const posCodePos = Number(dayEntry?.codePosAmount) || 0;
  const posCard = Number(dayEntry?.cardAmount) || 0;
  const posCredit = hasWorkPeriod
    ? Number(dayEntry?.creditAmount) || 0
    : dayPosCredits.reduce((s, c) => s + (c.totalAmount || 0), 0);
  const posCollected = hasWorkPeriod
    ? Number(dayEntry?.collectedAmount ?? Math.max(0, posGross - posCredit)) || 0
    : posGross;
  const voidCount = Number(dayEntry?.voidCount) || 0;
  const voidAmount = Number(dayEntry?.voidAmount) || 0;
  const ticketCount = Number(dayEntry?.ticketCount) || 0;

  const totalCollected = posCollected + creditCollectedOnDate + saunaCollectedToday;
  const canOpenCashier =
    currentUser?.role === "admin" ||
    currentUser?.role === "manager" ||
    currentUser?.role === "cashier" ||
    currentUser?.role === "accountant";
  const canOpenFinance =
    currentUser?.role === "admin" ||
    currentUser?.role === "manager" ||
    currentUser?.role === "accountant";

  return (
    <section
      className={`bg-white rounded-3xl border-2 border-gray-100 shadow-[0_12px_35px_rgba(0,0,0,0.04)] overflow-hidden ${className}`}
    >
      {/* Top Bar */}
      <div className="bg-black text-white px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-gold text-black shrink-0">
            <CreditCard size={18} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-heading font-black tracking-tight">
                {activeDate === todayIso
                  ? isRw
                    ? "Amakuru y'Umubitsi y'Uyu Munsi"
                    : "Today's Cashier Records"
                  : isRw
                  ? `Amakuru y'Umubitsi (${activeDate})`
                  : `Cashier Records · ${activeDate}`}
              </h2>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/15 text-gold">
                {formatReadableDate(activeDate, lang)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-gray-300">
              <span className={`inline-flex items-center gap-1 ${hasWorkPeriod ? "text-emerald-300 font-bold" : "text-gray-400"}`}>
                {hasWorkPeriod ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                Work Period {hasWorkPeriod ? "Uploaded" : "Pending"}
              </span>
              <span>·</span>
              <span className={`inline-flex items-center gap-1 ${hasItemSales ? "text-emerald-300 font-bold" : "text-gray-400"}`}>
                {hasItemSales ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                Commodities {hasItemSales ? `(${dayEntry?.totalItemsSold || 0}u)` : "Optional"}
              </span>
            </div>
          </div>
        </div>

        {showActions && (canOpenCashier || canOpenFinance) && (
          <div className="flex flex-wrap items-center gap-2">
            {canOpenFinance && totalOpenPosCredits > 0 && (
              <Link
                href={`/${lang}/dashboard/finance`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-black transition-colors"
              >
                IDENI Open: RWF {fmt(totalOpenPosCredits)} <ArrowRight size={12} />
              </Link>
            )}
            {canOpenCashier && (
              <Link
                href={`/${lang}/dashboard/cashier?date=${activeDate}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gold hover:bg-yellow-400 text-black text-xs font-black transition-colors"
              >
                {isRw ? "Fungura Cashier" : "Open Cashier"} <ArrowRight size={13} />
              </Link>
            )}
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="p-4 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* 1. Total Collected */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
              {isRw ? "Yishyuwe Yose Uyu Munsi" : "Total Collected Today"}
            </p>
            <p className="text-2xl font-black text-black mt-1 tabular-nums">
              RWF {fmt(totalCollected)}
            </p>
            <p className="text-[11px] text-emerald-800/80 font-medium mt-1">
              POS Cash/CODE + Sauna{creditCollectedOnDate > 0 ? ` + IDENI Paid (${fmt(creditCollectedOnDate)})` : ""}
            </p>
          </div>

          {/* 2. POS Collected Breakdown */}
          <div className="bg-white border-2 border-gray-100 rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-orange-600">
              {isRw ? "POS Yishyuwe (Cash & CODE)" : "POS Collected (Cash & CODE)"}
            </p>
            <p className="text-2xl font-black text-black mt-1 tabular-nums">
              RWF {fmt(posCollected)}
            </p>
            {hasWorkPeriod ? (
              <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <Banknote size={10} /> Cash {fmt(posCash)}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                  <Smartphone size={10} /> CODE/POS {fmt(posCodePos + posCard)}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-gray-500 mt-1">
                {dayEntry ? `${dayEntry.totalItemsSold || 0} items sold` : "No POS file uploaded yet"}
              </p>
            )}
          </div>

          {/* 3. POS Credit (IDENI) -> Accountant Receivables */}
          <div
            className={`rounded-2xl p-4 border-2 ${
              posCredit > 0 ? "bg-amber-50/70 border-amber-300" : "bg-white border-gray-100"
            }`}
          >
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">
              {isRw ? "Ideni rya POS (IDENI)" : "POS Credit (IDENI)"}
            </p>
            <p className="text-2xl font-black text-black mt-1 tabular-nums">
              RWF {fmt(posCredit)}
            </p>
            <p className="text-[11px] text-amber-900/80 font-semibold mt-1">
              {posCredit > 0
                ? isRw
                  ? "Ryoherejwe mu Myenda y'Umubaruramari"
                  : "Auto-tracked in Accountant Receivables"
                : isRw
                ? "Nta deni rya POS uyu munsi"
                : "No unpaid POS credit today"}
            </p>
          </div>

          {/* 4. Sauna & Spa Collected */}
          <div className="bg-white border-2 border-gray-100 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">
                {isRw ? "Sauna & Spa" : "Sauna & Spa"}
              </p>
              <Flame size={14} className="text-amber-500" />
            </div>
            <p className="text-2xl font-black text-black mt-1 tabular-nums">
              RWF {fmt(saunaCollectedToday)}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">
              {daySauna.length} session(s)
              {saunaUnpaidCount > 0 ? ` · ${saunaUnpaidCount} unpaid` : " · all settled"}
            </p>
          </div>
        </div>

        {/* Work Period Audit Strip (Tickets / Voids) */}
        {hasWorkPeriod && (ticketCount > 0 || voidCount > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-gray-50 border border-gray-200 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-bold text-gray-700">
                <Receipt size={13} className="text-gray-500" />
                Gross POS Sales: <strong className="text-black">RWF {fmt(posGross)}</strong>
              </span>
              {ticketCount > 0 && (
                <span className="text-gray-500 font-semibold">
                  {ticketCount} tickets{dayEntry?.orderCount ? ` · ${dayEntry.orderCount} orders` : ""}
                </span>
              )}
            </div>
            {voidCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-red-50 border border-red-200 text-red-700 font-black text-[11px]">
                <AlertTriangle size={12} />
                {voidCount} Voids (RWF {fmt(voidAmount)})
              </span>
            )}
          </div>
        )}

        {/* Full-mode extra detail (Categories + Today's Sauna + Today's IDENI Credit rows) */}
        {variant === "full" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
            {/* Department / Category Breakdown */}
            <div className="border border-gray-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                  {isRw ? "Ibyiciro bya POS Uyu Munsi" : "Today's POS Categories"}
                </h3>
                <span className="text-[11px] font-bold text-gray-500">
                  {dayEntry?.groupSalesByAmount?.length || 0} groups
                </span>
              </div>
              {!dayEntry?.groupSalesByAmount || dayEntry.groupSalesByAmount.length === 0 ? (
                <p className="p-6 text-center text-xs text-gray-400 font-medium">
                  {isRw
                    ? "Nta raporo ya SimbaPOS y'uyu munsi irinjizwa."
                    : "No SimbaPOS report uploaded for this day yet."}
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {dayEntry.groupSalesByAmount.map((cat, idx: number) => (
                    <div key={`${cat.category}-${idx}`} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-bold text-black">
                        {cat.category}{" "}
                        {cat.percent && <span className="text-gray-400 font-medium">({cat.percent})</span>}
                      </span>
                      <span className="font-black text-black tabular-nums">RWF {fmt(cat.value)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Today's IDENI Credits & Sauna Payments */}
            <div className="border border-gray-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                  {isRw ? "Ideni (IDENI) & Sauna Uyu Munsi" : "Today's IDENI Credits & Sauna"}
                </h3>
                <span className="text-[11px] font-bold text-gray-500">
                  {dayPosCredits.length} credit · {daySauna.length} sauna
                </span>
              </div>
              <div className="divide-y divide-gray-100">
                {dayPosCredits.map((c) => (
                  <div key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs bg-amber-50/30">
                    <div className="min-w-0">
                      <p className="font-bold text-black truncate">{c.customerName}</p>
                      <p className="text-[10px] text-amber-800 font-semibold">
                        IDENI · {c.status} · Paid RWF {fmt(c.paidAmount)} / {fmt(c.totalAmount)}
                      </p>
                    </div>
                    <span className="font-black text-amber-800 tabular-nums shrink-0">
                      Due RWF {fmt(c.balanceDue)}
                    </span>
                  </div>
                ))}
                {daySauna.map((s) => (
                  <div key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-black truncate">
                        {s.guestName} <span className="text-gray-400 font-normal">· {s.sessionType}</span>
                      </p>
                      <p className="text-[10px] text-gray-500">
                        Sauna · {s.timeSlot} · {s.paymentStatus || "Not Yet Paid"}
                      </p>
                    </div>
                    <span className="font-black text-black tabular-nums shrink-0">
                      RWF {fmt(s.amount || 0)}
                    </span>
                  </div>
                ))}
                {dayPosCredits.length === 0 && daySauna.length === 0 && (
                  <p className="p-6 text-center text-xs text-gray-400 font-medium">
                    No POS credits or sauna sessions recorded for {activeDate}.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
