export type ReportPeriod = "today" | "week" | "month" | "quarter";

/**
 * Returns today's YYYY-MM-DD in Africa/Kigali timezone (UTC+2),
 * falling back to local ISO date if Intl timezone formatting fails.
 */
export function getTodayIso(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Kigali",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().split("T")[0];
  }
}

/**
 * Extracts a normalized YYYY-MM-DD string from ISO timestamps, date strings,
 * or parses standard date strings without timezone drift where possible.
 */
export function extractIsoDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();
  if (!trimmed) return null;

  const isoPrefix = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoPrefix) {
    return `${isoPrefix[1]}-${isoPrefix[2]}-${isoPrefix[3]}`;
  }

  const slashIso = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (slashIso) {
    return `${slashIso[1]}-${slashIso[2].padStart(2, "0")}-${slashIso[3].padStart(2, "0")}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Kigali",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(parsed);
  } catch {
    return parsed.toISOString().split("T")[0];
  }
}

function parseIsoParts(isoDate: string): { year: number; month: number; day: number } {
  const safe = extractIsoDate(isoDate) || getTodayIso();
  const [y, m, d] = safe.split("-").map((n) => parseInt(n, 10));
  return { year: y, month: m, day: d };
}

function toIsoFromUtcDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date by deltaDays using UTC calendar arithmetic.
 */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return toIsoFromUtcDate(utc);
}

/**
 * Shifts the period anchor backwards or forwards by one period unit
 * (1 day for "today", 7 days for "week", 1 month for "month", 3 months for "quarter").
 */
export function shiftPeriodAnchor(
  isoDate: string,
  period: ReportPeriod,
  direction: -1 | 1
): string {
  if (period === "today") return shiftIsoDate(isoDate, direction);
  if (period === "week") return shiftIsoDate(isoDate, direction * 7);

  const { year, month, day } = parseIsoParts(isoDate);
  const deltaMonths = period === "quarter" ? direction * 3 : direction;
  const targetFirst = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  const lastDayOfTarget = new Date(
    Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTarget);
  return toIsoFromUtcDate(
    new Date(Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth(), clampedDay))
  );
}

export function formatReadableDate(isoDate: string, lang?: string): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const d = new Date(Date.UTC(year, month - 1, day));
  const locale = lang === "rw" ? "rw-RW" : "en-US";
  return d.toLocaleDateString(locale, {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortMonthDay(isoDate: string, lang?: string, includeYear = false): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const d = new Date(Date.UTC(year, month - 1, day));
  const locale = lang === "rw" ? "rw-RW" : "en-US";
  return d.toLocaleDateString(locale, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  });
}

export interface PeriodDateRange {
  start: string;
  end: string;
  label: string;
  shortRange: string;
}

/**
 * Computes the inclusive [start, end] YYYY-MM-DD range and human-readable labels
 * for the given period and anchorDate.
 */
export function getDateRangeForPeriod(
  period: ReportPeriod,
  anchorDate: string,
  lang?: string
): PeriodDateRange {
  const safeAnchor = extractIsoDate(anchorDate) || getTodayIso();
  const today = getTodayIso();
  const isRw = lang === "rw";
  const { year, month, day } = parseIsoParts(safeAnchor);

  if (period === "today") {
    const yesterday = shiftIsoDate(today, -1);
    const formatted = formatReadableDate(safeAnchor, lang);
    let label = formatted;
    if (safeAnchor === today) {
      label = `${isRw ? "Uyu Munsi" : "Today"} · ${formatted}`;
    } else if (safeAnchor === yesterday) {
      label = `${isRw ? "Ejo Hashize" : "Yesterday"} · ${formatted}`;
    }
    return {
      start: safeAnchor,
      end: safeAnchor,
      label,
      shortRange: safeAnchor,
    };
  }

  if (period === "week") {
    const utc = new Date(Date.UTC(year, month - 1, day));
    const utcDay = utc.getUTCDay(); // 0 = Sun ... 6 = Sat
    const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
    const start = shiftIsoDate(safeAnchor, diffToMonday);
    const end = shiftIsoDate(start, 6);
    const sameYear = start.slice(0, 4) === end.slice(0, 4);
    const rangeStr = `${formatShortMonthDay(start, lang, !sameYear)} – ${formatShortMonthDay(end, lang, true)}`;
    return {
      start,
      end,
      label: `${isRw ? "Icyumweru" : "Week"} · ${rangeStr}`,
      shortRange: `${start} → ${end}`,
    };
  }

  if (period === "month") {
    const start = toIsoFromUtcDate(new Date(Date.UTC(year, month - 1, 1)));
    const end = toIsoFromUtcDate(new Date(Date.UTC(year, month, 0)));
    const locale = isRw ? "rw-RW" : "en-US";
    const monthTitle = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(locale, {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    });
    return {
      start,
      end,
      label: monthTitle,
      shortRange: `${formatShortMonthDay(start, lang)} – ${formatShortMonthDay(end, lang, true)}`,
    };
  }

  // quarter
  const qIndex = Math.floor((month - 1) / 3); // 0..3
  const qStartMonth = qIndex * 3 + 1;
  const start = toIsoFromUtcDate(new Date(Date.UTC(year, qStartMonth - 1, 1)));
  const end = toIsoFromUtcDate(new Date(Date.UTC(year, qStartMonth + 2, 0)));
  const rangeStr = `${formatShortMonthDay(start, lang)} – ${formatShortMonthDay(end, lang, true)}`;
  return {
    start,
    end,
    label: `Q${qIndex + 1} ${year}`,
    shortRange: rangeStr,
  };
}

/**
 * Checks whether dateStr falls within the inclusive date range for the given period & anchorDate.
 */
export function isDateInPeriod(
  dateStr: string | undefined | null,
  period: ReportPeriod,
  anchorDate: string
): boolean {
  const iso = extractIsoDate(dateStr);
  if (!iso) return false;
  const { start, end } = getDateRangeForPeriod(period, anchorDate);
  return iso >= start && iso <= end;
}
