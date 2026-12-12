"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import {
  formatReadableDate,
  getTodayIso,
  shiftIsoDate,
} from "@/lib/dateFilters";

interface CashierDateCalendarProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  posSalesByDate: Record<string, number>;
  saunaCountByDate: Record<string, number>;
  latestPosDate?: string | null;
  lang?: string;
}

function compactRwf(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}k`;
  return String(Math.round(amount));
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export default function CashierDateCalendar({
  selectedDate,
  onSelectDate,
  posSalesByDate,
  saunaCountByDate,
  latestPosDate,
  lang = "en",
}: CashierDateCalendarProps) {
  const isRw = lang === "rw";
  const todayIso = getTodayIso();
  const yesterdayIso = shiftIsoDate(todayIso, -1);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewYearMonth, setViewYearMonth] = useState<string>(() =>
    (selectedDate || todayIso).slice(0, 7)
  );

  // Keep calendar month synced when user switches via arrows/date input/past list
  const activeMonth = viewYearMonth;
  const [viewYear, viewMonth] = activeMonth.split("-").map((n) => parseInt(n, 10));

  const syncAndSelect = (iso: string) => {
    const clamped = iso > todayIso ? todayIso : iso;
    onSelectDate(clamped);
    setViewYearMonth(clamped.slice(0, 7));
  };

  const stepMonth = (delta: -1 | 1) => {
    const d = new Date(Date.UTC(viewYear, viewMonth - 1 + delta, 1));
    const nextYm = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
    if (nextYm > todayIso.slice(0, 7)) return;
    setViewYearMonth(nextYm);
  };

  const monthHeading = useMemo(() => {
    const d = new Date(Date.UTC(viewYear, viewMonth - 1, 1));
    return d.toLocaleDateString(isRw ? "rw-RW" : "en-US", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth, isRw]);

  const calendarCells = useMemo(() => {
    const firstUtc = new Date(Date.UTC(viewYear, viewMonth - 1, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
    // Monday = 0 ... Sunday = 6
    const jsDay = firstUtc.getUTCDay();
    const leadingBlanks = jsDay === 0 ? 6 : jsDay - 1;

    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        iso: `${viewYear}-${pad2(viewMonth)}-${pad2(day)}`,
        day,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedBadgeLabel =
    selectedDate === todayIso
      ? `${isRw ? "Uyu Munsi" : "Today"} · ${formatReadableDate(selectedDate, lang)}`
      : selectedDate === yesterdayIso
      ? `${isRw ? "Ejo Hashize" : "Yesterday"} · ${formatReadableDate(selectedDate, lang)}`
      : formatReadableDate(selectedDate, lang);

  const canGoNextMonth = viewYearMonth < todayIso.slice(0, 7);

  const weekdays = isRw
    ? ["Mbe", "Kab", "Gat", "Kan", "Gatn", "Gatd", "Cym"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="space-y-3 print:hidden">
      {/* Main Date Navigation Bar */}
      <div className="bg-white border-2 border-gray-100 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-xl p-1">
            <button
              type="button"
              onClick={() => syncAndSelect(shiftIsoDate(selectedDate, -1))}
              title={isRw ? "Umunsi ubanziriza" : "Previous day"}
              aria-label="Previous day"
              className="p-2 rounded-lg text-gray-600 hover:text-black hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex items-center gap-1.5 px-2">
              <CalendarDays size={15} className="text-yellow-600 shrink-0" />
              <input
                type="date"
                value={selectedDate}
                max={todayIso}
                aria-label={isRw ? "Hitamo itariki" : "Pick date"}
                onChange={(e) => {
                  if (e.target.value) syncAndSelect(e.target.value);
                }}
                className="text-xs sm:text-sm font-black text-black bg-transparent border-none focus:outline-none cursor-pointer"
              />
            </div>

            <button
              type="button"
              disabled={selectedDate >= todayIso}
              onClick={() => syncAndSelect(shiftIsoDate(selectedDate, 1))}
              title={isRw ? "Umunsi ukurikira" : "Next day"}
              aria-label="Next day"
              className="p-2 rounded-lg text-gray-600 hover:text-black hover:bg-white transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-black text-amber-950">
            {selectedBadgeLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDate !== todayIso ? (
            <button
              type="button"
              onClick={() => syncAndSelect(todayIso)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black hover:bg-gold hover:text-black text-white text-xs font-black transition-colors cursor-pointer"
            >
              <RotateCcw size={13} /> {isRw ? "Garuka Uyu Munsi" : "Back to Today"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => syncAndSelect(yesterdayIso)}
              className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors cursor-pointer"
            >
              {isRw ? "Ejo Hashize" : "Yesterday"}
            </button>
          )}

          {latestPosDate && latestPosDate !== selectedDate && (
            <button
              type="button"
              onClick={() => syncAndSelect(latestPosDate)}
              className="px-3 py-2 rounded-xl bg-yellow-50 hover:bg-yellow-100 border border-yellow-300 text-yellow-900 text-xs font-bold transition-colors cursor-pointer"
            >
              {isRw ? `Raporo iheruka (${latestPosDate})` : `Latest POS (${latestPosDate})`}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!calendarOpen) setViewYearMonth(selectedDate.slice(0, 7));
              setCalendarOpen((o) => !o);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border ${
              calendarOpen
                ? "bg-black text-gold border-black shadow-sm"
                : "bg-white hover:bg-gray-50 text-black border-gray-300"
            }`}
          >
            <CalendarDays size={14} />
            <span>
              {calendarOpen
                ? isRw ? "Funga Kalendari" : "Hide Calendar"
                : isRw ? "Kalendari y'Iminsi" : "Open Calendar"}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Interactive Month Calendar (Instant zero-jank render on mobile) */}
      {calendarOpen && (
        <div className="bg-white border-2 border-gray-100 rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-sm">
          {/* Month Header */}
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              className="p-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-black transition-colors cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="text-center">
              <h3 className="text-sm sm:text-lg font-black text-black capitalize">
                {monthHeading}
              </h3>
              <p className="text-[10px] sm:text-[11px] text-gray-500 font-medium">
                {isRw
                  ? "Kanda ku munsi urebe ibyacurujwe"
                  : "Tap any day to view POS & Sauna"}
              </p>
            </div>
            <button
              type="button"
              disabled={!canGoNextMonth}
              onClick={() => stepMonth(1)}
              className="p-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-black transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5">
            {weekdays.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] sm:text-xs font-black uppercase tracking-wider text-gray-400 py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-11 sm:h-14" />;
              }
              const isFuture = cell.iso > todayIso;
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;
              const posSales = posSalesByDate[cell.iso] || 0;
              const saunaCount = saunaCountByDate[cell.iso] || 0;
              const hasPos = posSales > 0;
              const hasSauna = saunaCount > 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isFuture}
                  onClick={() => {
                    syncAndSelect(cell.iso);
                  }}
                  title={
                    hasPos
                      ? `${cell.iso}: POS RWF ${posSales.toLocaleString()}${hasSauna ? ` · ${saunaCount} sauna` : ""}`
                      : cell.iso
                  }
                  className={`h-11 sm:h-14 rounded-lg sm:rounded-xl p-1 sm:p-1.5 flex flex-col items-center justify-between transition-colors text-[11px] sm:text-xs border ${
                    isFuture
                      ? "bg-gray-50/40 text-gray-300 border-transparent cursor-not-allowed"
                      : isSelected
                      ? "bg-black text-gold border-black shadow-sm cursor-pointer"
                      : hasPos
                      ? "bg-yellow-50/80 hover:bg-yellow-100 text-black border-yellow-300 cursor-pointer"
                      : "bg-white hover:bg-gray-50 text-gray-700 border-gray-100 cursor-pointer"
                  } ${isToday && !isSelected ? "ring-2 ring-black/70" : ""}`}
                >
                  <span className={`font-black leading-none ${isSelected ? "text-white" : ""}`}>
                    {cell.day}
                  </span>

                  <div className="flex flex-col items-center gap-0.5 w-full">
                    {hasPos && (
                      <span
                        className={`text-[8px] sm:text-[9px] font-black leading-none truncate max-w-full ${
                          isSelected ? "text-gold" : "text-emerald-700"
                        }`}
                      >
                        {compactRwf(posSales)}
                      </span>
                    )}
                    <div className="flex items-center gap-0.5">
                      {hasPos && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? "bg-gold" : "bg-yellow-500"
                          }`}
                        />
                      )}
                      {hasSauna && (
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-2 h-2 rounded-full bg-yellow-500" />
                {isRw ? "Raporo ya POS" : "POS Report"}
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-2 h-2 rounded-full bg-orange-500" />
                {isRw ? "Sauna" : "Sauna"}
              </span>
            </div>
            <span className="font-bold text-gray-400">
              {Object.keys(posSalesByDate).length}{" "}
              {isRw ? "iminsi ifite POS" : "POS days"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
