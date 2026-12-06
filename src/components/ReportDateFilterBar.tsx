"use client";

import { ChevronLeft, ChevronRight, CalendarDays, RotateCcw } from "lucide-react";
import {
  ReportPeriod,
  getDateRangeForPeriod,
  getTodayIso,
  shiftIsoDate,
  shiftPeriodAnchor,
} from "@/lib/dateFilters";

interface ReportDateFilterBarProps {
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  selectedDate: string;
  onDateChange: (date: string) => void;
  lang?: string;
  compact?: boolean;
  align?: "left" | "right";
}

export default function ReportDateFilterBar({
  period,
  onPeriodChange,
  selectedDate,
  onDateChange,
  lang = "en",
  compact = false,
  align = "left",
}: ReportDateFilterBarProps) {
  const isRw = lang === "rw";
  const today = getTodayIso();
  const yesterday = shiftIsoDate(today, -1);
  const range = getDateRangeForPeriod(period, selectedDate, lang);

  const periods: { key: ReportPeriod; label: string }[] = [
    { key: "today", label: isRw ? "Uyu Munsi" : "Today" },
    { key: "week", label: isRw ? "Icyumweru" : "Week" },
    { key: "month", label: isRw ? "Ukwezi" : "Month" },
    { key: "quarter", label: isRw ? "Igihembwe" : "Quarter" },
  ];

  const handleSelectPeriod = (nextPeriod: ReportPeriod) => {
    onPeriodChange(nextPeriod);
    if (nextPeriod === "today") {
      onDateChange(today);
    }
  };

  const canStepForward =
    period === "today"
      ? selectedDate < today
      : shiftPeriodAnchor(selectedDate, period, 1) <= today ||
        getDateRangeForPeriod(period, shiftPeriodAnchor(selectedDate, period, 1), lang).start <= today;

  const isOnCurrentPeriod =
    period === "today"
      ? selectedDate === today
      : today >= range.start && today <= range.end;

  return (
    <div
      className={`flex flex-col gap-2 print:hidden no-print ${
        align === "right" ? "sm:items-end" : "items-start"
      }`}
    >
      {/* Top row: Today | Week | Month | Quarter */}
      <div className="inline-flex items-center bg-gray-100 border border-gray-200 p-1 rounded-2xl shadow-xs flex-wrap gap-0.5">
        {periods.map((p) => {
          const active = period === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => handleSelectPeriod(p.key)}
              className={`${
                compact ? "px-3 py-1.5 text-xs" : "px-3.5 py-2 text-xs sm:text-sm"
              } rounded-xl font-bold transition-all cursor-pointer ${
                active
                  ? "bg-black text-gold shadow-sm"
                  : "text-gray-600 hover:text-black hover:bg-white/70"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Second row: Past-day stepper directly under Today, or range stepper for Week/Month/Quarter */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2 py-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() =>
            onDateChange(shiftPeriodAnchor(selectedDate, period, -1))
          }
          title={
            period === "today"
              ? isRw ? "Umunsi ubanziriza" : "Previous day"
              : isRw ? "Igihe cyashize" : "Previous period"
          }
          aria-label={period === "today" ? "Previous day" : "Previous period"}
          className="p-1.5 rounded-lg text-gray-600 hover:text-black hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <ChevronLeft size={16} />
        </button>

        {period === "today" ? (
          <div className="flex items-center gap-1.5 px-1">
            <CalendarDays size={14} className="text-gold shrink-0" />
            <input
              type="date"
              value={selectedDate}
              max={today}
              aria-label={isRw ? "Hitamo itariki" : "Select report date"}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value);
              }}
              className="text-xs sm:text-sm font-bold text-black bg-transparent border-none focus:outline-none cursor-pointer"
            />
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2 text-xs font-bold text-black">
            <CalendarDays size={14} className="text-gold shrink-0" />
            <span>{range.label}</span>
            <span className="text-gray-400 font-medium hidden sm:inline">
              ({range.shortRange})
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={!canStepForward}
          onClick={() => {
            const next = shiftPeriodAnchor(selectedDate, period, 1);
            onDateChange(next > today ? today : next);
          }}
          title={
            period === "today"
              ? isRw ? "Umunsi ukurikira" : "Next day"
              : isRw ? "Igihe gikurikira" : "Next period"
          }
          aria-label={period === "today" ? "Next day" : "Next period"}
          className="p-1.5 rounded-lg text-gray-600 hover:text-black hover:bg-gray-100 transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
        >
          <ChevronRight size={16} />
        </button>

        {period === "today" ? (
          selectedDate === today ? (
            <button
              type="button"
              onClick={() => onDateChange(yesterday)}
              className="ml-1 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold transition-colors cursor-pointer"
            >
              {isRw ? "Ejo Hashize" : "Yesterday"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDateChange(today)}
              className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-black transition-colors cursor-pointer"
            >
              <RotateCcw size={11} />
              {isRw ? "Uyu Munsi" : "Today"}
            </button>
          )
        ) : (
          !isOnCurrentPeriod && (
            <button
              type="button"
              onClick={() => onDateChange(today)}
              className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-black transition-colors cursor-pointer"
            >
              <RotateCcw size={11} />
              {isRw ? "Ubu" : "Current"}
            </button>
          )
        )}
      </div>
    </div>
  );
}
