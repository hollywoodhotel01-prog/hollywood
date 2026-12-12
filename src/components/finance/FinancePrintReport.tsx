"use client";

import React from "react";
import {
  FinancialSnapshot,
  PAYMENT_METHODS_ORDER,
} from "@/lib/accountingEngine";
import { DayClosure } from "@/types/finance";
import PrintableReportShell, {
  PrintableSection,
} from "@/components/reports/PrintableReportShell";
import { extractIsoDate } from "@/lib/dateFilters";

interface FinancePrintReportProps {
  snapshot: FinancialSnapshot;
  preparedBy?: string;
  preparedRole?: string;
  dayClosure?: DayClosure | null;
}

function FinancePrintReport({
  snapshot,
  preparedBy,
  preparedRole,
  dayClosure,
}: FinancePrintReportProps) {
  const { cash, accrual, kpis, advances, receivables, tax, ledger, range } = snapshot;

  return (
    <PrintableReportShell
      title="Executive Financial & Accounting Statement"
      subtitle="Cash Reconciliation, USALI Departmental P&L, RRA VAT (18%), AR Aging & Customer Advances"
      periodLabel={range.label}
      periodRange={range.shortRange}
      preparedBy={preparedBy}
      preparedRole={preparedRole}
      summaryItems={[
        {
          label: "Net Cash Inflow",
          value: `RWF ${cash.netCashInflow.toLocaleString()}`,
          tone: "positive",
          note:
            cash.refundsOutflow > 0
              ? `Gross ${cash.grossCashInflow.toLocaleString()} − Refunds ${cash.refundsOutflow.toLocaleString()}`
              : "All cash, MoMo, bank & card",
        },
        {
          label: "Earned Revenue (USALI)",
          value: `RWF ${accrual.totalEarnedRevenue.toLocaleString()}`,
          tone: "neutral",
          note: `Occ ${kpis.occupancyPct}% · ADR ${kpis.adr.toLocaleString()} · RevPAR ${kpis.revPar.toLocaleString()}`,
        },
        {
          label: "Operating Expenses",
          value: `RWF ${cash.totalExpenses.toLocaleString()}`,
          tone: "negative",
          note: `${ledger.expenseEntries.length} expense voucher(s) · ${kpis.expenseRatioPct}% ratio`,
        },
        {
          label: "Net Cash / GOP",
          value: `RWF ${cash.netCashFlow.toLocaleString()}`,
          tone: cash.netCashFlow >= 0 ? "positive" : "negative",
          note: `GOP: RWF ${accrual.gop.toLocaleString()} (${accrual.gopMarginPct}%)`,
        },
      ]}
      signatories={[
        "Prepared By (Hotel Accountant)",
        "Audited & Approved By (General Manager / Director)",
      ]}
    >
      {/* 1. Payment Method Cash Reconciliation */}
      <PrintableSection
        title="1. Cash & Payment Channel Reconciliation"
        rightMeta={
          dayClosure?.status === "Closed"
            ? `Day Closed by ${dayClosure.closedBy} · Variance: RWF ${dayClosure.variance.toLocaleString()}`
            : `Net Expected Cash Flow: RWF ${cash.netCashFlow.toLocaleString()}`
        }
      >
        <table className="w-full border-collapse border border-gray-300 text-[10px]">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="border border-gray-300 px-2 py-1.5 font-bold">Payment Channel</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Txns</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Inflows (RWF)</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Outflows (RWF)</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Expected Net (RWF)</th>
            </tr>
          </thead>
          <tbody>
            {PAYMENT_METHODS_ORDER.map((m, idx) => {
              const pm = cash.byPaymentMethod[m];
              return (
                <tr key={m} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                  <td className="border border-gray-300 px-2 py-1 font-semibold">{pm.method}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{pm.transactionCount}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{pm.inflow.toLocaleString()}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{pm.outflow.toLocaleString()}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">{pm.net.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-black">
              <td className="border border-gray-300 px-2 py-1.5">TOTAL ALL CHANNELS</td>
              <td className="border border-gray-300 px-2 py-1.5 text-center tabular-nums">
                {PAYMENT_METHODS_ORDER.reduce((s, m) => s + cash.byPaymentMethod[m].transactionCount, 0)}
              </td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">{cash.grossCashInflow.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                {(cash.totalExpenses + cash.refundsOutflow).toLocaleString()}
              </td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">RWF {cash.netCashFlow.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
      </PrintableSection>

      {/* 2. USALI Departmental Profit & Loss Statement */}
      <PrintableSection
        title="2. USALI Departmental Profit & Loss Statement"
        rightMeta={`GOP: RWF ${accrual.gop.toLocaleString()} (${accrual.gopMarginPct}%)`}
      >
        <table className="w-full border-collapse border border-gray-300 text-[10px]">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="border border-gray-300 px-2 py-1.5 font-bold">Department / Line Item</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Cash Collected (RWF)</th>
              <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Earned Revenue (RWF)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-gray-300 px-2 py-1 font-semibold">Rooms &amp; Accommodation</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cash.roomCash.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-bold">{accrual.roomsEarned.toLocaleString()}</td>
            </tr>
            <tr className="bg-gray-50/50">
              <td className="border border-gray-300 px-2 py-1 font-semibold">Food &amp; Beverage (POS Dining &amp; Bar)</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cash.diningPosCash.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-bold">{accrual.diningEarned.toLocaleString()}</td>
            </tr>
            <tr>
              <td className="border border-gray-300 px-2 py-1 font-semibold">Sauna &amp; Wellness</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cash.saunaCash.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-bold">{accrual.saunaEarned.toLocaleString()}</td>
            </tr>
            <tr className="bg-gray-50/50">
              <td className="border border-gray-300 px-2 py-1 font-semibold">Conference &amp; Events</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cash.conferenceCash.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-bold">{accrual.conferenceEarned.toLocaleString()}</td>
            </tr>
            <tr>
              <td className="border border-gray-300 px-2 py-1 font-semibold">Corporate Invoices / Receipts (Non-Room)</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cash.invoiceReceiptsCash.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-bold">{accrual.nonBookingInvoicesEarned.toLocaleString()}</td>
            </tr>
            <tr className="bg-gray-50/50">
              <td className="border border-gray-300 px-2 py-1 font-semibold">Other Operating Revenue</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cash.otherRevenueCash.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-bold">{accrual.otherEarned.toLocaleString()}</td>
            </tr>
            <tr>
              <td className="border border-gray-300 px-2 py-1 font-semibold">Customer Advance Deposits (Unearned Cash)</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cash.directAdvancesCash.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums text-gray-500">0 (Liability)</td>
            </tr>
            <tr className="bg-gray-100 font-black">
              <td className="border border-gray-300 px-2 py-1.5">TOTAL REVENUE / INFLOW</td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">RWF {cash.netCashInflow.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">RWF {accrual.totalEarnedRevenue.toLocaleString()}</td>
            </tr>
            <tr>
              <td className="border border-gray-300 px-2 py-1 font-semibold text-red-700">Less: Total Operating Expenses</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums text-red-700">-RWF {cash.totalExpenses.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1 text-right tabular-nums text-red-700">-RWF {accrual.totalOperatingExpenses.toLocaleString()}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-black">
              <td className="border border-gray-300 px-2 py-1.5">NET CASH FLOW / GROSS OPERATING PROFIT (GOP)</td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">RWF {cash.netCashFlow.toLocaleString()}</td>
              <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">
                RWF {accrual.gop.toLocaleString()} ({accrual.gopMarginPct}%)
              </td>
            </tr>
          </tfoot>
        </table>
      </PrintableSection>

      {/* 3. RRA VAT (18%) & Balance Sheet Controls */}
      <PrintableSection
        title="3. RRA VAT (18%) Tax Summary & Balance Sheet Controls"
        rightMeta={`Est. Output VAT: RWF ${tax.totalEstimatedOutputVat.toLocaleString()}`}
      >
        <div className="grid grid-cols-2 gap-3 text-[10px]">
          <table className="w-full border-collapse border border-gray-300">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1 font-bold">RRA VAT Component (18%)</th>
                <th className="border border-gray-300 px-2 py-1 font-bold text-right">Amount (RWF)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-2 py-1">Official Invoiced VAT (Explicit)</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-semibold">{tax.invoicedOutputVat.toLocaleString()}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1">Operational VAT-Incl. Est. (18/118)</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-semibold">{tax.estimatedOperationalVat.toLocaleString()}</td>
              </tr>
              <tr className="bg-gray-100 font-black">
                <td className="border border-gray-300 px-2 py-1">Total Estimated Output VAT</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">RWF {tax.totalEstimatedOutputVat.toLocaleString()}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1">Net Revenue Ex-VAT</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{tax.totalNetRevenueExVat.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>

          <table className="w-full border-collapse border border-gray-300">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1 font-bold">Receivables &amp; Unearned Controls</th>
                <th className="border border-gray-300 px-2 py-1 font-bold text-right">Amount (RWF)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-2 py-1">Total Accounts Receivable ({receivables.items.length})</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-semibold">{receivables.totalReceivables.toLocaleString()}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1">Overdue Receivables (&gt; 0 days)</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums text-red-700 font-semibold">{receivables.overdueReceivables.toLocaleString()}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1">Customer Advances Held (Unearned)</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-semibold">{advances.totalUnearnedLiability.toLocaleString()}</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-2 py-1">Hospitality Occupancy / RevPAR</td>
                <td className="border border-gray-300 px-2 py-1 text-right tabular-nums font-semibold">
                  {kpis.occupancyPct}% · RWF {kpis.revPar.toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </PrintableSection>

      {/* 4. Cash Collections Ledger */}
      <PrintableSection
        title="4. Period Cash Collections Ledger"
        count={ledger.inflowEntries.length}
        rightMeta={`Gross Inflow: RWF ${cash.grossCashInflow.toLocaleString()}`}
      >
        <table className="w-full border-collapse border border-gray-300 text-[10px]">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="border border-gray-300 px-2 py-1 font-bold">Date</th>
              <th className="border border-gray-300 px-2 py-1 font-bold">Stream</th>
              <th className="border border-gray-300 px-2 py-1 font-bold">Description</th>
              <th className="border border-gray-300 px-2 py-1 font-bold">Method</th>
              <th className="border border-gray-300 px-2 py-1 font-bold">Ref</th>
              <th className="border border-gray-300 px-2 py-1 font-bold text-right">Amount (RWF)</th>
            </tr>
          </thead>
          <tbody>
            {ledger.inflowEntries.length === 0 ? (
              <tr>
                <td colSpan={6} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                  No cash inflows recorded in this period.
                </td>
              </tr>
            ) : (
              ledger.inflowEntries.map((row, idx) => (
                <tr key={`${row.id}-${idx}`} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                  <td className="border border-gray-300 px-2 py-1 tabular-nums">{row.date}</td>
                  <td className="border border-gray-300 px-2 py-1 font-semibold">{row.stream}</td>
                  <td className="border border-gray-300 px-2 py-1">{row.description}</td>
                  <td className="border border-gray-300 px-2 py-1">{row.paymentMethod}</td>
                  <td className="border border-gray-300 px-2 py-1 font-mono text-[9px]">{row.reference}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">{row.amount.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </PrintableSection>

      {/* 5. Operating Expenses Ledger */}
      <PrintableSection
        title="5. Period Operating Expenses"
        count={ledger.expenseEntries.length}
        rightMeta={`Total Expenses: RWF ${cash.totalExpenses.toLocaleString()}`}
      >
        <table className="w-full border-collapse border border-gray-300 text-[10px]">
          <thead>
            <tr className="bg-gray-100 text-left">
              <th className="border border-gray-300 px-2 py-1 font-bold">Date</th>
              <th className="border border-gray-300 px-2 py-1 font-bold">USALI Category</th>
              <th className="border border-gray-300 px-2 py-1 font-bold">Description</th>
              <th className="border border-gray-300 px-2 py-1 font-bold">Method / Ref</th>
              <th className="border border-gray-300 px-2 py-1 font-bold text-right">Amount (RWF)</th>
            </tr>
          </thead>
          <tbody>
            {ledger.expenseEntries.length === 0 ? (
              <tr>
                <td colSpan={5} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                  No expenses recorded in this period.
                </td>
              </tr>
            ) : (
              ledger.expenseEntries.map((e, idx) => (
                <tr key={`${e.id}-${idx}`} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                  <td className="border border-gray-300 px-2 py-1 tabular-nums">{extractIsoDate(e.date) || e.date}</td>
                  <td className="border border-gray-300 px-2 py-1 font-semibold">{e.category}</td>
                  <td className="border border-gray-300 px-2 py-1">{e.description}</td>
                  <td className="border border-gray-300 px-2 py-1">
                    {e.paymentMethod || "Cash"}
                    {e.reference ? ` · ${e.reference}` : ""}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">{e.amount.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </PrintableSection>
    </PrintableReportShell>
  );
}

export default React.memo(FinancePrintReport);
