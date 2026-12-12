import type {
  Booking,
  ConferenceBooking,
  InHouseGuest,
  SaunaBooking,
} from "@/context/HotelContext";
import { extractIsoDate } from "@/lib/dateFilters";
import {
  getBookingCollectedAmount,
  getBookingUnpaidBalance,
  getEventCollectedAmount,
  getEventUnpaidBalance,
  getSaunaCollectedAmount,
  getSaunaEarnedAmount,
  getSaunaUnpaidBalance,
} from "@/lib/financeCalculations";

export type DueCategory =
  | "overdue"
  | "due_today"
  | "arrival_due"
  | "in_house"
  | "upcoming_open";

export interface RoomDueClassification {
  category: DueCategory;
  isStrictlyDue: boolean;
  daysOverdue: number;
  urgencyLabel: string;
  dueDateIso: string;
  inHouseGuest?: InHouseGuest;
}

export interface DueBookingItem {
  uid: string;
  kind: "room" | "event" | "sauna";
  id: string;
  guestName: string;
  phone?: string;
  email?: string;
  summary: string;
  dateLabel: string;
  dueDateIso: string;
  status: string;
  category: DueCategory;
  isStrictlyDue: boolean;
  daysOverdue: number;
  urgencyLabel: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: string;
  inHouseGuest?: InHouseGuest;
  roomBooking?: Booking;
  eventBooking?: ConferenceBooking;
  saunaBooking?: SaunaBooking;
}

/**
 * Normalizes a guest name for case-insensitive, whitespace-normalized comparison.
 */
export function normalizeGuestName(name?: string): string {
  return (name || "").toLowerCase().trim().replace(/\s+/g, " ");
}

/**
 * Strips non-digit characters from a phone number for comparison.
 */
export function normalizeGuestPhone(phone?: string): string {
  return (phone || "").replace(/\D+/g, "");
}

/**
 * Computes whole calendar day difference (toIso - fromIso) using UTC calendar dates.
 */
export function diffIsoDays(fromIso: string, toIso: string): number {
  const fromNorm = extractIsoDate(fromIso);
  const toNorm = extractIsoDate(toIso);
  if (!fromNorm || !toNorm) return 0;
  const [fy, fm, fd] = fromNorm.split("-").map((n) => parseInt(n, 10));
  const [ty, tm, td] = toNorm.split("-").map((n) => parseInt(n, 10));
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Matches an in-house guest to their active (Confirmed or Pending) booking using explicit ID first,
 * then name/phone + check-in/check-out heuristics.
 */
export function findBookingForInHouseGuest(
  guest: InHouseGuest,
  bookings: Booking[]
): Booking | undefined {
  const openBookings = bookings.filter(
    (b) => b.status === "Confirmed" || b.status === "Pending"
  );
  if (openBookings.length === 0) return undefined;

  // Priority 1: Explicit bookingId link
  if (guest.bookingId) {
    const byId = openBookings.find((b) => b.id === guest.bookingId);
    if (byId) return byId;
  }

  const gName = normalizeGuestName(guest.fullName);
  const gPhone = normalizeGuestPhone(guest.phone);
  const gIn = extractIsoDate(guest.checkIn);
  const gOut = extractIsoDate(guest.checkOut);

  // Priority 2: Confirmed + normalized name + check-in date
  if (gName && gIn) {
    const match = openBookings.find(
      (b) =>
        b.status === "Confirmed" &&
        normalizeGuestName(b.guestName) === gName &&
        extractIsoDate(b.checkIn) === gIn
    );
    if (match) return match;
  }

  // Priority 3: Confirmed + normalized phone (len >= 7) + check-in date
  if (gPhone.length >= 7 && gIn) {
    const match = openBookings.find(
      (b) =>
        b.status === "Confirmed" &&
        normalizeGuestPhone(b.phone).length >= 7 &&
        normalizeGuestPhone(b.phone) === gPhone &&
        extractIsoDate(b.checkIn) === gIn
    );
    if (match) return match;
  }

  // Priority 4: Confirmed + normalized name (prefer check-out date match)
  if (gName) {
    const confirmedByName = openBookings.filter(
      (b) => b.status === "Confirmed" && normalizeGuestName(b.guestName) === gName
    );
    if (confirmedByName.length > 0) {
      if (gOut) {
        const withOutMatch = confirmedByName.find(
          (b) => extractIsoDate(b.checkOut) === gOut
        );
        if (withOutMatch) return withOutMatch;
      }
      return confirmedByName[0];
    }
  }

  // Priority 5: Pending + normalized name + check-in date
  if (gName && gIn) {
    const pendingMatch = openBookings.find(
      (b) =>
        b.status === "Pending" &&
        normalizeGuestName(b.guestName) === gName &&
        extractIsoDate(b.checkIn) === gIn
    );
    if (pendingMatch) return pendingMatch;
  }

  return undefined;
}

/**
 * Matches a booking to a currently checked-in guest record, if any.
 */
export function findInHouseGuestForBooking(
  booking: Booking,
  inHouseGuests: InHouseGuest[]
): InHouseGuest | undefined {
  if (booking.status === "Completed" || booking.status === "Cancelled") {
    return undefined;
  }

  // Priority 1: Explicit bookingId
  const byId = inHouseGuests.find((g) => g.bookingId === booking.id);
  if (byId) return byId;

  const bName = normalizeGuestName(booking.guestName);
  const bPhone = normalizeGuestPhone(booking.phone);
  const bIn = extractIsoDate(booking.checkIn);
  const bOut = extractIsoDate(booking.checkOut);

  // Priority 2: Normalized name + check-in date
  if (bName && bIn) {
    const byNameIn = inHouseGuests.find(
      (g) =>
        normalizeGuestName(g.fullName) === bName &&
        extractIsoDate(g.checkIn) === bIn
    );
    if (byNameIn) return byNameIn;
  }

  // Priority 3: Normalized phone (len >= 7) + check-in date
  if (bPhone.length >= 7 && bIn) {
    const byPhoneIn = inHouseGuests.find(
      (g) =>
        normalizeGuestPhone(g.phone).length >= 7 &&
        normalizeGuestPhone(g.phone) === bPhone &&
        extractIsoDate(g.checkIn) === bIn
    );
    if (byPhoneIn) return byPhoneIn;
  }

  // Priority 4: Confirmed booking + normalized name + check-out date
  if (booking.status === "Confirmed" && bName && bOut) {
    const byNameOut = inHouseGuests.find(
      (g) =>
        normalizeGuestName(g.fullName) === bName &&
        extractIsoDate(g.checkOut) === bOut
    );
    if (byNameOut) return byNameOut;
  }

  return undefined;
}

/**
 * Finds an unlinked open booking matching a front-desk check-in form so check-in links instead
 * of creating a duplicate reservation.
 */
export function findExistingBookingForCheckIn(
  params: {
    fullName: string;
    phone?: string;
    checkIn: string;
    checkOut: string;
    linkedBookingId?: string;
  },
  bookings: Booking[],
  inHouseGuests: InHouseGuest[]
): Booking | undefined {
  if (params.linkedBookingId) {
    return bookings.find((b) => b.id === params.linkedBookingId);
  }

  const alreadyLinkedIds = new Set(
    inHouseGuests.map((g) => g.bookingId).filter((id): id is string => Boolean(id))
  );

  const pName = normalizeGuestName(params.fullName);
  const pPhone = normalizeGuestPhone(params.phone);
  const inIso = extractIsoDate(params.checkIn);
  const outIso = extractIsoDate(params.checkOut) || inIso;

  return bookings.find((b) => {
    if (b.status !== "Confirmed" && b.status !== "Pending") return false;
    if (alreadyLinkedIds.has(b.id)) return false;
    if (!pName || normalizeGuestName(b.guestName) !== pName) return false;

    const bIn = extractIsoDate(b.checkIn);
    const bOut = extractIsoDate(b.checkOut) || bIn;

    if (inIso && bIn && bIn === inIso) return true;

    if (
      pPhone.length >= 7 &&
      normalizeGuestPhone(b.phone).length >= 7 &&
      normalizeGuestPhone(b.phone) === pPhone &&
      inIso &&
      outIso &&
      bIn &&
      bOut &&
      bIn <= outIso &&
      bOut >= inIso
    ) {
      return true;
    }

    return false;
  });
}

/**
 * Classifies an uncompleted/non-cancelled room booking into a follow-up urgency category.
 */
export function classifyRoomBookingDue(
  b: Booking,
  inHouseGuests: InHouseGuest[],
  todayIso: string
): RoomDueClassification | null {
  if (b.status === "Completed" || b.status === "Cancelled") return null;

  const inIso = extractIsoDate(b.checkIn) || "";
  const outIso = extractIsoDate(b.checkOut) || "";
  const dueDateIso = outIso || inIso || todayIso;
  const inHouseGuest = findInHouseGuestForBooking(b, inHouseGuests);

  if (outIso && outIso < todayIso) {
    const daysOverdue = Math.max(1, diffIsoDays(outIso, todayIso));
    return {
      category: "overdue",
      isStrictlyDue: true,
      daysOverdue,
      urgencyLabel: `Overdue · ${daysOverdue}d`,
      dueDateIso,
      inHouseGuest,
    };
  }

  if (outIso && outIso === todayIso) {
    return {
      category: "due_today",
      isStrictlyDue: true,
      daysOverdue: 0,
      urgencyLabel: "Checkout Today",
      dueDateIso,
      inHouseGuest,
    };
  }

  if (!inHouseGuest && inIso && inIso <= todayIso) {
    const daysPastArrival = Math.max(0, diffIsoDays(inIso, todayIso));
    return {
      category: "arrival_due",
      isStrictlyDue: true,
      daysOverdue: daysPastArrival,
      urgencyLabel:
        inIso < todayIso
          ? `Arrival Overdue · ${daysPastArrival}d`
          : "Arrival Today",
      dueDateIso,
      inHouseGuest,
    };
  }

  if (inHouseGuest) {
    return {
      category: "in_house",
      isStrictlyDue: false,
      daysOverdue: 0,
      urgencyLabel: `In-House · Rm ${inHouseGuest.roomAssigned}`,
      dueDateIso,
      inHouseGuest,
    };
  }

  return {
    category: "upcoming_open",
    isStrictlyDue: false,
    daysOverdue: 0,
    urgencyLabel: "Open Booking",
    dueDateIso,
    inHouseGuest,
  };
}

/**
 * Returns true if a room booking is strictly due for receptionist follow-up today or overdue.
 */
export function isRoomBookingDue(
  b: Booking,
  inHouseGuests: InHouseGuest[],
  todayIso: string
): boolean {
  return Boolean(classifyRoomBookingDue(b, inHouseGuests, todayIso)?.isStrictlyDue);
}

/**
 * Returns true if a conference/event booking is still open on or before todayIso.
 */
export function isEventBookingDue(
  e: ConferenceBooking,
  todayIso: string
): boolean {
  if (e.status === "Completed" || e.status === "Declined") return false;
  const eventIso = extractIsoDate(e.date);
  return Boolean(eventIso && eventIso <= todayIso);
}

/**
 * Returns true if a sauna session booking is still open on or before todayIso.
 */
export function isSaunaBookingDue(
  s: SaunaBooking,
  todayIso: string
): boolean {
  if (s.status === "Completed" || s.status === "Cancelled") return false;
  const sessionIso = extractIsoDate(s.date);
  return Boolean(sessionIso && sessionIso <= todayIso);
}

const CATEGORY_ORDER: Record<DueCategory, number> = {
  overdue: 0,
  due_today: 1,
  arrival_due: 2,
  in_house: 3,
  upcoming_open: 4,
};

/**
 * Builds a unified urgency-sorted list of all uncompleted bookings (rooms, conference/events, sauna).
 */
export function buildDueBookingsList(params: {
  bookings: Booking[];
  conferenceBookings: ConferenceBooking[];
  saunaBookings: SaunaBooking[];
  inHouseGuests: InHouseGuest[];
  todayIso: string;
  invoicePaidByBookingId?: Map<string, number>;
}): DueBookingItem[] {
  const {
    bookings,
    conferenceBookings,
    saunaBookings,
    inHouseGuests,
    todayIso,
    invoicePaidByBookingId,
  } = params;
  const items: DueBookingItem[] = [];

  for (const b of bookings) {
    const info = classifyRoomBookingDue(b, inHouseGuests, todayIso);
    if (!info) continue;

    const totalAmount = Math.max(0, Number(b.amount) || 0);
    const invoicedPaid = invoicePaidByBookingId?.get(b.id);
    const paidAmount =
      invoicedPaid !== undefined
        ? Math.min(totalAmount, Math.max(0, invoicedPaid))
        : getBookingCollectedAmount(b);
    const balanceDue =
      invoicedPaid !== undefined
        ? Math.max(0, totalAmount - paidAmount)
        : b.status === "Confirmed"
        ? getBookingUnpaidBalance(b)
        : Math.max(0, totalAmount - paidAmount);

    items.push({
      uid: `room-${b.id}`,
      kind: "room",
      id: b.id,
      guestName: b.guestName,
      phone: b.phone,
      email: b.email,
      summary: `${b.numberOfRooms || 1} × ${b.roomType}${
        b.guestCount ? ` · ${b.guestCount}p` : ""
      }`,
      dateLabel: `${b.checkIn} → ${b.checkOut}`,
      dueDateIso: info.dueDateIso,
      status: b.status,
      category: info.category,
      isStrictlyDue: info.isStrictlyDue,
      daysOverdue: info.daysOverdue,
      urgencyLabel: info.urgencyLabel,
      totalAmount,
      paidAmount,
      balanceDue,
      paymentStatus:
        b.paymentStatus || (paidAmount > 0 ? "Full Paid" : "Not Yet Paid"),
      inHouseGuest: info.inHouseGuest,
      roomBooking: b,
    });
  }

  for (const e of conferenceBookings) {
    if (e.status === "Completed" || e.status === "Declined") continue;
    const eventIso = extractIsoDate(e.date) || "";
    const dueDateIso = eventIso || todayIso;

    let category: DueCategory = "upcoming_open";
    let isStrictlyDue = false;
    let daysOverdue = 0;
    let urgencyLabel = "Open Event";

    if (eventIso && eventIso < todayIso) {
      category = "overdue";
      isStrictlyDue = true;
      daysOverdue = Math.max(1, diffIsoDays(eventIso, todayIso));
      urgencyLabel = `Overdue · ${daysOverdue}d`;
    } else if (eventIso && eventIso === todayIso) {
      category = "due_today";
      isStrictlyDue = true;
      urgencyLabel = "Event Today";
    }

    const totalAmount = Math.max(0, Number(e.amount) || 0);
    const paidAmount = getEventCollectedAmount(e);
    const balanceDue =
      e.status === "Confirmed"
        ? getEventUnpaidBalance(e)
        : Math.max(0, totalAmount - paidAmount);

    items.push({
      uid: `event-${e.id}`,
      kind: "event",
      id: e.id,
      guestName: e.contactName,
      phone: e.phone,
      summary: `${e.eventType} · ${e.guests} guests`,
      dateLabel: e.date,
      dueDateIso,
      status: e.status,
      category,
      isStrictlyDue,
      daysOverdue,
      urgencyLabel,
      totalAmount,
      paidAmount,
      balanceDue,
      paymentStatus: e.paymentStatus || "Not Yet Paid",
      eventBooking: e,
    });
  }

  for (const s of saunaBookings) {
    if (s.status === "Completed" || s.status === "Cancelled") continue;
    const sessionIso = extractIsoDate(s.date) || "";
    const dueDateIso = sessionIso || todayIso;

    let category: DueCategory = "upcoming_open";
    let isStrictlyDue = false;
    let daysOverdue = 0;
    let urgencyLabel = "Open Session";

    if (sessionIso && sessionIso < todayIso) {
      category = "overdue";
      isStrictlyDue = true;
      daysOverdue = Math.max(1, diffIsoDays(sessionIso, todayIso));
      urgencyLabel = `Overdue · ${daysOverdue}d`;
    } else if (sessionIso && sessionIso === todayIso) {
      category = "due_today";
      isStrictlyDue = true;
      urgencyLabel = "Session Today";
    }

    const totalAmount = getSaunaEarnedAmount({
      ...s,
      status: "Confirmed",
    });
    const paidAmount = getSaunaCollectedAmount({
      ...s,
      status: "Confirmed",
    });
    const balanceDue =
      s.status === "Confirmed"
        ? getSaunaUnpaidBalance(s)
        : Math.max(0, totalAmount - paidAmount);

    items.push({
      uid: `sauna-${s.id}`,
      kind: "sauna",
      id: s.id,
      guestName: s.guestName,
      phone: s.phone,
      summary: `${s.sessionType} · ${s.guests}p (${s.timeSlot})`,
      dateLabel: `${s.date} · ${s.timeSlot}`,
      dueDateIso,
      status: s.status,
      category,
      isStrictlyDue,
      daysOverdue,
      urgencyLabel,
      totalAmount,
      paidAmount,
      balanceDue,
      paymentStatus: s.paymentStatus || "Not Yet Paid",
      saunaBooking: s,
    });
  }

  return items.sort((a, b) => {
    const rankDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (rankDiff !== 0) return rankDiff;
    if (a.daysOverdue !== b.daysOverdue) return b.daysOverdue - a.daysOverdue;
    return a.dueDateIso.localeCompare(b.dueDateIso);
  });
}
