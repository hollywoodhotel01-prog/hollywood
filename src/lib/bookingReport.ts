import type {
  Booking,
  ConferenceBooking,
  InHouseGuest,
  SaunaBooking,
} from "@/context/HotelContext";
import { extractIsoDate } from "@/lib/dateFilters";
import {
  getBookingCollectedAmount,
  getEventCollectedAmount,
  getSaunaCollectedAmount,
  getSaunaEarnedAmount,
  isActiveSaunaSession,
} from "@/lib/financeCalculations";

export type BookingReportCategory = "Room" | "Event" | "Sauna";

export interface MonthlyBookingReportRow {
  category: BookingReportCategory;
  id: string;
  guestName: string;
  phone: string;
  details: string;
  date: string;
  endDate?: string;
  guests: number;
  status: string;
  paymentStatus: string;
  totalValue: number;
  moneyBrought: number;
}

export interface CategoryBreakdown {
  category: BookingReportCategory;
  label: string;
  bookingsCount: number;
  guests: number;
  totalValue: number;
  moneyBrought: number;
}

export interface MonthlyBookingReport {
  month: string;
  monthLabel: string;
  totalBookings: number;
  totalGuests: number;
  totalValue: number;
  totalMoneyBrought: number;
  outstandingBalance: number;
  categories: CategoryBreakdown[];
  rows: MonthlyBookingReportRow[];
}

export function formatMonthLabel(monthIso: string): string {
  const match = monthIso.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthIso;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}

export function shiftMonthIso(monthIso: string, deltaMonths: number): string {
  const match = monthIso.match(/^(\d{4})-(\d{2})$/);
  const now = new Date();
  const year = match ? parseInt(match[1], 10) : now.getFullYear();
  const month = match ? parseInt(match[2], 10) : now.getMonth() + 1;
  const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function buildMonthlyBookingReport(params: {
  month: string;
  bookings: Booking[];
  conferenceBookings: ConferenceBooking[];
  saunaBookings: SaunaBooking[];
  inHouseGuests: InHouseGuest[];
  includePending?: boolean;
  invoicePaidByBookingId?: Map<string, number>;
}): MonthlyBookingReport {
  const {
    month,
    bookings,
    conferenceBookings,
    saunaBookings,
    inHouseGuests,
    includePending = false,
    invoicePaidByBookingId,
  } = params;

  const rows: MonthlyBookingReportRow[] = [];

  // 1. Room Bookings
  let roomCount = 0;
  let roomGuests = 0;
  let roomValue = 0;
  let roomBrought = 0;

  for (const b of bookings) {
    if (b.status === "Cancelled") continue;
    if (!includePending && b.status === "Pending") continue;
    const dateKey = extractIsoDate(b.checkIn) || extractIsoDate(b.advanceDate);
    if (!dateKey || !dateKey.startsWith(month)) continue;

    const matchedGuest = inHouseGuests.find(
      (g) =>
        g.fullName?.toLowerCase().trim() === b.guestName?.toLowerCase().trim() &&
        extractIsoDate(g.checkIn) === extractIsoDate(b.checkIn)
    );
    const guests = Math.max(1, matchedGuest?.guestCount || b.numberOfRooms || 1);
    const totalValue = Math.max(0, Number(b.amount) || 0);
    const invoicedPaid = invoicePaidByBookingId?.get(b.id);
    const moneyBrought =
      invoicedPaid !== undefined
        ? Math.min(totalValue, Math.max(0, invoicedPaid))
        : getBookingCollectedAmount({
            status: b.status,
            paymentStatus: b.paymentStatus,
            amount: totalValue,
            advancePaid: b.advancePaid,
          });
    const derivedPaymentStatus =
      invoicedPaid !== undefined
        ? totalValue > 0 && moneyBrought >= totalValue
          ? "Full Paid"
          : moneyBrought > 0
          ? "Partially Paid"
          : "Not Yet Paid"
        : b.paymentStatus ||
          (totalValue > 0 && moneyBrought >= totalValue
            ? "Full Paid"
            : moneyBrought > 0
            ? "Partially Paid"
            : "Not Yet Paid");

    roomCount += 1;
    roomGuests += guests;
    roomValue += totalValue;
    roomBrought += moneyBrought;

    rows.push({
      category: "Room",
      id: b.id,
      guestName: b.guestName || "Guest",
      phone: b.phone || "",
      details: `${b.numberOfRooms || 1}x ${b.roomType} (${b.days || 1}d)`,
      date: extractIsoDate(b.checkIn) || dateKey,
      endDate: extractIsoDate(b.checkOut) || undefined,
      guests,
      status: b.status,
      paymentStatus: derivedPaymentStatus,
      totalValue,
      moneyBrought,
    });
  }

  // 2. Event Bookings
  let eventCount = 0;
  let eventGuests = 0;
  let eventValue = 0;
  let eventBrought = 0;

  for (const c of conferenceBookings) {
    if (c.status === "Declined") continue;
    if (!includePending && c.status === "Pending") continue;
    const dateKey = extractIsoDate(c.date);
    if (!dateKey || !dateKey.startsWith(month)) continue;

    const guests = Math.max(0, Number(c.guests) || 0);
    const totalValue = Math.max(0, Number(c.amount) || 0);
    const moneyBrought = getEventCollectedAmount(c);

    eventCount += 1;
    eventGuests += guests;
    eventValue += totalValue;
    eventBrought += moneyBrought;

    rows.push({
      category: "Event",
      id: c.id,
      guestName: c.contactName || "Organizer",
      phone: c.phone || "",
      details: c.eventType || "Conference / Event",
      date: dateKey,
      guests,
      status: c.status,
      paymentStatus: c.paymentStatus || "Not Yet Paid",
      totalValue,
      moneyBrought,
    });
  }

  // 3. Sauna Bookings
  let saunaCount = 0;
  let saunaGuests = 0;
  let saunaValue = 0;
  let saunaBrought = 0;

  for (const s of saunaBookings) {
    if (s.status === "Cancelled") continue;
    if (!includePending && !isActiveSaunaSession(s.status)) continue;
    const dateKey = extractIsoDate(s.date);
    if (!dateKey || !dateKey.startsWith(month)) continue;

    const guests = Math.max(1, Number(s.guests) || 1);
    const totalValue = isActiveSaunaSession(s.status)
      ? getSaunaEarnedAmount(s)
      : Math.max(0, Number(s.amount) || (Number(s.price) || 0) * guests);
    const moneyBrought = getSaunaCollectedAmount(s);

    saunaCount += 1;
    saunaGuests += guests;
    saunaValue += totalValue;
    saunaBrought += moneyBrought;

    rows.push({
      category: "Sauna",
      id: s.id,
      guestName: s.guestName || "Guest",
      phone: s.phone || "",
      details: `${s.sessionType}${s.timeSlot ? ` (${s.timeSlot})` : ""}`,
      date: dateKey,
      guests,
      status: s.status,
      paymentStatus: s.paymentStatus || "Not Yet Paid",
      totalValue,
      moneyBrought,
    });
  }

  // Sort rows newest date first inside the report
  rows.sort((a, b) => b.date.localeCompare(a.date));

  const categories: CategoryBreakdown[] = [
    {
      category: "Room",
      label: "Room Bookings",
      bookingsCount: roomCount,
      guests: roomGuests,
      totalValue: roomValue,
      moneyBrought: roomBrought,
    },
    {
      category: "Event",
      label: "Event Bookings",
      bookingsCount: eventCount,
      guests: eventGuests,
      totalValue: eventValue,
      moneyBrought: eventBrought,
    },
    {
      category: "Sauna",
      label: "Sauna Bookings",
      bookingsCount: saunaCount,
      guests: saunaGuests,
      totalValue: saunaValue,
      moneyBrought: saunaBrought,
    },
  ];

  const totalBookings = roomCount + eventCount + saunaCount;
  const totalGuests = roomGuests + eventGuests + saunaGuests;
  const totalValue = roomValue + eventValue + saunaValue;
  const totalMoneyBrought = roomBrought + eventBrought + saunaBrought;

  return {
    month,
    monthLabel: formatMonthLabel(month),
    totalBookings,
    totalGuests,
    totalValue,
    totalMoneyBrought,
    outstandingBalance: Math.max(0, totalValue - totalMoneyBrought),
    categories,
    rows,
  };
}

function csvCell(value: unknown): string {
  const str = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function csvRow(cells: unknown[]): string {
  return cells.map(csvCell).join(",") + "\n";
}

export function generateMonthlyBookingCsv(report: MonthlyBookingReport): string {
  let csv = "\uFEFF"; // UTF-8 BOM for clean Excel opening
  csv += csvRow(["Hollywood Hotel - Monthly Booking Report", report.monthLabel]);
  csv += csvRow(["Month", report.month]);
  csv += csvRow(["Total Bookings", report.totalBookings]);
  csv += csvRow(["Total Guests", report.totalGuests]);
  csv += csvRow(["Money Brought (Collected RWF)", report.totalMoneyBrought]);
  csv += csvRow(["Total Booking Value (RWF)", report.totalValue]);
  csv += csvRow(["Outstanding Balance (RWF)", report.outstandingBalance]);
  csv += "\n";

  csv += csvRow(["CATEGORY BREAKDOWN"]);
  csv += csvRow([
    "Category",
    "Bookings Count",
    "Total Guests",
    "Total Booking Value (RWF)",
    "Money Brought (RWF)",
  ]);
  for (const cat of report.categories) {
    csv += csvRow([
      cat.label,
      cat.bookingsCount,
      cat.guests,
      cat.totalValue,
      cat.moneyBrought,
    ]);
  }
  csv += "\n";

  csv += csvRow(["BOOKING DETAILS"]);
  csv += csvRow([
    "Category",
    "Ref ID",
    "Guest / Contact",
    "Phone",
    "Details",
    "Date / Check-In",
    "Check-Out",
    "Guests",
    "Status",
    "Payment Status",
    "Total Value (RWF)",
    "Money Brought (RWF)",
  ]);
  for (const row of report.rows) {
    csv += csvRow([
      row.category,
      row.id,
      row.guestName,
      row.phone,
      row.details,
      row.date,
      row.endDate || "",
      row.guests,
      row.status,
      row.paymentStatus,
      row.totalValue,
      row.moneyBrought,
    ]);
  }

  return csv;
}
