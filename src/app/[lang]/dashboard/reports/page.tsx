"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Printer, TrendingUp, CalendarDays, Download } from "lucide-react";
import { useHotel } from "@/context/HotelContext";
import { useFinance } from "@/context/FinanceContext";
import { useLanguage } from "@/context/LanguageContext";
import { authFetch } from "@/lib/authFetch";
import { computeFinancialSnapshot } from "@/lib/accountingEngine";
import {
  ReportPeriod,
  getDateRangeForPeriod,
  getTodayIso,
} from "@/lib/dateFilters";
import ReportDateFilterBar from "@/components/ReportDateFilterBar";
import PrintableReportShell, {
  PrintableSection,
} from "@/components/reports/PrintableReportShell";

export default function ReportsDashboardPage() {
  const { bookings, conferenceBookings, dailySalesHistory, expenses, otherRevenues, saunaBookings, customerAdvances, posCredits, roomsData, dayClosures, currentUser } = useHotel();
  const { invoices, receipts } = useFinance();
  const { lang, dict } = useLanguage();
  
  const d = {
    ...dict.dashboard,
    ...(dict as any).reports
  };

  const [period, setPeriod] = useState<ReportPeriod>("today");
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [isDownloading, setIsDownloading] = useState(false);
  const activeRange = getDateRangeForPeriod(period, selectedDate, lang);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const res = await authFetch(`/api/reports/download?start=${encodeURIComponent(activeRange.start)}&end=${encodeURIComponent(activeRange.end)}`);
      if (!res.ok) throw new Error("Failed to download");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Hollywood_Hotel_Financial_Report_${activeRange.start}_to_${activeRange.end}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (e) {
      console.error(e);
      alert("Failed to download report. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  // Single source of truth: unified accounting engine (matches Finance & Accounting Hub 100%)
  const snapshot = useMemo(
    () =>
      computeFinancialSnapshot(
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

  const roomRev = snapshot.cash.roomCash;
  const conferenceRev = snapshot.cash.conferenceCash;
  const saunaRev = snapshot.cash.saunaCash;
  const diningRev = snapshot.cash.diningPosCash;
  const invoiceRev = snapshot.cash.invoiceReceiptsCash;
  const otherRev = snapshot.cash.otherRevenueCash;

  // Matches Finance Hub Revenues 100% (operating money collected, excluding unearned Customer Advances)
  const grossRevenue = snapshot.cash.collectedRevenues;
  const filteredExpenses = snapshot.ledger.expenseEntries;
  const totalExpenses = snapshot.cash.totalExpenses;
  const netProfit = snapshot.cash.collectedNetProfit;

  // Revenue Breakdown Array
  const revenueSources = [
    { label: d.roomBookings, value: roomRev, color: "bg-blue-500", text: "text-blue-600" },
    { label: "Conference & Events", value: conferenceRev, color: "bg-purple-500", text: "text-purple-600" },
    { label: "Sauna & Wellness", value: saunaRev, color: "bg-amber-500", text: "text-amber-600" },
    { label: d.diningPos, value: diningRev, color: "bg-orange-500", text: "text-orange-600" },
    { label: d.invoices || "Invoices (Paid)", value: invoiceRev, color: "bg-teal-500", text: "text-teal-600" },
    { label: d.otherCustom, value: otherRev, color: "bg-green-500", text: "text-green-600" },
  ].filter(r => r.value > 0).sort((a, b) => b.value - a.value);

  const expenseCategories = snapshot.accrual.expensesByCategory.map((e) => ({
    label: e.category || d.uncategorized,
    value: e.amount,
    count: e.count,
  }));

  const profitMarginPct =
    grossRevenue > 0 ? ((netProfit / grossRevenue) * 100).toFixed(1) : "0.0";

  // Detailed line-item revenue ledger (excluding unearned customer advance deposits to match Gross Revenue)
  const detailedRevenueRows = snapshot.ledger.inflowEntries
    .filter((row) => row.stream !== "Customer Advances")
    .map((row) => ({
      date: row.date,
      stream: row.stream,
      description: `${row.description} · ${row.paymentMethod}`,
      reference: row.reference,
      amount: row.amount,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const sortedExpenses = [...filteredExpenses].sort((a, b) =>
    (a.date || "").localeCompare(b.date || "")
  );

  return (
    <>
    <div className="print:hidden">
      {/* Header */}
      <div className="mb-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-4xl font-heading font-black text-black mb-2 flex items-center gap-3">
            <TrendingUp className="text-gold" size={36} /> {d.pageTitle}
          </h1>
          <p className="text-gray-600 font-medium text-lg">{d.pageSubtitle}</p>
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs">
            <CalendarDays size={13} className="text-amber-600" />
            <span className="font-bold text-amber-900">{activeRange.label}</span>
            <span className="text-amber-700/80 font-medium">({activeRange.shortRange})</span>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 no-print">
          {/* Period & Past-Day Filter */}
          <ReportDateFilterBar
            period={period}
            onPeriodChange={setPeriod}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            lang={lang}
          />
          <div className="flex items-center gap-2">
            <button 
              onClick={() => window.print()} 
              className="flex items-center gap-2 bg-gray-100 text-black px-4 py-3 rounded-xl font-bold hover:bg-gray-200 transition-colors"
            >
              <Printer size={18} /> {d.printReport}
            </button>
            <button 
              onClick={handleDownload}
              disabled={isDownloading}
              className="flex items-center gap-2 bg-black text-white px-5 py-3 rounded-xl font-bold hover:bg-gold hover:text-black transition-colors disabled:opacity-50"
            >
              <Download size={18} className={isDownloading ? "animate-bounce" : ""} /> 
              {isDownloading ? "Downloading..." : "Download CSV Report"}
            </button>
          </div>
        </div>
      </div>

      {/* 3 Primary Financial Cards — 100% Identical to Finance Hub & Admin/Manager */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-10">
        <div className="bg-black text-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-black shadow-sm">
          <p className="text-[11px] text-gold font-black uppercase tracking-widest mb-1.5">
            {d.grossRevenue || "Revenues"}
          </p>
          <h2 className="text-2xl sm:text-3xl font-heading font-black tabular-nums">
            RWF {grossRevenue.toLocaleString()}
          </h2>
          <p className="text-[11px] text-gray-400 font-medium mt-2">
            Collected operating cash (incl. bookings, excl. advances)
          </p>
        </div>

        <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border-2 border-gray-100 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <p className="text-[11px] text-gray-500 font-black uppercase tracking-widest">
              {d.totalExpenses || "Expenses"}
            </p>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
              {sortedExpenses.length} voucher{sortedExpenses.length === 1 ? "" : "s"}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-heading font-black text-red-600 tabular-nums">
            -RWF {totalExpenses.toLocaleString()}
          </h2>
          <p className="text-[11px] text-gray-500 font-medium mt-2">
            {grossRevenue > 0 ? Math.round((totalExpenses / grossRevenue) * 100) : 0}% expense ratio · Operating costs
          </p>
        </div>

        <div className={`bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border-2 shadow-xs ${netProfit >= 0 ? "border-gold/60" : "border-red-300"}`}>
          <p className="text-[11px] text-amber-800 font-black uppercase tracking-widest mb-1.5">
            {d.netProfit || "Net Profit"}
          </p>
          <h2 className={`text-2xl sm:text-3xl font-heading font-black tabular-nums ${netProfit >= 0 ? "text-black" : "text-red-600"}`}>
            {netProfit < 0 ? "-" : ""}RWF {Math.abs(netProfit).toLocaleString()}
          </h2>
          <p className="text-[11px] text-gray-500 font-medium mt-2">
            {profitMarginPct}% margin · Revenues minus Expenses
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10 page-break-inside-avoid">
        
        {/* Revenue Contributors (Money) */}
        <div className="bg-white rounded-3xl border-2 border-gray-100 p-8 shadow-[0_10px_30px_rgba(0,0,0,0.03)]">
          <h2 className="text-2xl font-black text-black mb-8">{d.revenueContributors}</h2>
          
          {revenueSources.length === 0 ? (
            <p className="text-center text-gray-400 font-medium py-10">{d.noRevenue}</p>
          ) : (
            <div className="space-y-6">
              {revenueSources.map((source, i) => {
                const pct = Math.round((source.value / grossRevenue) * 100);
                return (
                  <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}>
                    <div className="flex justify-between items-end mb-2">
                      <span className="font-bold text-gray-700">{source.label}</span>
                      <div className="text-right">
                        <span className={`font-black text-lg ${source.text}`}>RWF {source.value.toLocaleString()}</span>
                        <span className="text-xs text-gray-400 ml-2 font-bold">({pct}%)</span>
                      </div>
                    </div>
                    <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }} 
                        animate={{ width: `${pct}%` }} 
                        transition={{ duration: 0.9, ease: "easeOut" }} 
                        className={`h-full rounded-full ${source.color}`} 
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Expense Breakdown */}
        <div className="bg-white rounded-3xl border-2 border-gray-100 p-8 shadow-[0_10px_30px_rgba(0,0,0,0.03)]">
          <h2 className="text-2xl font-black text-black mb-8">{d.expenseBreakdown}</h2>
          
          {expenseCategories.length === 0 ? (
            <p className="text-center text-gray-400 font-medium py-10">{d.noExpenses}</p>
          ) : (
            <div className="space-y-6">
              {expenseCategories.map((cat, i) => {
                const pct = Math.round((cat.value / totalExpenses) * 100);
                return (
                  <motion.div key={i} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}>
                    <div className="flex justify-between items-end mb-2">
                      <span className="font-bold text-gray-700">{cat.label}</span>
                      <div className="text-right">
                        <span className="font-black text-lg text-red-600">RWF {cat.value.toLocaleString()}</span>
                        <span className="text-xs text-gray-400 ml-2 font-bold">({pct}%)</span>
                      </div>
                    </div>
                    <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }} 
                        animate={{ width: `${pct}%` }} 
                        transition={{ duration: 0.9, ease: "easeOut" }} 
                        className="h-full rounded-full bg-red-400" 
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>

    {/* ── Official Printed Financial Report (Hidden on Screen) ───────── */}
    <PrintableReportShell
      title={d.pageTitle || "Financial Report"}
      subtitle="Revenue Contributors, Operating Expenses & Net Profit Statement"
      periodLabel={activeRange.label}
      periodRange={activeRange.shortRange}
      preparedBy={currentUser?.displayName || currentUser?.email}
      preparedRole={currentUser?.role}
      summaryItems={[
        {
          label: d.grossRevenue || "Gross Revenue",
          value: `RWF ${grossRevenue.toLocaleString()}`,
          tone: "positive",
          note: `${detailedRevenueRows.length} transaction(s)`,
        },
        {
          label: d.totalExpenses || "Total Expenses",
          value: `RWF ${totalExpenses.toLocaleString()}`,
          tone: "negative",
          note: `${sortedExpenses.length} expense(s)`,
        },
        {
          label: d.netProfit || "Net Profit",
          value: `${netProfit < 0 ? "-" : ""}RWF ${Math.abs(netProfit).toLocaleString()}`,
          tone: netProfit >= 0 ? "accent" : "negative",
          note: `Margin: ${profitMarginPct}%`,
        },
      ]}
    >
      {/* 1. Summary by Revenue Stream & Expense Category */}
      <div className="grid grid-cols-2 gap-4">
        <PrintableSection
          title={d.revenueContributors || "Revenue Summary by Stream"}
          rightMeta={`Total: RWF ${grossRevenue.toLocaleString()}`}
        >
          <table className="w-full border-collapse border border-gray-300 text-[10px]">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Revenue Stream</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Share</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Amount (RWF)</th>
              </tr>
            </thead>
            <tbody>
              {revenueSources.length === 0 ? (
                <tr>
                  <td colSpan={3} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                    {d.noRevenue || "No revenue data for this period."}
                  </td>
                </tr>
              ) : (
                revenueSources.map((src, idx) => {
                  const pct = grossRevenue > 0 ? ((src.value / grossRevenue) * 100).toFixed(1) : "0.0";
                  return (
                    <tr key={idx}>
                      <td className="border border-gray-300 px-2 py-1 font-semibold">{src.label}</td>
                      <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{pct}%</td>
                      <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                        {src.value.toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-gray-100 font-black">
                <td className="border border-gray-300 px-2 py-1.5">Total Gross Revenue</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">100%</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                  {grossRevenue.toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </PrintableSection>

        <PrintableSection
          title={d.expenseBreakdown || "Expense Summary by Category"}
          rightMeta={`Total: RWF ${totalExpenses.toLocaleString()}`}
        >
          <table className="w-full border-collapse border border-gray-300 text-[10px]">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Category</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Items</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Share</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Amount (RWF)</th>
              </tr>
            </thead>
            <tbody>
              {expenseCategories.length === 0 ? (
                <tr>
                  <td colSpan={4} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                    {d.noExpenses || "No expenses logged for this period."}
                  </td>
                </tr>
              ) : (
                expenseCategories.map((cat, idx) => {
                  const pct = totalExpenses > 0 ? ((cat.value / totalExpenses) * 100).toFixed(1) : "0.0";
                  return (
                    <tr key={idx}>
                      <td className="border border-gray-300 px-2 py-1 font-semibold">{cat.label}</td>
                      <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{cat.count}</td>
                      <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{pct}%</td>
                      <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                        {cat.value.toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-gray-100 font-black">
                <td colSpan={2} className="border border-gray-300 px-2 py-1.5">Total Operating Expenses</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">100%</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                  {totalExpenses.toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </PrintableSection>
      </div>

      {/* 2. Detailed Revenue Ledger */}
      <PrintableSection
        title="Detailed Revenue Transactions"
        count={detailedRevenueRows.length}
        rightMeta={`Total: RWF ${grossRevenue.toLocaleString()}`}
      >
        <table className="w-full border-collapse border border-gray-300 text-[10px]">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="border border-gray-300 px-2 py-1.5 font-bold w-20">Date</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold w-32">Stream / Source</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold">Details / Guest / Notes</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold w-28">Ref / Period</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-right w-28">Amount (RWF)</th>
            </tr>
          </thead>
          <tbody>
            {detailedRevenueRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                  {d.noRevenue || "No revenue transactions recorded in this period."}
                </td>
              </tr>
            ) : (
              detailedRevenueRows.map((row, idx) => (
                <tr key={idx} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                  <td className="border border-gray-300 px-2 py-1 tabular-nums">{row.date || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 font-semibold">{row.stream}</td>
                  <td className="border border-gray-300 px-2 py-1">{row.description}</td>
                  <td className="border border-gray-300 px-2 py-1 font-mono text-[9px] text-gray-600">{row.reference || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                    {row.amount.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-black">
              <td colSpan={4} className="border border-gray-300 px-2 py-1.5 text-right">
                TOTAL REVENUE COLLECTED
              </td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                RWF {grossRevenue.toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>
      </PrintableSection>

      {/* 3. Detailed Expense Ledger */}
      <PrintableSection
        title="Detailed Operating Expenses"
        count={sortedExpenses.length}
        rightMeta={`Total: RWF ${totalExpenses.toLocaleString()}`}
      >
        <table className="w-full border-collapse border border-gray-300 text-[10px]">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="border border-gray-300 px-2 py-1.5 font-bold w-24">Date</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold w-36">Category</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold">Description</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-right w-28">Amount (RWF)</th>
            </tr>
          </thead>
          <tbody>
            {sortedExpenses.length === 0 ? (
              <tr>
                <td colSpan={4} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                  {d.noExpenses || "No expenses logged for this period."}
                </td>
              </tr>
            ) : (
              sortedExpenses.map((exp, idx) => (
                <tr key={exp.id || idx} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                  <td className="border border-gray-300 px-2 py-1 tabular-nums">
                    {(exp.date || "").slice(0, 10)}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 font-semibold">
                    {exp.category || d.uncategorized || "Uncategorized"}
                  </td>
                  <td className="border border-gray-300 px-2 py-1">{exp.description || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                    {(exp.amount || 0).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-black">
              <td colSpan={3} className="border border-gray-300 px-2 py-1.5 text-right">
                TOTAL OPERATING EXPENSES
              </td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                RWF {totalExpenses.toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>
      </PrintableSection>

      {/* 4. Net Reconciliation Box */}
      <div className="border-2 border-black rounded px-4 py-2.5 bg-gray-50 flex items-center justify-between print-avoid-break">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
            Net Financial Result ({activeRange.label})
          </p>
          <p className="text-[10px] text-gray-600">
            Gross Revenue (RWF {grossRevenue.toLocaleString()}) − Operating Expenses (RWF {totalExpenses.toLocaleString()})
          </p>
        </div>
        <div className="text-right">
          <p className={`text-base font-black tabular-nums ${netProfit >= 0 ? "text-black" : "text-red-700"}`}>
            {netProfit < 0 ? "-" : ""}RWF {Math.abs(netProfit).toLocaleString()}
          </p>
          <p className="text-[10px] font-bold text-gray-600">Profit Margin: {profitMarginPct}%</p>
        </div>
      </div>
    </PrintableReportShell>
    </>
  );
}
