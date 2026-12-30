"use client";

import { useHotel, BookingStatus, SaunaBooking, DEFAULT_SAUNA_PRICE, Booking, ConferenceBooking } from "@/context/HotelContext";
import { useFinance } from "@/context/FinanceContext";
import { useLanguage } from "@/context/LanguageContext";
import { getCategoryPriceStatus } from "@/lib/roomCategories";
import { ReportPeriod, getDateRangeForPeriod, getTodayIso } from "@/lib/dateFilters";
import {
  getBookingCollectedAmount,
  getEventCollectedAmount,
  getSaunaCollectedAmount,
} from "@/lib/financeCalculations";
import { computeFinancialSnapshot } from "@/lib/accountingEngine";
import ReportDateFilterBar from "@/components/ReportDateFilterBar";
import {
  buildDueBookingsList,
  classifyRoomBookingDue,
  findInHouseGuestForBooking,
  isEventBookingDue,
  isRoomBookingDue,
  isSaunaBookingDue,
} from "@/lib/dueBookings";
import {
  buildMonthlyBookingReport,
  generateMonthlyBookingCsv,
  shiftMonthIso,
} from "@/lib/bookingReport";
import PrintableReportShell, {
  PrintableSection,
} from "@/components/reports/PrintableReportShell";
import EmailPaginationBar, { paginateSlice } from "@/components/EmailPaginationBar";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  BedDouble,
  Calendar as CalendarIcon,
  Plus,
  X,
  CheckCircle,
  Flame,
  Edit2,
  Download,
  Printer,
  FileBarChart2,
  Users,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Mail,
  Phone,
  Eye,
  MessageSquare,
  Paperclip,
  AlertTriangle,
  Clock,
  LogOut,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";

const BOOKINGS_PER_PAGE = 5;

export default function BookingsManagementPage() {
  const {
    bookings,
    conferenceBookings,
    saunaBookings,
    inHouseGuests,
    customerAdvances,
    dailySalesHistory,
    expenses,
    otherRevenues,
    dayClosures,
    currentUser,
    updateBooking,
    deleteBooking,
    checkOutGuest,
    addConferenceBooking,
    updateConferenceBooking,
    deleteConferenceBooking,
    updateSaunaBooking,
    addBooking,
    addSaunaBooking,
    deleteSaunaBooking,
    recordAdvanceConsumption,
    roomsData,
  } = useHotel();
  const { invoices, receipts } = useFinance();
  const { lang } = useLanguage();
  const [finPeriod, setFinPeriod] = useState<ReportPeriod>("today");
  const [finDate, setFinDate] = useState<string>(() => getTodayIso());
  const [advSettling, setAdvSettling] = useState(false);
  const [advSettleId, setAdvSettleId] = useState("");
  const [advSettleAmount, setAdvSettleAmount] = useState("");
  const [advSettleError, setAdvSettleError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"rooms" | "events" | "sauna" | "due">("rooms");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dueFilter, setDueFilter] = useState<"due" | "overdue" | "today" | "in_house" | "all_open">("due");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "room" | "event" | "sauna";
    id: string;
    guest: string;
  } | null>(null);
  const [reportModal, setReportModal] = useState(false);
  const [reportMonth, setReportMonth] = useState<string>(() => getTodayIso().slice(0, 7));
  const [includePendingInReport, setIncludePendingInReport] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [saunaModal, setSaunaModal] = useState(false);
  const [eventModal, setEventModal] = useState(false);
  const [eventFixModal, setEventFixModal] = useState<ConferenceBooking | null>(null);
  const [eventFixForm, setEventFixForm] = useState({
    amount: "0",
    paidAmount: "0",
    paymentMethod: "Cash",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    status: "Confirmed" as "Pending" | "Confirmed" | "Completed" | "Declined",
  });
  const [eventForm, setEventForm] = useState({
    contactName: "",
    phone: "",
    eventType: "Corporate Conference / Meeting",
    guests: 50,
    date: getTodayIso(),
    amount: 0,
    paidAmount: 0,
    paymentMethod: "Cash",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    requirements: "",
    status: "Confirmed" as "Pending" | "Confirmed" | "Declined",
  });
  const [saunaFixModal, setSaunaFixModal] = useState<SaunaBooking | null>(null);
  const [saunaFixForm, setSaunaFixForm] = useState({
    price: "10000",
    amount: "10000",
    paidAmount: "0",
    paymentMethod: "Cash",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
  });
  const [roomFixModal, setRoomFixModal] = useState<Booking | null>(null);
  const [roomFixForm, setRoomFixForm] = useState({ price: "0", amount: "0" });
  const [roomPaymentModal, setRoomPaymentModal] = useState<Booking | null>(null);
  const [detailsBooking, setDetailsBooking] = useState<Booking | null>(null);
  const [roomPaymentForm, setRoomPaymentForm] = useState({
    paymentStatus: "Full Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    advancePaid: "0",
    paymentMethod: "Cash",
    advanceDate: getTodayIso(),
  });
  const [saunaForm, setSaunaForm] = useState({
    guestName: "",
    phone: "",
    roomNumber: "",
    date: getTodayIso(),
    timeSlot: "14:00 - 15:30",
    guests: 1,
    sessionType: "Traditional Dry Sauna",
    price: 10000,
    amount: 10000,
    paidAmount: 0,
    paymentMethod: "Cash",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    notes: "",
  });
  const [form, setForm] = useState({
    guestName: "",
    email: "",
    phone: "",
    roomId: "",
    roomType: "Standard Room",
    numberOfRooms: 1,
    guestCount: 1,
    specialRequests: "",
    price: 0,
    checkIn: "",
    checkOut: "",
    discount: 0,
    paymentMethod: "Cash",
    status: "Pending" as BookingStatus,
    paymentStatus: "Full Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    advancePaid: 0,
    advanceDate: getTodayIso(),
  });

  const calculateFormDays = () => {
    if (!form.checkIn || !form.checkOut) return 1;
    const d1 = new Date(form.checkIn);
    const d2 = new Date(form.checkOut);
    return Math.max(1, Math.round((d2.getTime() - d1.getTime()) / (1000 * 3600 * 24)) || 1);
  };

  const selectedRoom = roomsData.find(r => (form.roomId ? r.id === form.roomId : r.type === form.roomType)) || roomsData[0];
  const selectedRoomFixedPrice = selectedRoom?.price && selectedRoom.price > 0 ? selectedRoom.price : null;
  const formDays = calculateFormDays();
  const formPrice = selectedRoomFixedPrice ?? (form.price || 0);
  const formRooms = Math.max(1, form.numberOfRooms || 1);
  const formDiscount = Math.max(0, form.discount || 0);
  const formTotalRevenue = Math.max(0, (formDays * formPrice * formRooms) - formDiscount);

  const handleSaveBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.guestName || !form.checkIn || !form.checkOut) return;
    const advancePaid = form.paymentStatus === "Full Paid" 
      ? formTotalRevenue 
      : (form.paymentStatus === "Not Yet Paid" ? 0 : (form.advancePaid || 0));

    addBooking({
      guestName: form.guestName,
      email: form.email.trim() || undefined,
      phone: form.phone,
      roomType: selectedRoom ? selectedRoom.type : form.roomType,
      numberOfRooms: formRooms,
      guestCount: Math.max(1, form.guestCount || 1),
      specialRequests: form.specialRequests.trim() || undefined,
      price: formPrice,
      days: formDays,
      discount: formDiscount,
      amount: formTotalRevenue,
      checkIn: form.checkIn,
      checkOut: form.checkOut,
      paymentMethod: form.paymentMethod,
      paymentStatus: form.paymentStatus,
      advancePaid,
      advanceDate: advancePaid > 0 ? (form.advanceDate || getTodayIso()) : "",
      status: form.status || "Pending",
    });
    setAddModal(false);
    setForm({
      guestName: "",
      email: "",
      phone: "",
      roomId: "",
      roomType: "Standard Room",
      numberOfRooms: 1,
      guestCount: 1,
      specialRequests: "",
      price: 0,
      checkIn: "",
      checkOut: "",
      discount: 0,
      paymentMethod: "Cash",
      status: "Pending",
      paymentStatus: "Full Paid",
      advancePaid: 0,
      advanceDate: getTodayIso(),
    });
  };

  const q = searchTerm.toLowerCase();
  const searchedBookings = bookings.filter(b =>
    b.guestName.toLowerCase().includes(q) ||
    b.id.toLowerCase().includes(q) ||
    (b.email && b.email.toLowerCase().includes(q)) ||
    (b.phone && b.phone.toLowerCase().includes(q))
  );

  const searchedEvents = conferenceBookings.filter(b =>
    b.contactName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (b.phone && b.phone.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const searchedSauna = saunaBookings.filter(b =>
    b.guestName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (b.phone && b.phone.toLowerCase().includes(searchTerm.toLowerCase())) ||
    b.sessionType.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const todayIso = getTodayIso();

  // Map bookings already billed/settled via official Invoices & Receipts (matches accountingEngine.ts 100%)
  const invoicePaidByBookingId = useMemo(() => {
    const map = new Map<string, number>();
    receipts.forEach((r) => {
      if (r.order_id && (r.amount_received || 0) > 0) {
        map.set(r.order_id, (map.get(r.order_id) || 0) + (r.amount_received || 0));
      }
    });
    invoices.forEach((inv) => {
      if (inv.order_id && inv.status !== "CANCELLED" && !map.has(inv.order_id)) {
        map.set(inv.order_id, Math.max(0, inv.summary?.amount_paid || 0));
      }
    });
    return map;
  }, [invoices, receipts]);

  // Unified Accounting Engine Snapshot (100% synced with Finance Hub, Reports, Admin & Manager)
  const finRange = getDateRangeForPeriod(finPeriod, finDate, lang);
  const financeSnapshot = useMemo(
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
        },
        finPeriod,
        finDate,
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
      finPeriod,
      finDate,
      lang,
    ]
  );

  // Booking-linked receipts in the active period (fresh cash only — excludes ADVANCE_CREDIT double-count)
  const bookingIdsSet = useMemo(() => new Set(bookings.map((b) => b.id)), [bookings]);
  const bookingInvoicedCashInPeriod = useMemo(
    () =>
      financeSnapshot.ledger.inflowEntries
        .filter((row) => row.stream === "Invoices & Receipts")
        .reduce((sum, row) => {
          const rec = receipts.find((r) => r.receipt_number === row.reference);
          return rec?.order_id && bookingIdsSet.has(rec.order_id) ? sum + row.amount : sum;
        }, 0),
    [financeSnapshot, receipts, bookingIdsSet]
  );
  const bookingsCollectedInPeriod =
    financeSnapshot.cash.roomCash +
    bookingInvoicedCashInPeriod +
    financeSnapshot.cash.conferenceCash +
    financeSnapshot.cash.saunaCash;

  const bookingReceivablesTotal = useMemo(
    () =>
      financeSnapshot.receivables.items
        .filter(
          (item) =>
            item.source === "Room Booking" ||
            item.source === "Conference" ||
            item.source === "Sauna"
        )
        .reduce((sum, item) => sum + item.balanceDue, 0),
    [financeSnapshot]
  );

  // Active standalone customer advances (excluding duplicates linked to bookings)
  const activeStandaloneAdvances = useMemo(
    () =>
      (customerAdvances || []).filter((a) => {
        if (financeSnapshot.advances.linkedAdvanceIds.has(a.id)) return false;
        if (a.status === "Refunded" || a.status === "Fully Consumed") return false;
        const bal =
          a.balanceRemaining ??
          Math.max(0, (a.totalAmount || 0) - (a.consumedAmount || 0) - (a.refundedAmount || 0));
        return bal > 0;
      }),
    [customerAdvances, financeSnapshot]
  );

  const getGuestAdvanceCredit = (guestName?: string, phone?: string): number => {
    const normName = (guestName || "").trim().toLowerCase();
    const normPhone = (phone || "").replace(/\D+/g, "");
    return activeStandaloneAdvances
      .filter((a) => {
        const aName = (a.guestName || "").trim().toLowerCase();
        const aPhone = (a.phone || "").replace(/\D+/g, "");
        return (
          (normName && aName === normName) ||
          (normPhone.length >= 7 && aPhone.length >= 7 && aPhone === normPhone)
        );
      })
      .reduce(
        (sum, a) =>
          sum +
          (a.balanceRemaining ??
            Math.max(0, (a.totalAmount || 0) - (a.consumedAmount || 0) - (a.refundedAmount || 0))),
        0
      );
  };

  const allOpenItems = useMemo(
    () =>
      buildDueBookingsList({
        bookings,
        conferenceBookings,
        saunaBookings,
        inHouseGuests,
        todayIso,
        invoicePaidByBookingId,
      }),
    [bookings, conferenceBookings, saunaBookings, inHouseGuests, todayIso, invoicePaidByBookingId]
  );

  const strictDueCount = allOpenItems.filter((i) => i.isStrictlyDue).length;
  const overdueCount = allOpenItems.filter((i) => i.category === "overdue").length;
  const dueTodayCount = allOpenItems.filter(
    (i) => i.category === "due_today" || i.category === "arrival_due"
  ).length;
  const inHouseOpenCount = allOpenItems.filter((i) => Boolean(i.inHouseGuest)).length;
  const allOpenCount = allOpenItems.length;
  const openUnpaidBalance = allOpenItems.reduce((sum, i) => sum + i.balanceDue, 0);

  const searchedDueItems = allOpenItems.filter(
    (item) =>
      !q ||
      item.guestName.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      (item.phone && item.phone.toLowerCase().includes(q)) ||
      (item.email && item.email.toLowerCase().includes(q)) ||
      item.summary.toLowerCase().includes(q)
  );

  const filteredDueItems = searchedDueItems.filter((item) => {
    if (dueFilter === "due") return item.isStrictlyDue;
    if (dueFilter === "overdue") return item.category === "overdue";
    if (dueFilter === "today")
      return item.category === "due_today" || item.category === "arrival_due";
    if (dueFilter === "in_house") return Boolean(item.inHouseGuest);
    return true;
  });

  const filteredBookings = searchedBookings.filter((b) =>
    statusFilter === "all"
      ? true
      : statusFilter === "Due"
      ? isRoomBookingDue(b, inHouseGuests, todayIso)
      : b.status === statusFilter
  );

  const filteredEvents = searchedEvents.filter((b) =>
    statusFilter === "all"
      ? true
      : statusFilter === "Due"
      ? isEventBookingDue(b, todayIso)
      : b.status === statusFilter
  );

  const filteredSauna = searchedSauna.filter((b) =>
    statusFilter === "all"
      ? true
      : statusFilter === "Due"
      ? isSaunaBookingDue(b, todayIso)
      : b.status === statusFilter
  );

  const statusOptions =
    activeTab === "rooms"
      ? (["all", "Due", "Pending", "Confirmed", "Completed", "Cancelled"] as const)
      : activeTab === "events"
      ? (["all", "Due", "Pending", "Confirmed", "Completed", "Declined"] as const)
      : (["all", "Due", "Pending", "Confirmed", "Completed", "Cancelled"] as const);

  const roomPaged = paginateSlice(filteredBookings, currentPage, BOOKINGS_PER_PAGE);
  const eventPaged = paginateSlice(filteredEvents, currentPage, BOOKINGS_PER_PAGE);
  const saunaPaged = paginateSlice(filteredSauna, currentPage, BOOKINGS_PER_PAGE);
  const duePaged = paginateSlice(filteredDueItems, currentPage, BOOKINGS_PER_PAGE);
  const activePaged =
    activeTab === "due"
      ? duePaged
      : activeTab === "rooms"
      ? roomPaged
      : activeTab === "events"
      ? eventPaged
      : saunaPaged;
  const activeTotalItems =
    activeTab === "due"
      ? filteredDueItems.length
      : activeTab === "rooms"
      ? filteredBookings.length
      : activeTab === "events"
      ? filteredEvents.length
      : filteredSauna.length;
  const { safePage, totalPages, start: pageStart, end: pageEnd } = activePaged;
  const paginatedBookings = roomPaged.items;
  const paginatedEvents = eventPaged.items;
  const paginatedSauna = saunaPaged.items;
  const paginatedDueItems = duePaged.items;

  const monthlyReport = useMemo(
    () =>
      buildMonthlyBookingReport({
        month: reportMonth,
        bookings,
        conferenceBookings,
        saunaBookings,
        inHouseGuests,
        includePending: includePendingInReport,
        invoicePaidByBookingId,
      }),
    [
      reportMonth,
      bookings,
      conferenceBookings,
      saunaBookings,
      inHouseGuests,
      includePendingInReport,
      invoicePaidByBookingId,
    ]
  );

  const handleDownloadMonthlyCsv = () => {
    const csv = generateMonthlyBookingCsv(monthlyReport);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Bookings_Report_${monthlyReport.month}.csv`;
    document.body.appendChild(link);
    link.click();
    window.URL.revokeObjectURL(url);
    link.remove();
  };

  const openRoomPaymentModal = (booking: Booking) => {
    const totalStay = Math.max(0, Number(booking.amount) || 0);
    const currentAdv = getBookingCollectedAmount(booking);
    const initialStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
      booking.paymentStatus ||
      (totalStay > 0 && currentAdv >= totalStay
        ? "Full Paid"
        : currentAdv > 0
        ? "Partially Paid"
        : "Not Yet Paid");
    setRoomPaymentModal(booking);
    setAdvSettleError("");
    setAdvSettleId("");
    setAdvSettleAmount("");
    setRoomPaymentForm({
      paymentStatus: initialStatus,
      advancePaid: String(
        initialStatus === "Full Paid"
          ? totalStay || currentAdv
          : initialStatus === "Not Yet Paid"
          ? 0
          : currentAdv
      ),
      paymentMethod: booking.paymentMethod || "Cash",
      advanceDate: currentAdv > 0 && booking.advanceDate ? booking.advanceDate : getTodayIso(),
    });
  };

  const tabs = [
    { id: "rooms", label: "Room Bookings", icon: BedDouble, count: filteredBookings.length },
    { id: "events", label: "Event Bookings", icon: CalendarIcon, count: filteredEvents.length },
    { id: "sauna", label: "Sauna Bookings", icon: Flame, count: filteredSauna.length },
    { id: "due", label: "Due Bookings", icon: AlertTriangle, count: strictDueCount },
  ] as const;

  return (
    <>
      <div className="print:hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-heading font-black text-black mb-2">Bookings</h1>
          <p className="text-gray-600 font-medium text-lg">View and manage all guest reservations, events, and sauna sessions.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setReportModal(true)}
            className="flex items-center gap-2 px-5 py-3 bg-white border-2 border-gray-200 hover:border-gold text-black rounded-xl font-bold transition-all shadow-xs hover:shadow-md cursor-pointer"
          >
            <FileBarChart2 size={18} className="text-gold-dark" /> Monthly Report &amp; Export
          </button>
          {activeTab === "rooms" && (
            <button
              onClick={() => setAddModal(true)}
              className="flex items-center gap-2 px-6 py-3 bg-black hover:bg-gray-900 text-white rounded-xl font-bold transition-all shadow-md hover:shadow-[0_10px_20px_rgba(251,191,36,0.2)] hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus size={18} /> New Room Booking
            </button>
          )}
          {activeTab === "events" && (
            <button
              onClick={() => setEventModal(true)}
              className="flex items-center gap-2 px-6 py-3 bg-black hover:bg-gray-900 text-white rounded-xl font-bold transition-all shadow-md hover:shadow-[0_10px_20px_rgba(251,191,36,0.2)] hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus size={18} /> New Event Booking
            </button>
          )}
          {activeTab === "sauna" && (
            <button
              onClick={() => setSaunaModal(true)}
              className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold transition-all shadow-md hover:shadow-[0_10px_20px_rgba(245,158,11,0.3)] hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus size={18} /> New Sauna Booking
            </button>
          )}
        </div>
      </div>

      {/* Bookings Financial Strip — 100% Synced with Finance Hub & Admin/Manager */}
      <div className="mb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-bold">
              {finRange.label}
            </span>
            <span className="text-gray-400 font-medium">{finRange.shortRange}</span>
          </div>
          <ReportDateFilterBar
            period={finPeriod}
            onPeriodChange={setFinPeriod}
            selectedDate={finDate}
            onDateChange={setFinDate}
            lang={lang}
            compact
            align="right"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-black text-white rounded-2xl p-4 sm:p-5 border border-black">
            <p className="text-[11px] font-black uppercase tracking-widest text-gold mb-1">
              Bookings Collected
            </p>
            <p className="text-2xl sm:text-3xl font-heading font-black tabular-nums">
              RWF {bookingsCollectedInPeriod.toLocaleString()}
            </p>
            <p className="text-[11px] text-gray-400 font-medium mt-1.5 truncate">
              Rooms {(financeSnapshot.cash.roomCash + bookingInvoicedCashInPeriod).toLocaleString()} · Events {financeSnapshot.cash.conferenceCash.toLocaleString()} · Sauna {financeSnapshot.cash.saunaCash.toLocaleString()}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border-2 border-gray-100">
            <p className="text-[11px] font-black uppercase tracking-widest text-amber-700 mb-1">
              Booking Receivables (AR)
            </p>
            <p className="text-2xl sm:text-3xl font-heading font-black text-black tabular-nums">
              RWF {bookingReceivablesTotal.toLocaleString()}
            </p>
            <p className="text-[11px] text-gray-500 font-medium mt-1.5">
              Unpaid confirmed bookings (synced with Accounting)
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab("due");
              setDueFilter("due");
              setCurrentPage(1);
            }}
            className="text-left bg-white rounded-2xl p-4 sm:p-5 border-2 border-gray-100 hover:border-rose-300 transition-colors cursor-pointer"
          >
            <p className="text-[11px] font-black uppercase tracking-widest text-rose-600 mb-1">
              Due / Needs Follow-Up
            </p>
            <p className="text-2xl sm:text-3xl font-heading font-black text-rose-700 tabular-nums">
              {strictDueCount}
            </p>
            <p className="text-[11px] text-gray-500 font-medium mt-1.5">
              {overdueCount} overdue · {dueTodayCount} due today · Click to review →
            </p>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-4 mb-8">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setStatusFilter("all");
                setCurrentPage(1);
              }}
              className={`flex items-center gap-3 px-6 py-4 rounded-2xl font-bold transition-all ${
                isActive 
                  ? "bg-black text-white shadow-xl scale-105" 
                  : "bg-white text-gray-500 hover:bg-gray-50 border-2 border-gray-100"
              }`}
            >
              <tab.icon
                size={20}
                className={
                  isActive
                    ? "text-gold"
                    : tab.id === "due" && tab.count > 0
                    ? "text-rose-500"
                    : "text-gray-400"
                }
              />
              <span>{tab.label}</span>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-xs font-black ${
                  isActive
                    ? "bg-white/20 text-white"
                    : tab.id === "due" && tab.count > 0
                    ? "bg-rose-100 text-rose-700"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden">
        <div className="p-6 md:p-8 border-b-2 border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-gray-50/50">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-black text-black capitalize">
              {activeTab === "due" ? "Due Bookings Follow-Up" : `${activeTab} List`}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="relative flex-1 sm:flex-none">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-12 pr-5 py-3 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-0 focus:border-gold bg-white text-black font-medium w-full sm:w-64 transition-colors"
              />
            </div>

            {/* Email-style Pagination Bar (5 per page) */}
            <EmailPaginationBar
              totalItems={activeTotalItems}
              pageSize={BOOKINGS_PER_PAGE}
              currentPage={safePage}
              onPageChange={setCurrentPage}
              className="border-2 py-2"
            />
          </div>
        </div>

        {/* Dedicated Due Bookings KPI Strip & Filter Bar */}
        {activeTab === "due" ? (
          <div className="px-6 md:px-8 py-4 border-b border-gray-100 bg-rose-50/30 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-2xl bg-white border border-rose-200/80">
                <p className="text-[10px] font-black uppercase tracking-wider text-rose-600">
                  Needs Follow-Up
                </p>
                <p className="text-2xl font-black text-rose-700">{strictDueCount}</p>
              </div>
              <div className="p-3 rounded-2xl bg-white border border-amber-200/80">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                  Overdue Checkouts / Dates
                </p>
                <p className="text-2xl font-black text-amber-800">{overdueCount}</p>
              </div>
              <div className="p-3 rounded-2xl bg-white border border-emerald-200/80">
                <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                  In-House Not Checked Out
                </p>
                <p className="text-2xl font-black text-emerald-700">{inHouseOpenCount}</p>
              </div>
              <div className="p-3 rounded-2xl bg-white border border-gray-200">
                <p className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                  Unpaid Open Balance
                </p>
                <p className="text-xl font-black text-black">
                  RWF {openUnpaidBalance.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-gray-400 mr-1">
                Follow-Up View:
              </span>
              {(
                [
                  { id: "due", label: "Needs Follow-Up", count: strictDueCount },
                  { id: "overdue", label: "Overdue", count: overdueCount },
                  { id: "today", label: "Due Today / Arrival", count: dueTodayCount },
                  { id: "in_house", label: "In-House Active", count: inHouseOpenCount },
                  { id: "all_open", label: "All Uncompleted", count: allOpenCount },
                ] as const
              ).map((pill) => {
                const active = dueFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setDueFilter(pill.id);
                      setCurrentPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? pill.id === "overdue" || pill.id === "due"
                          ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                          : pill.id === "in_house"
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                          : "bg-black text-gold border-black shadow-xs"
                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-100 hover:text-black"
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                        active ? "bg-white/20 text-current" : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
        <div className="px-6 md:px-8 py-3.5 border-b border-gray-100 bg-white flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-gray-400 mr-1">
            Filter Status:
          </span>
          {statusOptions.map((st) => {
            const count =
              st === "all"
                ? activeTab === "rooms"
                  ? searchedBookings.length
                  : activeTab === "events"
                  ? searchedEvents.length
                  : searchedSauna.length
                : st === "Due"
                ? activeTab === "rooms"
                  ? searchedBookings.filter((b) => isRoomBookingDue(b, inHouseGuests, todayIso)).length
                  : activeTab === "events"
                  ? searchedEvents.filter((b) => isEventBookingDue(b, todayIso)).length
                  : searchedSauna.filter((b) => isSaunaBookingDue(b, todayIso)).length
                : activeTab === "rooms"
                ? searchedBookings.filter((b) => b.status === st).length
                : activeTab === "events"
                ? searchedEvents.filter((b) => b.status === st).length
                : searchedSauna.filter((b) => b.status === st).length;
            const active = statusFilter === st;
            const activeClass =
              st === "all"
                ? "bg-black text-gold border-black"
                : st === "Due"
                ? "bg-rose-600 text-white border-rose-600"
                : st === "Pending"
                ? "bg-amber-500 text-white border-amber-500"
                : st === "Confirmed"
                ? "bg-green-600 text-white border-green-600"
                : st === "Completed"
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-red-600 text-white border-red-600";
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setCurrentPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? `${activeClass} shadow-xs`
                    : st === "Due" && count > 0
                    ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100 hover:text-black"
                }`}
              >
                <span>
                  {st === "all"
                    ? "All"
                    : st === "Due"
                    ? "Due Follow-Up"
                    : st === "Declined"
                    ? "Cancelled / Declined"
                    : st}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                    active ? "bg-white/20 text-current" : "bg-white text-gray-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        )}
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white text-gray-400 border-b-2 border-gray-100">
              {activeTab === "rooms" && (
                <tr>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Ref ID</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Guest Name</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Room &amp; Qty</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Price / Night</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Days</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Discount</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Dates</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Total Stay</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Advance Paid</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs text-right">Status</th>
                </tr>
              )}
              {activeTab === "events" && (
                <tr>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Ref ID</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Contact</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Event Type</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Date</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Guests</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Amount (RWF)</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs text-right">Status &amp; Action</th>
                </tr>
              )}
              {activeTab === "due" && (
                <tr>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Type &amp; Ref</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Guest &amp; Contact</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Stay / Service Dates</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Due Status</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Payment &amp; Balance</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs text-right">Follow-Up Action</th>
                </tr>
              )}
              {activeTab === "sauna" && (
                <tr>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Ref ID</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Guest &amp; Phone</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Session &amp; People</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Date &amp; Slot</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Fixed Price</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Total Amount</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs">Payment</th>
                  <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs text-right">Status</th>
                </tr>
              )}

            </thead>
            <tbody className="divide-y divide-gray-100">
              {activeTab === "rooms" && paginatedBookings.map((booking, idx) => {
                  const catPrice = getCategoryPriceStatus(booking.roomType, roomsData).price;
                  const bPrice = booking.price && booking.price > 0 ? booking.price : (catPrice ?? 0);
                  const needsPrice = bPrice <= 0 || !booking.amount || booking.amount <= 0;
                  const bDays = booking.days || 1;
                  const bDiscount = booking.discount || 0;
                  const invoicedPaid = invoicePaidByBookingId.get(booking.id);
                  const adv =
                    invoicedPaid !== undefined
                      ? Math.min(Math.max(0, Number(booking.amount) || 0), Math.max(0, invoicedPaid))
                      : getBookingCollectedAmount(booking);
                  const displayPayStatus =
                    invoicedPaid !== undefined
                      ? (booking.amount || 0) > 0 && adv >= (booking.amount || 0)
                        ? "Full Paid"
                        : adv > 0
                        ? "Partially Paid"
                        : "Not Yet Paid"
                      : booking.paymentStatus || (adv > 0 ? "Full Paid" : "Not Yet Paid");
                  const guestAdvanceCredit = getGuestAdvanceCredit(booking.guestName, booking.phone);
                  const matchedInHouse = findInHouseGuestForBooking(booking, inHouseGuests);
                  const dueInfo = classifyRoomBookingDue(booking, inHouseGuests, todayIso);
                  return (
                    <tr
                      key={`${booking.id}-${idx}`}
                      className="hover:bg-gold/5 transition-colors group"
                    >
                      <td className="px-6 py-5 font-black text-black">{booking.id}</td>
                      <td className="px-6 py-5 font-bold text-gray-800">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setDetailsBooking(booking)}
                            className="inline-flex items-center gap-1.5 text-left font-bold text-black hover:text-amber-700 transition-colors cursor-pointer group/name"
                            title="View full booking & contact details"
                          >
                            <span>{booking.guestName}</span>
                            <Eye size={13} className="text-gray-300 group-hover/name:text-amber-600 transition-colors" />
                          </button>
                          {booking.guestCount && booking.guestCount > 0 && (
                            <span className="text-[10px] font-bold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                              {booking.guestCount}p
                            </span>
                          )}
                        </div>
                        <div className="mt-1 space-y-0.5">
                          {booking.phone && (
                            <a
                              href={`tel:${booking.phone.replace(/\s+/g, "")}`}
                              className="flex items-center gap-1 text-xs text-gray-500 hover:text-black font-normal hover:underline w-fit"
                            >
                              <Phone size={11} className="text-gray-400 shrink-0" />
                              <span>{booking.phone}</span>
                            </a>
                          )}
                          {booking.email && (
                            <a
                              href={`mailto:${booking.email}`}
                              className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-normal hover:underline max-w-[220px] truncate"
                              title={booking.email}
                            >
                              <Mail size={11} className="shrink-0" />
                              <span className="truncate">{booking.email}</span>
                            </a>
                          )}
                          {booking.specialRequests && (
                            <p
                              className="flex items-center gap-1 text-[11px] text-amber-800 italic font-normal max-w-[220px] truncate"
                              title={booking.specialRequests}
                            >
                              <MessageSquare size={11} className="shrink-0" />
                              <span className="truncate">{booking.specialRequests}</span>
                            </p>
                          )}
                          {booking.paymentProofName && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold"
                              title={booking.paymentProofName}
                            >
                              <Paperclip size={10} /> Proof attached
                            </span>
                          )}
                          {guestAdvanceCredit > 0 && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-bold"
                              title="Guest has active standalone Customer Advance credit on file"
                            >
                              <Wallet size={10} /> Advance: RWF {guestAdvanceCredit.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-5 font-medium text-gray-600">
                        <span>{booking.numberOfRooms || 1} x {booking.roomType}</span>
                        {matchedInHouse && (
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 block w-fit">
                            In-House · Rm {matchedInHouse.roomAssigned}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-5 font-bold text-black">
                        {bPrice > 0 ? (
                          <span>RWF {bPrice.toLocaleString()}</span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-xs font-black border border-amber-200">
                            Not Fixed
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-5 font-medium text-gray-600">{bDays} d</td>
                      <td className="px-6 py-5 font-medium text-red-500">{bDiscount > 0 ? `-RWF ${bDiscount.toLocaleString()}` : '0'}</td>
                      <td className="px-6 py-5 font-medium text-gray-500 whitespace-nowrap">
                        <div>
                          {booking.checkIn} <span className="text-gray-300 mx-1">&rarr;</span> {booking.checkOut}
                        </div>
                        {dueInfo?.isStrictlyDue && (
                          <span
                            className={`mt-1 inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md border ${
                              dueInfo.category === "overdue"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            }`}
                          >
                            <Clock size={10} /> {dueInfo.urgencyLabel}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-5 font-black text-black">
                        {booking.amount && booking.amount > 0 ? (
                          `RWF ${booking.amount.toLocaleString()}`
                        ) : (
                          <span className="text-amber-700 text-xs font-bold italic">Not Fixed</span>
                        )}
                      </td>
                      <td className="px-6 py-5 font-bold">
                        <button
                          type="button"
                          onClick={() => openRoomPaymentModal(booking)}
                          title="Click to update payment status & advance paid"
                          className="text-left group/pay rounded-xl px-2.5 py-1.5 -mx-2.5 -my-1.5 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-all cursor-pointer"
                        >
                          <span className="text-green-600 block font-black">RWF {adv.toLocaleString()}</span>
                          <span className="inline-flex items-center gap-1 mt-0.5">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-bold inline-block ${
                                displayPayStatus === "Full Paid"
                                  ? "bg-green-100 text-green-700"
                                  : displayPayStatus === "Partially Paid"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-red-100 text-red-700"
                              }`}
                            >
                              {displayPayStatus}
                            </span>
                            <Edit2
                              size={11}
                              className="text-gray-400 group-hover/pay:text-black transition-colors"
                            />
                          </span>
                          {booking.paymentMethod && adv > 0 && (
                            <span className="block text-[10px] text-gray-400 font-medium mt-0.5">
                              {booking.paymentMethod}
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {needsPrice && (
                            <button
                              onClick={() => {
                                const suggestedPrice = bPrice > 0 ? bPrice : 0;
                                const suggestedAmt = suggestedPrice > 0 ? Math.max(0, bDays * suggestedPrice * (booking.numberOfRooms || 1) - bDiscount) : 0;
                                setRoomFixModal(booking);
                                setRoomFixForm({
                                  price: String(suggestedPrice),
                                  amount: String(suggestedAmt),
                                });
                              }}
                              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                              title="Fix nightly price and total amount"
                            >
                              <Edit2 size={13} /> Fix Price
                            </button>
                          )}
                          {booking.status === "Pending" && !needsPrice && (
                            <button
                              onClick={() => updateBooking(booking.id, { status: "Confirmed" })}
                              className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm flex items-center gap-1"
                              title="Click to confirm booking"
                            >
                              <CheckCircle size={14} /> Confirm
                            </button>
                          )}
                          {matchedInHouse && (
                            <button
                              type="button"
                              onClick={() => checkOutGuest(matchedInHouse.id)}
                              title="Check out guest & mark booking Completed"
                              className="px-3 py-1.5 bg-black hover:bg-red-600 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm inline-flex items-center gap-1 cursor-pointer"
                            >
                              <LogOut size={13} /> Check Out
                            </button>
                          )}
                          <select
                            value={booking.status}
                            onChange={(e) => updateBooking(booking.id, { status: e.target.value as BookingStatus })}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer outline-none border ${
                              booking.status === "Confirmed" ? "bg-green-100 text-green-700 border-green-200" :
                              booking.status === "Completed" ? "bg-blue-100 text-blue-700 border-blue-200" :
                              booking.status === "Pending" ? "bg-orange-100 text-orange-700 border-orange-200" :
                              "bg-red-100 text-red-700 border-red-200"
                            }`}
                          >
                            <option value="Confirmed">Confirmed</option>
                            <option value="Completed">Completed</option>
                            <option value="Pending">Pending</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setDetailsBooking(booking)}
                            title="View full booking & contact details"
                            aria-label={`View details for ${booking.id}`}
                            className="p-2 text-gray-400 hover:text-black rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: "room",
                                id: booking.id,
                                guest: booking.guestName,
                              })
                            }
                            title="Delete booking"
                            aria-label={`Delete booking ${booking.id}`}
                            className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {activeTab === "events" && paginatedEvents.map((booking, idx) => (
                  <tr
                    key={`${booking.id}-${idx}`}
                    className="hover:bg-gold/5 transition-colors group"
                  >
                    <td className="px-6 py-5 font-black text-black">{booking.id}</td>
                    <td className="px-6 py-5">
                      <p className="font-bold text-gray-800">{booking.contactName}</p>
                      {booking.phone && (
                        <a
                          href={`tel:${booking.phone.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-black font-medium hover:underline"
                        >
                          <Phone size={11} /> {booking.phone}
                        </a>
                      )}
                    </td>
                    <td className="px-6 py-5">
                      <p className="font-bold text-black text-sm">{booking.eventType}</p>
                      {booking.requirements && (
                        <p className="text-xs text-gray-400 truncate max-w-[200px]" title={booking.requirements}>
                          {booking.requirements}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-5 font-medium text-gray-500 whitespace-nowrap">{booking.date}</td>
                    <td className="px-6 py-5 font-medium text-gray-600 whitespace-nowrap">{booking.guests} guests</td>
                    <td className="px-6 py-5 whitespace-nowrap">
                      {booking.amount && booking.amount > 0 ? (() => {
                        const eventCollected = getEventCollectedAmount(booking);
                        return (
                          <div>
                            <span className="font-black text-green-700 block">RWF {booking.amount.toLocaleString()}</span>
                            <span className="text-[10px] font-bold text-gray-500">
                              {booking.paymentStatus || "Not Yet Paid"} · Paid RWF {eventCollected.toLocaleString()}
                            </span>
                          </div>
                        );
                      })() : (
                        <span className="inline-block px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-xs font-black border border-amber-200">
                          Not Fixed
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setEventFixModal(booking);
                            setEventFixForm({
                              amount: String(booking.amount || 0),
                              paidAmount: String(getEventCollectedAmount(booking)),
                              paymentMethod: booking.paymentMethod || "Cash",
                              paymentStatus: booking.paymentStatus || "Not Yet Paid",
                              status: booking.status,
                            });
                          }}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm inline-flex items-center gap-1 cursor-pointer"
                          title="Set or update event price"
                        >
                          <Edit2 size={13} /> {booking.amount && booking.amount > 0 ? "Edit Price" : "Fix Price"}
                        </button>
                        <select
                          value={booking.status}
                          onChange={(e) => {
                            const newStatus = e.target.value as "Pending" | "Confirmed" | "Completed" | "Declined";
                            updateConferenceBooking(booking.id, { status: newStatus });
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer outline-none border ${
                            booking.status === "Confirmed" ? "bg-green-100 text-green-700 border-green-200" :
                            booking.status === "Completed" ? "bg-blue-100 text-blue-700 border-blue-200" :
                            booking.status === "Pending" ? "bg-orange-100 text-orange-700 border-orange-200" :
                            "bg-red-100 text-red-700 border-red-200"
                          }`}
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Completed">Completed</option>
                          <option value="Pending">Pending</option>
                          <option value="Declined">Declined</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: "event",
                              id: booking.id,
                              guest: booking.contactName,
                            })
                          }
                          title="Delete event booking"
                          aria-label={`Delete event booking ${booking.id}`}
                          className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {activeTab === "sauna" && paginatedSauna.map((booking, idx) => (
                  <tr
                    key={`${booking.id}-${idx}`}
                    className="hover:bg-amber-50/20 transition-colors group"
                  >
                    <td className="px-6 py-5 font-black text-black">{booking.id}</td>
                    <td className="px-6 py-5">
                      <p className="font-bold text-gray-800">{booking.guestName}</p>
                      {booking.phone && (
                        <a
                          href={`tel:${booking.phone.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-black font-medium hover:underline block"
                        >
                          <Phone size={11} /> {booking.phone}
                        </a>
                      )}
                      {booking.roomNumber && (
                        <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-1.5 py-0.5 rounded">
                          {booking.roomNumber}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-5">
                      <p className="font-bold text-black text-sm">{booking.sessionType}</p>
                      <p className="text-xs text-gray-500 font-medium">{booking.guests} guest(s)</p>
                    </td>
                    <td className="px-6 py-5 text-xs text-gray-600">
                      <span className="font-bold block text-black">{booking.date}</span>
                      <span>{booking.timeSlot}</span>
                    </td>
                    <td className="px-6 py-5 font-bold text-black">
                      {booking.price > 0 ? `RWF ${booking.price.toLocaleString()}` : <span className="text-amber-600 italic text-xs">Pending Fix</span>}
                    </td>
                    <td className="px-6 py-5 font-black text-green-600">
                      <span className="block">RWF {(booking.amount || 0).toLocaleString()}</span>
                      <span className="text-[10px] font-bold text-gray-500">
                        Paid: RWF {getSaunaCollectedAmount(booking).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <select
                        value={booking.paymentStatus || "Not Yet Paid"}
                        onChange={(e) => {
                          const nextStatus = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                          const totalAmt = Math.max(0, Number(booking.amount) || (Number(booking.price) || 0) * (booking.guests || 1));
                          if (nextStatus === "Full Paid") {
                            updateSaunaBooking(booking.id, {
                              paymentStatus: "Full Paid",
                              paidAmount: totalAmt,
                              paymentDate: getTodayIso(),
                            });
                          } else if (nextStatus === "Not Yet Paid") {
                            updateSaunaBooking(booking.id, {
                              paymentStatus: "Not Yet Paid",
                              paidAmount: 0,
                              paymentDate: "",
                            });
                          } else {
                            const entered = window.prompt(
                              `Enter exact amount collected for ${booking.guestName} (RWF, max ${totalAmt.toLocaleString()}):`,
                              String(getSaunaCollectedAmount(booking) || "")
                            );
                            if (entered === null) return;
                            const parsed = Math.max(0, Math.min(totalAmt, parseFloat(entered) || 0));
                            updateSaunaBooking(booking.id, {
                              paymentStatus: parsed <= 0 ? "Not Yet Paid" : parsed >= totalAmt ? "Full Paid" : "Partially Paid",
                              paidAmount: parsed,
                              paymentDate: parsed > 0 ? getTodayIso() : "",
                            });
                          }
                        }}
                        className={`text-xs font-bold px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                          booking.paymentStatus === "Full Paid"
                            ? "bg-green-50 text-green-700 border-green-200"
                            : booking.paymentStatus === "Partially Paid"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-red-50 text-red-700 border-red-200"
                        }`}
                      >
                        <option value="Not Yet Paid">Not Yet Paid</option>
                        <option value="Partially Paid">Partially Paid</option>
                        <option value="Full Paid">Full Paid</option>
                      </select>
                    </td>
                    <td className="px-6 py-5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {booking.status === "Pending" && (
                          <button
                            onClick={() => {
                              setSaunaFixModal(booking);
                              const p = booking.price > 0 ? booking.price : DEFAULT_SAUNA_PRICE;
                              setSaunaFixForm({
                                price: String(p),
                                amount: String(booking.amount > 0 ? booking.amount : p * (booking.guests || 1)),
                                paidAmount: String(getSaunaCollectedAmount(booking)),
                                paymentMethod: booking.paymentMethod || "Cash",
                                paymentStatus: booking.paymentStatus || "Not Yet Paid",
                              });
                            }}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                            title="Fix price & confirm"
                          >
                            <Edit2 size={13} /> Fix Price
                          </button>
                        )}
                        <select
                          value={booking.status}
                          onChange={(e) => {
                            updateSaunaBooking(booking.id, { status: e.target.value as any });
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer outline-none border ${
                            booking.status === "Confirmed" ? "bg-green-100 text-green-700 border-green-200" :
                            booking.status === "Pending" ? "bg-amber-100 text-amber-700 border-amber-200" :
                            booking.status === "Completed" ? "bg-blue-100 text-blue-700 border-blue-200" :
                            "bg-red-100 text-red-700 border-red-200"
                          }`}
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Pending">Pending</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: "sauna",
                              id: booking.id,
                              guest: booking.guestName,
                            })
                          }
                          title="Delete sauna booking"
                          aria-label={`Delete sauna booking ${booking.id}`}
                          className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {activeTab === "due" &&
                  paginatedDueItems.map((item) => {
                    const waDigits = (item.phone || "").replace(/[^0-9]/g, "");
                    const badgeClass =
                      item.category === "overdue"
                        ? "bg-rose-100 text-rose-800 border-rose-200"
                        : item.category === "due_today"
                        ? "bg-amber-100 text-amber-800 border-amber-200"
                        : item.category === "arrival_due"
                        ? "bg-orange-100 text-orange-800 border-orange-200"
                        : item.category === "in_house"
                        ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                        : "bg-gray-100 text-gray-700 border-gray-200";

                    return (
                      <tr key={item.uid} className="hover:bg-rose-50/20 transition-colors group">
                        <td className="px-6 py-5">
                          <span
                            className={`inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border mb-1 ${
                              item.kind === "room"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : item.kind === "event"
                                ? "bg-purple-50 text-purple-700 border-purple-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {item.kind === "room"
                              ? "Room"
                              : item.kind === "event"
                              ? "Conference"
                              : "Sauna"}
                          </span>
                          <p className="font-black text-black text-xs">{item.id}</p>
                          <p className="text-xs text-gray-500 font-medium">{item.summary}</p>
                        </td>
                        <td className="px-6 py-5">
                          {item.roomBooking ? (
                            <button
                              type="button"
                              onClick={() => setDetailsBooking(item.roomBooking!)}
                              className="inline-flex items-center gap-1.5 text-left font-bold text-black hover:text-amber-700 cursor-pointer"
                            >
                              <span>{item.guestName}</span>
                              <Eye size={13} className="text-gray-400" />
                            </button>
                          ) : (
                            <p className="font-bold text-black">{item.guestName}</p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                            {item.phone && (
                              <a
                                href={`tel:${item.phone.replace(/\s+/g, "")}`}
                                className="inline-flex items-center gap-1 text-gray-600 hover:text-black hover:underline"
                              >
                                <Phone size={11} /> {item.phone}
                              </a>
                            )}
                            {waDigits.length >= 7 && (
                              <a
                                href={`https://wa.me/${waDigits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-bold hover:underline"
                              >
                                <MessageSquare size={11} /> WhatsApp
                              </a>
                            )}
                            {item.email && (
                              <a
                                href={`mailto:${item.email}`}
                                className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:underline max-w-[200px] truncate"
                                title={item.email}
                              >
                                <Mail size={11} /> <span className="truncate">{item.email}</span>
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap">
                          <p className="font-bold text-black text-xs">{item.dateLabel}</p>
                          <span
                            className={`mt-1 inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded border ${
                              item.status === "Confirmed"
                                ? "bg-green-50 text-green-700 border-green-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-black px-2.5 py-1 rounded-lg border ${badgeClass}`}
                          >
                            <Clock size={12} />
                            {item.urgencyLabel}
                          </span>
                        </td>
                        <td className="px-6 py-5">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.roomBooking) {
                                openRoomPaymentModal(item.roomBooking);
                              } else if (item.eventBooking) {
                                setEventFixModal(item.eventBooking);
                                setEventFixForm({
                                  amount: String(item.eventBooking.amount || 0),
                                  paidAmount: String(getEventCollectedAmount(item.eventBooking)),
                                  paymentMethod: item.eventBooking.paymentMethod || "Cash",
                                  paymentStatus: item.eventBooking.paymentStatus || "Not Yet Paid",
                                  status: item.eventBooking.status,
                                });
                              } else if (item.saunaBooking) {
                                setSaunaFixModal(item.saunaBooking);
                                const p =
                                  item.saunaBooking.price > 0
                                    ? item.saunaBooking.price
                                    : DEFAULT_SAUNA_PRICE;
                                setSaunaFixForm({
                                  price: String(p),
                                  amount: String(
                                    item.saunaBooking.amount > 0
                                      ? item.saunaBooking.amount
                                      : p * (item.saunaBooking.guests || 1)
                                  ),
                                  paidAmount: String(getSaunaCollectedAmount(item.saunaBooking)),
                                  paymentMethod: item.saunaBooking.paymentMethod || "Cash",
                                  paymentStatus: item.saunaBooking.paymentStatus || "Not Yet Paid",
                                });
                              }
                            }}
                            className="text-left rounded-xl px-2.5 py-1.5 -mx-2.5 -my-1.5 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-all cursor-pointer"
                            title="Click to update payment"
                          >
                            <span className="font-black text-emerald-700 text-xs block">
                              Paid: RWF {item.paidAmount.toLocaleString()}
                            </span>
                            {item.balanceDue > 0 ? (
                              <span className="font-black text-rose-600 text-xs block">
                                Balance: RWF {item.balanceDue.toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-gray-500 block">
                                {item.paymentStatus}
                              </span>
                            )}
                          </button>
                        </td>
                        <td className="px-6 py-5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            {item.inHouseGuest ? (
                              <button
                                type="button"
                                onClick={() => checkOutGuest(item.inHouseGuest!.id)}
                                className="px-3 py-1.5 bg-black hover:bg-red-600 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                                title="Check out in-house guest & automatically mark booking Completed"
                              >
                                <LogOut size={13} /> Check Out &amp; Complete
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.kind === "room") {
                                    updateBooking(item.id, { status: "Completed" });
                                  } else if (item.kind === "event") {
                                    updateConferenceBooking(item.id, { status: "Completed" });
                                  } else {
                                    updateSaunaBooking(item.id, { status: "Completed" });
                                  }
                                }}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle size={13} /> Mark Completed
                              </button>
                            )}
                            {item.roomBooking && (
                              <button
                                type="button"
                                onClick={() => setDetailsBooking(item.roomBooking!)}
                                title="View booking details"
                                className="p-2 text-gray-400 hover:text-black rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                              >
                                <Eye size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {((activeTab === "rooms" && filteredBookings.length === 0) ||
                  (activeTab === "events" && filteredEvents.length === 0) ||
                  (activeTab === "sauna" && filteredSauna.length === 0) ||
                  (activeTab === "due" && filteredDueItems.length === 0)) && (
                  <tr>
                    <td colSpan={activeTab === "rooms" ? 10 : activeTab === "sauna" ? 8 : activeTab === "due" ? 6 : 7} className="px-6 py-12 text-center text-gray-400 font-medium">
                      {activeTab === "due"
                        ? "No uncompleted or due bookings need follow-up right now."
                        : `No ${activeTab} bookings found.`}
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
        {activeTotalItems > 0 && (
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold text-gray-500">
            <span>
              Showing <span className="text-black font-black">{pageStart + 1}–{pageEnd}</span> of{" "}
              <span className="text-black font-black">{activeTotalItems}</span>{" "}
              {activeTab === "due"
                ? "due / open bookings"
                : `${activeTab === "rooms" ? "room" : activeTab === "events" ? "event" : "sauna"} bookings`}{" "}
              (5 per page)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-black hover:bg-gray-100 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronLeft size={15} /> Newer
              </button>
              <span className="px-2 tabular-nums text-black font-black">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-black hover:bg-gray-100 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                Previous <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
      {/* Add Room Booking Modal */}
      <AnimatePresence>
        {addModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="bg-white rounded-3xl p-8 w-full max-w-lg shadow-2xl relative max-h-[90vh] overflow-y-auto">
              <button onClick={() => setAddModal(false)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors">
                <X size={20} />
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-black rounded-xl"><BedDouble size={20} className="text-gold" /></div>
                <h2 className="text-2xl font-black text-black">New Room Booking</h2>
              </div>
              <form onSubmit={handleSaveBooking} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Guest Name</label>
                    <input required type="text" value={form.guestName} onChange={e => setForm({ ...form, guestName: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="e.g. Alice Smith" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Phone</label>
                    <input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="+250..." />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Email (Optional)</label>
                    <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="guest@example.com" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Guests</label>
                    <input type="number" min="1" value={form.guestCount} onChange={e => setForm({ ...form, guestCount: parseInt(e.target.value, 10) || 1 })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Special Requests / Notes</label>
                  <input type="text" value={form.specialRequests} onChange={e => setForm({ ...form, specialRequests: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="Late check-in, extra bed, airport pickup..." />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Select Room</label>
                    <select
                      value={form.roomId || (selectedRoom?.id ?? "")}
                      onChange={e => {
                        const targetRoom = roomsData.find(r => r.id === e.target.value);
                        if (targetRoom) {
                          setForm({
                            ...form,
                            roomId: targetRoom.id,
                            roomType: targetRoom.type,
                            price: targetRoom.price || 0,
                          });
                        }
                      }}
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold"
                    >
                      {roomsData.length > 0 ? (
                        roomsData.map(r => (
                          <option key={r.id} value={r.id}>
                            Room {r.id} — {r.type} ({r.price && r.price > 0 ? `RWF ${r.price.toLocaleString()} / night` : "Price Not Fixed"}) [{r.status}]
                          </option>
                        ))
                      ) : (
                        <option value="">No rooms available</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Price / Night (RWF)</label>
                    <div className="relative">
                      {selectedRoomFixedPrice !== null ? (
                        <>
                          <input
                            type="number"
                            readOnly
                            value={formPrice}
                            className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-100 text-black font-black text-sm cursor-not-allowed outline-none"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-green-700 uppercase bg-green-50 px-2 py-0.5 rounded border border-green-200">
                            Fixed Rate
                          </span>
                        </>
                      ) : (
                        <>
                          <input
                            type="number"
                            min="1"
                            required
                            value={form.price || ""}
                            onChange={e => setForm({ ...form, price: parseFloat(e.target.value) || 0 })}
                            placeholder="Enter nightly price"
                            className="w-full px-4 py-3 pr-24 rounded-xl border-2 border-amber-300 bg-amber-50/40 text-black font-black text-sm focus:outline-none focus:border-gold"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-amber-800 uppercase bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                            Not Fixed
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1 font-medium">
                      {selectedRoomFixedPrice !== null
                        ? "Fixed in Dashboard Room Pricing"
                        : "Room has no fixed rate yet — enter nightly price"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Check-In Date</label>
                    <input required type="date" value={form.checkIn} onChange={e => setForm({ ...form, checkIn: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Check-Out Date</label>
                    <input required type="date" value={form.checkOut} min={form.checkIn} onChange={e => setForm({ ...form, checkOut: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Number of Rooms</label>
                    <input type="number" min="1" value={form.numberOfRooms} onChange={e => setForm({ ...form, numberOfRooms: parseInt(e.target.value) || 1 })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Discount (RWF)</label>
                    <input type="number" min="0" value={form.discount} onChange={e => setForm({ ...form, discount: parseFloat(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="0" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Status</label>
                    <select 
                      value={form.paymentStatus} 
                      onChange={e => {
                        const ps = e.target.value as any;
                        setForm({ 
                          ...form, 
                          paymentStatus: ps,
                          advancePaid: ps === "Full Paid" ? formTotalRevenue : (ps === "Not Yet Paid" ? 0 : form.advancePaid)
                        });
                      }} 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold"
                    >
                      <option value="Full Paid">Full Paid (Advance 100%)</option>
                      <option value="Partially Paid">Partially Paid (Advance Deposit)</option>
                      <option value="Not Yet Paid">Not Yet Paid (Pay at Check-In)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Method</label>
                    <select 
                      value={form.paymentMethod} 
                      onChange={e => setForm({ ...form, paymentMethod: e.target.value })} 
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money (MoMo)</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Credit Card">Credit Card</option>
                    </select>
                  </div>
                </div>

                {form.paymentStatus === "Partially Paid" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Advance Deposit (RWF)</label>
                      <input 
                        type="number" 
                        min="0" 
                        max={formTotalRevenue}
                        value={form.advancePaid} 
                        onChange={e => setForm({ ...form, advancePaid: parseFloat(e.target.value) || 0 })} 
                        className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-bold text-sm focus:outline-none focus:border-gold" 
                        placeholder="0" 
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Date</label>
                      <input 
                        type="date" 
                        value={form.advanceDate} 
                        onChange={e => setForm({ ...form, advanceDate: e.target.value })} 
                        className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" 
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Initial Status</label>
                  <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as BookingStatus })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                    <option value="Pending">Pending (Awaiting Receptionist Confirmation)</option>
                    <option value="Confirmed">Confirmed</option>
                  </select>
                </div>

                {/* Calculation breakdown */}
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-1.5 text-xs text-gray-600 font-bold">
                  <div className="flex justify-between">
                    <span>Days:</span>
                    <span>{formDays} night(s)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Rate:</span>
                    <span>{formDays} d × RWF {formPrice.toLocaleString()} × {formRooms} room(s)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>RWF {(formDays * formPrice * formRooms).toLocaleString()}</span>
                  </div>
                  {formDiscount > 0 && (
                    <div className="flex justify-between text-red-600">
                      <span>Discount:</span>
                      <span>-RWF {formDiscount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-gray-200 flex justify-between items-center text-sm font-black text-black">
                    <span>Total Revenue:</span>
                    <span className="text-green-600 text-lg">RWF {formTotalRevenue.toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setAddModal(false)} className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors">Cancel</button>
                  <button type="submit" className="flex-1 py-3 rounded-xl font-bold bg-black text-white hover:bg-gray-900 transition-all shadow-md">Create Booking</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Add Sauna Booking Modal */}
        {saunaModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="bg-white rounded-3xl p-8 w-full max-w-lg shadow-2xl relative max-h-[90vh] overflow-y-auto">
              <button onClick={() => setSaunaModal(false)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer">
                <X size={20} />
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-sm">
                  <Flame size={20} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-black">New Sauna Booking</h2>
                  <p className="text-xs text-gray-500 font-medium">Register guest and set session rate</p>
                </div>
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                const totalAmt = Number(saunaForm.amount) || ((Number(saunaForm.price) || 0) * (saunaForm.guests || 1));
                const paidAmt =
                  saunaForm.paymentStatus === "Full Paid"
                    ? totalAmt
                    : saunaForm.paymentStatus === "Not Yet Paid"
                    ? 0
                    : Math.min(totalAmt, Math.max(0, Number(saunaForm.paidAmount) || 0));
                const normalizedStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
                  paidAmt <= 0 ? "Not Yet Paid" : totalAmt > 0 && paidAmt >= totalAmt ? "Full Paid" : "Partially Paid";
                await addSaunaBooking({
                  ...saunaForm,
                  price: Number(saunaForm.price) || 0,
                  amount: totalAmt,
                  paidAmount: paidAmt,
                  paymentStatus: normalizedStatus,
                  paymentDate: paidAmt > 0 ? getTodayIso() : undefined,
                  status: "Confirmed",
                });
                setSaunaModal(false);
                setSaunaForm({
                  guestName: "",
                  phone: "",
                  roomNumber: "",
                  date: getTodayIso(),
                  timeSlot: "14:00 - 15:30",
                  guests: 1,
                  sessionType: "Traditional Dry Sauna",
                  price: 10000,
                  amount: 10000,
                  paidAmount: 0,
                  paymentMethod: "Cash",
                  paymentStatus: "Not Yet Paid",
                  notes: "",
                });
              }} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Guest Full Name *</label>
                  <input required type="text" value={saunaForm.guestName} onChange={e => setSaunaForm({ ...saunaForm, guestName: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="Guest Name" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Phone Number *</label>
                    <input required type="tel" value={saunaForm.phone} onChange={e => setSaunaForm({ ...saunaForm, phone: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="+250..." />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Room # (Optional)</label>
                    <input type="text" value={saunaForm.roomNumber} onChange={e => setSaunaForm({ ...saunaForm, roomNumber: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="e.g. 104" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Date *</label>
                    <input required type="date" value={saunaForm.date} onChange={e => setSaunaForm({ ...saunaForm, date: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Guests Count</label>
                    <input required type="number" min="1" max="15" value={saunaForm.guests} onChange={e => {
                      const g = parseInt(e.target.value) || 1;
                      setSaunaForm({ ...saunaForm, guests: g, amount: g * (saunaForm.price || 10000) });
                    }} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Session Type</label>
                    <select value={saunaForm.sessionType} onChange={e => setSaunaForm({ ...saunaForm, sessionType: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Traditional Dry Sauna">Traditional Dry Sauna</option>
                      <option value="Steam Sauna & Detox">Steam Sauna & Detox</option>
                      <option value="Herbal Detox & Aromatherapy">Herbal Detox & Aromatherapy</option>
                      <option value="Private VIP Suite Session">Private VIP Suite Session</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Time Slot</label>
                    <input required type="text" value={saunaForm.timeSlot} onChange={e => setSaunaForm({ ...saunaForm, timeSlot: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="14:00 - 15:30" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Price / Person (RWF)</label>
                    <input type="number" min="0" value={saunaForm.price} onChange={e => {
                      const p = parseFloat(e.target.value) || 0;
                      setSaunaForm({ ...saunaForm, price: p, amount: p * (saunaForm.guests || 1) });
                    }} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Total Revenue (RWF)</label>
                    <input type="number" min="0" value={saunaForm.amount} onChange={e => setSaunaForm({ ...saunaForm, amount: parseFloat(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-green-50 text-green-700 font-black text-sm focus:outline-none focus:border-gold" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Method</label>
                    <select value={saunaForm.paymentMethod} onChange={e => setSaunaForm({ ...saunaForm, paymentMethod: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Status</label>
                    <select value={saunaForm.paymentStatus} onChange={e => {
                      const next = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                      setSaunaForm({
                        ...saunaForm,
                        paymentStatus: next,
                        paidAmount: next === "Full Paid" ? saunaForm.amount : next === "Not Yet Paid" ? 0 : saunaForm.paidAmount,
                      });
                    }} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Not Yet Paid">Not Yet Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Full Paid">Full Paid</option>
                    </select>
                  </div>
                </div>
                {saunaForm.paymentStatus === "Partially Paid" && (
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Amount Paid Now (RWF) *</label>
                    <input type="number" required min="1" max={saunaForm.amount} value={saunaForm.paidAmount || ""} onChange={e => setSaunaForm({ ...saunaForm, paidAmount: parseFloat(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-xl border-2 border-amber-200 bg-amber-50/40 text-black font-black text-sm focus:outline-none focus:border-gold" placeholder="Enter exact cash/MoMo collected" />
                  </div>
                )}
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setSaunaModal(false)} className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer">Cancel</button>
                  <button type="submit" className="flex-1 py-3 rounded-xl font-bold bg-amber-500 hover:bg-amber-600 text-white transition-all shadow-md cursor-pointer">Save Booking</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Fix Sauna Price Modal */}
        {saunaFixModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl relative">
              <button onClick={() => setSaunaFixModal(null)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer">
                <X size={20} />
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-sm">
                  <Flame size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-black">Fix Sauna Price</h2>
                  <p className="text-xs text-amber-700 font-bold uppercase">{saunaFixModal.id} • {saunaFixModal.guestName}</p>
                </div>
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                const totalAmt = parseFloat(saunaFixForm.amount) || ((parseFloat(saunaFixForm.price) || 0) * (saunaFixModal.guests || 1));
                const paidAmt =
                  saunaFixForm.paymentStatus === "Full Paid"
                    ? totalAmt
                    : saunaFixForm.paymentStatus === "Not Yet Paid"
                    ? 0
                    : Math.min(totalAmt, Math.max(0, parseFloat(saunaFixForm.paidAmount) || 0));
                const finalStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
                  paidAmt <= 0 ? "Not Yet Paid" : totalAmt > 0 && paidAmt >= totalAmt ? "Full Paid" : "Partially Paid";
                await updateSaunaBooking(saunaFixModal.id, {
                  price: parseFloat(saunaFixForm.price) || 0,
                  amount: totalAmt,
                  paidAmount: paidAmt,
                  paymentMethod: saunaFixForm.paymentMethod,
                  paymentStatus: finalStatus,
                  paymentDate: paidAmt > 0 ? getTodayIso() : "",
                  status: "Confirmed",
                });
                setSaunaFixModal(null);
              }} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Price / Person (RWF)</label>
                  <input type="number" required min="0" value={saunaFixForm.price} onChange={e => {
                    const p = parseFloat(e.target.value) || 0;
                    setSaunaFixForm({
                      ...saunaFixForm,
                      price: e.target.value,
                      amount: String(p * (saunaFixModal.guests || 1))
                    });
                  }} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Total Amount (RWF)</label>
                  <input type="number" required min="0" value={saunaFixForm.amount} onChange={e => setSaunaFixForm({ ...saunaFixForm, amount: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-green-50 text-green-700 font-black text-sm focus:outline-none focus:border-gold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Status</label>
                  <select value={saunaFixForm.paymentStatus} onChange={e => {
                    const next = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                    setSaunaFixForm({
                      ...saunaFixForm,
                      paymentStatus: next,
                      paidAmount: next === "Full Paid" ? saunaFixForm.amount : next === "Not Yet Paid" ? "0" : saunaFixForm.paidAmount,
                    });
                  }} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                    <option value="Not Yet Paid">Not Yet Paid</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Full Paid">Full Paid</option>
                  </select>
                </div>
                {saunaFixForm.paymentStatus === "Partially Paid" && (
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Exact Amount Paid (RWF) *</label>
                    <input type="number" required min="1" max={parseFloat(saunaFixForm.amount) || undefined} value={saunaFixForm.paidAmount} onChange={e => setSaunaFixForm({ ...saunaFixForm, paidAmount: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-amber-200 bg-amber-50/40 text-black font-black text-sm focus:outline-none focus:border-gold" placeholder="Enter exact collected amount" />
                  </div>
                )}
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setSaunaFixModal(null)} className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer">Cancel</button>
                  <button type="submit" className="flex-1 py-3 rounded-xl font-bold bg-amber-500 hover:bg-amber-600 text-white transition-all shadow-md cursor-pointer">Confirm &amp; Fix</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
        {/* Fix Room Booking Price Modal */}
        {roomFixModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl relative">
              <button onClick={() => setRoomFixModal(null)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer">
                <X size={20} />
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-sm">
                  <BedDouble size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-black">Fix Room Booking Price</h2>
                  <p className="text-xs text-amber-700 font-bold uppercase">{roomFixModal.id} • {roomFixModal.guestName}</p>
                </div>
              </div>

              <form onSubmit={(e) => {
                e.preventDefault();
                updateBooking(roomFixModal.id, {
                  price: Math.max(0, parseFloat(roomFixForm.price) || 0),
                  amount: Math.max(0, parseFloat(roomFixForm.amount) || 0),
                });
                setRoomFixModal(null);
              }} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Price / Night (RWF)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={roomFixForm.price}
                    onChange={e => {
                      const p = parseFloat(e.target.value) || 0;
                      const dDays = roomFixModal.days || 1;
                      const dRooms = roomFixModal.numberOfRooms || 1;
                      const dDisc = roomFixModal.discount || 0;
                      setRoomFixForm({
                        price: e.target.value,
                        amount: String(Math.max(0, dDays * p * dRooms - dDisc)),
                      });
                    }}
                    className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Total Stay Amount (RWF)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={roomFixForm.amount}
                    onChange={e => setRoomFixForm({ ...roomFixForm, amount: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-green-50 text-green-700 font-black text-sm focus:outline-none focus:border-gold"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setRoomFixModal(null)} className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer">Cancel</button>
                  <button type="submit" className="flex-1 py-3 rounded-xl font-bold bg-amber-500 hover:bg-amber-600 text-white transition-all shadow-md cursor-pointer">Save Price</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* New Event Booking Modal */}
        {eventModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="bg-white rounded-3xl p-8 w-full max-w-lg shadow-2xl relative max-h-[90vh] overflow-y-auto">
              <button onClick={() => setEventModal(false)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer">
                <X size={20} />
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-black rounded-xl"><CalendarIcon size={20} className="text-gold" /></div>
                <div>
                  <h2 className="text-2xl font-black text-black">New Event / Conference</h2>
                  <p className="text-xs text-gray-500 font-medium">Register walk-in conference, wedding, or banquet</p>
                </div>
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                const totalAmt = Math.max(0, Number(eventForm.amount) || 0);
                const paidAmt =
                  eventForm.paymentStatus === "Full Paid"
                    ? totalAmt
                    : eventForm.paymentStatus === "Not Yet Paid"
                    ? 0
                    : Math.min(totalAmt, Math.max(0, Number(eventForm.paidAmount) || 0));
                const normalizedStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
                  paidAmt <= 0 ? "Not Yet Paid" : totalAmt > 0 && paidAmt >= totalAmt ? "Full Paid" : "Partially Paid";
                await addConferenceBooking({
                  contactName: eventForm.contactName.trim(),
                  phone: eventForm.phone.trim(),
                  eventType: eventForm.eventType,
                  guests: Math.max(1, Number(eventForm.guests) || 1),
                  date: eventForm.date,
                  amount: totalAmt,
                  paidAmount: paidAmt,
                  paymentMethod: eventForm.paymentMethod,
                  paymentStatus: normalizedStatus,
                  paymentDate: paidAmt > 0 ? getTodayIso() : undefined,
                  requirements: eventForm.requirements,
                  status: eventForm.status,
                });
                setEventModal(false);
                setEventForm({
                  contactName: "",
                  phone: "",
                  eventType: "Corporate Conference / Meeting",
                  guests: 50,
                  date: getTodayIso(),
                  amount: 0,
                  paidAmount: 0,
                  paymentMethod: "Cash",
                  paymentStatus: "Not Yet Paid",
                  requirements: "",
                  status: "Confirmed",
                });
              }} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Contact Name *</label>
                    <input required type="text" value={eventForm.contactName} onChange={e => setEventForm({ ...eventForm, contactName: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="Client / Organization" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Phone *</label>
                    <input required type="tel" value={eventForm.phone} onChange={e => setEventForm({ ...eventForm, phone: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="+250..." />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Event Type *</label>
                    <input required type="text" value={eventForm.eventType} onChange={e => setEventForm({ ...eventForm, eventType: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="Wedding, Summit, Workshop..." />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Event Date *</label>
                    <input required type="date" value={eventForm.date} onChange={e => setEventForm({ ...eventForm, date: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Guests Count *</label>
                    <input required type="number" min="1" value={eventForm.guests} onChange={e => setEventForm({ ...eventForm, guests: parseInt(e.target.value, 10) || 1 })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Total Amount (RWF)</label>
                    <input type="number" min="0" value={eventForm.amount} onChange={e => setEventForm({ ...eventForm, amount: parseFloat(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-green-50 text-green-700 font-black text-sm focus:outline-none focus:border-gold" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Method</label>
                    <select value={eventForm.paymentMethod} onChange={e => setEventForm({ ...eventForm, paymentMethod: e.target.value })} className="w-full px-3 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Status</label>
                    <select value={eventForm.paymentStatus} onChange={e => {
                      const next = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                      setEventForm({
                        ...eventForm,
                        paymentStatus: next,
                        paidAmount: next === "Full Paid" ? eventForm.amount : next === "Not Yet Paid" ? 0 : eventForm.paidAmount,
                      });
                    }} className="w-full px-3 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Not Yet Paid">Not Yet Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Full Paid">Full Paid</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Status</label>
                    <select value={eventForm.status} onChange={e => setEventForm({ ...eventForm, status: e.target.value as any })} className="w-full px-3 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Confirmed">Confirmed</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                </div>
                {eventForm.paymentStatus === "Partially Paid" && (
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Exact Amount Paid Now (RWF) *</label>
                    <input type="number" required min="1" max={eventForm.amount} value={eventForm.paidAmount || ""} onChange={e => setEventForm({ ...eventForm, paidAmount: parseFloat(e.target.value) || 0 })} className="w-full px-4 py-3 rounded-xl border-2 border-amber-200 bg-amber-50/40 text-black font-black text-sm focus:outline-none focus:border-gold" placeholder="Enter exact deposit collected" />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Requirements / Notes</label>
                  <input type="text" value={eventForm.requirements} onChange={e => setEventForm({ ...eventForm, requirements: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold" placeholder="Sound system, buffet, projector..." />
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setEventModal(false)} className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer">Cancel</button>
                  <button type="submit" className="flex-1 py-3 rounded-xl font-bold bg-black text-white hover:bg-gray-900 transition-all shadow-md cursor-pointer">Save Event</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Fix Event Price Modal */}
        {eventFixModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl relative">
              <button onClick={() => setEventFixModal(null)} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer">
                <X size={20} />
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-sm">
                  <CalendarIcon size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-black">Set Event Price</h2>
                  <p className="text-xs text-amber-700 font-bold uppercase">{eventFixModal.id} • {eventFixModal.contactName}</p>
                </div>
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                const totalAmt = Math.max(0, parseFloat(eventFixForm.amount) || 0);
                const paidAmt =
                  eventFixForm.paymentStatus === "Full Paid"
                    ? totalAmt
                    : eventFixForm.paymentStatus === "Not Yet Paid"
                    ? 0
                    : Math.min(totalAmt, Math.max(0, parseFloat(eventFixForm.paidAmount) || 0));
                const finalStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
                  paidAmt <= 0 ? "Not Yet Paid" : totalAmt > 0 && paidAmt >= totalAmt ? "Full Paid" : "Partially Paid";
                await updateConferenceBooking(eventFixModal.id, {
                  amount: totalAmt,
                  paidAmount: paidAmt,
                  paymentMethod: eventFixForm.paymentMethod,
                  paymentStatus: finalStatus,
                  paymentDate: paidAmt > 0 ? getTodayIso() : "",
                  status: eventFixForm.status,
                });
                setEventFixModal(null);
              }} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Total Amount (RWF)</label>
                  <input type="number" required min="0" value={eventFixForm.amount} onChange={e => setEventFixForm({ ...eventFixForm, amount: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-green-50 text-green-700 font-black text-sm focus:outline-none focus:border-gold" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Method</label>
                    <select value={eventFixForm.paymentMethod} onChange={e => setEventFixForm({ ...eventFixForm, paymentMethod: e.target.value })} className="w-full px-3 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Status</label>
                    <select value={eventFixForm.paymentStatus} onChange={e => {
                      const next = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                      setEventFixForm({
                        ...eventFixForm,
                        paymentStatus: next,
                        paidAmount: next === "Full Paid" ? eventFixForm.amount : next === "Not Yet Paid" ? "0" : eventFixForm.paidAmount,
                      });
                    }} className="w-full px-3 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                      <option value="Not Yet Paid">Not Yet Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Full Paid">Full Paid</option>
                    </select>
                  </div>
                </div>
                {eventFixForm.paymentStatus === "Partially Paid" && (
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Exact Amount Paid (RWF) *</label>
                    <input type="number" required min="1" max={parseFloat(eventFixForm.amount) || undefined} value={eventFixForm.paidAmount} onChange={e => setEventFixForm({ ...eventFixForm, paidAmount: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-amber-200 bg-amber-50/40 text-black font-black text-sm focus:outline-none focus:border-gold" placeholder="Enter exact collected amount" />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Event Status</label>
                  <select value={eventFixForm.status} onChange={e => setEventFixForm({ ...eventFixForm, status: e.target.value as "Pending" | "Confirmed" | "Completed" | "Declined" })} className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold">
                    <option value="Confirmed">Confirmed</option>
                    <option value="Completed">Completed</option>
                    <option value="Pending">Pending</option>
                    <option value="Declined">Declined</option>
                  </select>
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setEventFixModal(null)} className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer">Cancel</button>
                  <button type="submit" className="flex-1 py-3 rounded-xl font-bold bg-amber-500 hover:bg-amber-600 text-white transition-all shadow-md cursor-pointer">Save Price</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Record / Update Room Payment Modal */}
        {roomPaymentModal && (() => {
          const totalStay = Math.max(0, Number(roomPaymentModal.amount) || 0);
          const alreadyCollected = getBookingCollectedAmount(roomPaymentModal);
          const currentBalance = Math.max(0, totalStay - alreadyCollected);
          const previewAdv =
            roomPaymentForm.paymentStatus === "Full Paid"
              ? totalStay
              : roomPaymentForm.paymentStatus === "Not Yet Paid"
              ? 0
              : Math.max(0, parseFloat(roomPaymentForm.advancePaid) || 0);
          const remaining = Math.max(0, totalStay - previewAdv);
          const canApplyAdvance =
            currentUser?.role === "admin" ||
            currentUser?.role === "manager" ||
            currentUser?.role === "accountant";
          const normGuestName = (roomPaymentModal.guestName || "").trim().toLowerCase();
          const normGuestPhone = (roomPaymentModal.phone || "").replace(/\D+/g, "");
          const matchingAdvances = activeStandaloneAdvances.filter((a) => {
            const aName = (a.guestName || "").trim().toLowerCase();
            const aPhone = (a.phone || "").replace(/\D+/g, "");
            return (
              (normGuestName && aName === normGuestName) ||
              (normGuestPhone.length >= 7 && aPhone.length >= 7 && aPhone === normGuestPhone)
            );
          });
          const selectedAdv =
            matchingAdvances.find((a) => a.id === advSettleId) || matchingAdvances[0] || null;
          const selectedAdvBal = selectedAdv
            ? selectedAdv.balanceRemaining ??
              Math.max(
                0,
                (selectedAdv.totalAmount || 0) -
                  (selectedAdv.consumedAmount || 0) -
                  (selectedAdv.refundedAmount || 0)
              )
            : 0;
          const maxAdvApply = Math.min(currentBalance, selectedAdvBal);

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="bg-white rounded-3xl p-7 w-full max-w-md shadow-2xl relative max-h-[90vh] overflow-y-auto"
              >
                <button
                  type="button"
                  onClick={() => setRoomPaymentModal(null)}
                  className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label="Close Payment Modal"
                >
                  <X size={20} />
                </button>
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2.5 bg-black text-gold rounded-xl shadow-sm">
                    <DollarSign size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-black">Update Room Payment</h2>
                    <p className="text-xs text-gray-500 font-bold">
                      {roomPaymentModal.id} • {roomPaymentModal.guestName}
                    </p>
                  </div>
                </div>

                <div className="mb-4 p-3.5 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-between text-xs">
                  <div>
                    <p className="text-gray-500 font-bold uppercase tracking-wider">Total Stay</p>
                    <p className="text-lg font-black text-black">RWF {totalStay.toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-gray-500 font-bold uppercase tracking-wider">Balance After</p>
                    <p className={`text-lg font-black ${remaining > 0 ? "text-amber-700" : "text-emerald-700"}`}>
                      RWF {remaining.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Pay with Customer Advance (Synced with Finance Hub — zero double-counting!) */}
                {matchingAdvances.length > 0 && currentBalance > 0 && (
                  <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-900">
                        <Wallet size={14} className="text-amber-600" />
                        Guest Advance Credit Available
                      </span>
                      <span className="text-xs font-black text-amber-900">
                        RWF {selectedAdvBal.toLocaleString()}
                      </span>
                    </div>
                    {canApplyAdvance && selectedAdv ? (
                      <div className="space-y-2">
                        {matchingAdvances.length > 1 && (
                          <select
                            value={selectedAdv.id}
                            onChange={(e) => {
                              setAdvSettleId(e.target.value);
                              setAdvSettleAmount("");
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-bold text-black"
                          >
                            {matchingAdvances.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.guestName} ({a.id}) — Bal RWF {(a.balanceRemaining ?? 0).toLocaleString()}
                              </option>
                            ))}
                          </select>
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            max={maxAdvApply}
                            value={advSettleAmount || String(maxAdvApply)}
                            onChange={(e) => setAdvSettleAmount(e.target.value)}
                            className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-black text-black"
                          />
                          <button
                            type="button"
                            disabled={advSettling || maxAdvApply <= 0}
                            onClick={async () => {
                              setAdvSettleError("");
                              const applyAmt = Math.min(
                                maxAdvApply,
                                Math.max(0, parseFloat(advSettleAmount || String(maxAdvApply)) || 0)
                              );
                              if (applyAmt <= 0) {
                                setAdvSettleError("Enter a valid amount to apply.");
                                return;
                              }
                              setAdvSettling(true);
                              try {
                                await recordAdvanceConsumption(selectedAdv.id, applyAmt, {
                                  date: getTodayIso(),
                                  mode: "bill_settlement",
                                  department: "Bill Settlement",
                                  reason: `Applied to room booking ${roomPaymentModal.id}`,
                                  targetType: "booking",
                                  targetId: roomPaymentModal.id,
                                  targetLabel: `${roomPaymentModal.id} · ${roomPaymentModal.guestName}`,
                                });
                                const nextPaid = Math.min(totalStay, alreadyCollected + applyAmt);
                                const nextStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
                                  totalStay > 0 && nextPaid >= totalStay ? "Full Paid" : "Partially Paid";
                                updateBooking(roomPaymentModal.id, {
                                  paymentStatus: nextStatus,
                                  advancePaid: nextPaid,
                                  paymentMethod: "Advance Credit",
                                  advanceDate: getTodayIso(),
                                });
                                setRoomPaymentModal(null);
                              } catch (err) {
                                setAdvSettleError(err instanceof Error ? err.message : "Failed to apply advance.");
                              } finally {
                                setAdvSettling(false);
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-black hover:bg-gold hover:text-black text-white text-xs font-black transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            {advSettling ? "Applying..." : "Pay w/ Advance"}
                          </button>
                        </div>
                        {advSettleError && (
                          <p className="text-[11px] font-bold text-red-600">{advSettleError}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-800 font-medium">
                        Ask Accounts / Manager to apply this advance credit in Finance Hub.
                      </p>
                    )}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const finalAdv = previewAdv;
                    const finalStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
                      finalAdv <= 0
                        ? "Not Yet Paid"
                        : totalStay > 0 && finalAdv >= totalStay
                        ? "Full Paid"
                        : roomPaymentForm.paymentStatus;
                    updateBooking(roomPaymentModal.id, {
                      paymentStatus: finalStatus,
                      advancePaid: finalAdv,
                      paymentMethod: roomPaymentForm.paymentMethod,
                      advanceDate: finalAdv > 0 ? (roomPaymentForm.advanceDate || getTodayIso()) : "",
                    });
                    setRoomPaymentModal(null);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Payment Status
                    </label>
                    <select
                      value={roomPaymentForm.paymentStatus}
                      onChange={(e) => {
                        const next = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                        setRoomPaymentForm((prev) => ({
                          ...prev,
                          paymentStatus: next,
                          advancePaid:
                            next === "Full Paid"
                              ? String(totalStay)
                              : next === "Not Yet Paid"
                              ? "0"
                              : prev.advancePaid,
                        }));
                      }}
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-bold text-sm focus:outline-none focus:border-gold"
                    >
                      <option value="Full Paid">Full Paid (100%)</option>
                      <option value="Partially Paid">Partially Paid (Advance Deposit)</option>
                      <option value="Not Yet Paid">Not Yet Paid</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Advance / Amount Paid (RWF)
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      readOnly={roomPaymentForm.paymentStatus !== "Partially Paid"}
                      value={
                        roomPaymentForm.paymentStatus === "Full Paid"
                          ? totalStay
                          : roomPaymentForm.paymentStatus === "Not Yet Paid"
                          ? 0
                          : roomPaymentForm.advancePaid
                      }
                      onChange={(e) =>
                        setRoomPaymentForm({ ...roomPaymentForm, advancePaid: e.target.value })
                      }
                      className={`w-full px-4 py-3 rounded-xl border-2 border-gray-200 font-black text-sm focus:outline-none focus:border-gold ${
                        roomPaymentForm.paymentStatus !== "Partially Paid"
                          ? "bg-gray-100 text-gray-700 cursor-not-allowed"
                          : "bg-green-50 text-green-700"
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                        Payment Method
                      </label>
                      <select
                        value={roomPaymentForm.paymentMethod}
                        onChange={(e) =>
                          setRoomPaymentForm({ ...roomPaymentForm, paymentMethod: e.target.value })
                        }
                        className="w-full px-3 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Mobile Money">Mobile Money</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Card">Card</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                        Payment Date
                      </label>
                      <input
                        type="date"
                        value={roomPaymentForm.advanceDate}
                        onChange={(e) =>
                          setRoomPaymentForm({ ...roomPaymentForm, advanceDate: e.target.value })
                        }
                        className="w-full px-3 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black font-medium text-sm focus:outline-none focus:border-gold"
                      />
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setRoomPaymentModal(null)}
                      className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3 rounded-xl font-black bg-black hover:bg-gold hover:text-black text-white transition-all shadow-md cursor-pointer"
                    >
                      Save Payment
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          );
        })()}

        {/* Booking Contact & Full Details Modal */}
        {detailsBooking && (() => {
          const collected = getBookingCollectedAmount(detailsBooking);
          const totalStay = Math.max(0, Number(detailsBooking.amount) || 0);
          const remaining = Math.max(0, totalStay - collected);
          const phoneDigits = (detailsBooking.phone || "").replace(/[^0-9]/g, "");
          const matchedInHouse = findInHouseGuestForBooking(detailsBooking, inHouseGuests);
          const dueInfo = classifyRoomBookingDue(detailsBooking, inHouseGuests, todayIso);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="bg-white rounded-3xl p-6 md:p-8 w-full max-w-lg shadow-2xl relative max-h-[90vh] overflow-y-auto"
              >
                <button
                  type="button"
                  onClick={() => setDetailsBooking(null)}
                  className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label="Close Details"
                >
                  <X size={20} />
                </button>

                <div className="flex items-start gap-3 pr-8 mb-5">
                  <div className="p-3 bg-black text-gold rounded-2xl shrink-0">
                    <BedDouble size={22} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-2xl font-black text-black">{detailsBooking.guestName}</h2>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-lg font-black uppercase tracking-wider ${
                          detailsBooking.status === "Confirmed"
                            ? "bg-green-100 text-green-700"
                            : detailsBooking.status === "Completed"
                            ? "bg-blue-100 text-blue-700"
                            : detailsBooking.status === "Pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {detailsBooking.status}
                      </span>
                      {matchedInHouse && (
                        <span className="text-[10px] px-2 py-0.5 rounded-lg font-black uppercase tracking-wider bg-emerald-100 text-emerald-800">
                          In-House · Rm {matchedInHouse.roomAssigned}
                        </span>
                      )}
                      {dueInfo?.isStrictlyDue && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-lg font-black uppercase tracking-wider ${
                            dueInfo.category === "overdue"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {dueInfo.urgencyLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 font-bold mt-0.5">
                      {detailsBooking.id}
                      {detailsBooking.source &&
                        ` · ${detailsBooking.source === "public_booking" ? "Online Booking" : "Dashboard"}`}
                    </p>
                  </div>
                </div>

                {/* Quick Reach Actions */}
                {(detailsBooking.phone || detailsBooking.email) && (
                  <div className="flex flex-wrap gap-2 mb-5">
                    {detailsBooking.phone && (
                      <a
                        href={`tel:${detailsBooking.phone.replace(/\s+/g, "")}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black hover:bg-gray-800 text-white text-xs font-bold transition-colors"
                      >
                        <Phone size={13} /> Call {detailsBooking.phone}
                      </a>
                    )}
                    {phoneDigits.length >= 7 && (
                      <a
                        href={`https://wa.me/${phoneDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                      >
                        <MessageSquare size={13} /> WhatsApp
                      </a>
                    )}
                    {detailsBooking.email && (
                      <a
                        href={`mailto:${detailsBooking.email}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                      >
                        <Mail size={13} /> Send Email
                      </a>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-5">
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Email</p>
                    {detailsBooking.email ? (
                      <a href={`mailto:${detailsBooking.email}`} className="font-bold text-blue-600 hover:underline break-all mt-0.5 block">
                        {detailsBooking.email}
                      </a>
                    ) : (
                      <p className="text-gray-400 italic mt-0.5">Not provided</p>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Phone</p>
                    {detailsBooking.phone ? (
                      <a href={`tel:${detailsBooking.phone.replace(/\s+/g, "")}`} className="font-bold text-black hover:underline mt-0.5 block">
                        {detailsBooking.phone}
                      </a>
                    ) : (
                      <p className="text-gray-400 italic mt-0.5">Not provided</p>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Room &amp; Guests</p>
                    <p className="font-bold text-black mt-0.5">
                      {detailsBooking.numberOfRooms || 1} × {detailsBooking.roomType}
                      {detailsBooking.guestCount ? ` · ${detailsBooking.guestCount} guest(s)` : ""}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Dates</p>
                    <p className="font-bold text-black mt-0.5">
                      {detailsBooking.checkIn} → {detailsBooking.checkOut} ({detailsBooking.days || 1}d)
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Total &amp; Method</p>
                    <p className="font-black text-black mt-0.5">
                      RWF {totalStay.toLocaleString()}
                      {detailsBooking.paymentMethod ? ` · ${detailsBooking.paymentMethod}` : ""}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-gray-400 font-bold uppercase tracking-wider text-[10px]">Paid &amp; Balance</p>
                    <p className="font-black text-emerald-700 mt-0.5">
                      Paid: RWF {collected.toLocaleString()} ({detailsBooking.paymentStatus || "Not Yet Paid"})
                    </p>
                    {remaining > 0 && (
                      <p className="text-[10px] font-bold text-amber-700">
                        Balance: RWF {remaining.toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                {detailsBooking.paymentProofName && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-800 font-bold">
                    <Paperclip size={14} />
                    <span>Payment proof uploaded: {detailsBooking.paymentProofName}</span>
                  </div>
                )}

                {detailsBooking.specialRequests && (
                  <div className="mb-5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
                    <p className="text-amber-800 font-bold uppercase tracking-wider text-[10px] mb-1">
                      Special Requests / Notes
                    </p>
                    <p className="text-gray-800 font-medium">{detailsBooking.specialRequests}</p>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-2 border-t border-gray-100">
                  {matchedInHouse ? (
                    <button
                      type="button"
                      onClick={() => {
                        checkOutGuest(matchedInHouse.id);
                        setDetailsBooking(null);
                      }}
                      className="flex-1 py-3 px-4 rounded-xl font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer text-sm inline-flex items-center justify-center gap-1.5"
                    >
                      <LogOut size={15} /> Check Out &amp; Complete
                    </button>
                  ) : dueInfo?.isStrictlyDue ? (
                    <button
                      type="button"
                      onClick={() => {
                        updateBooking(detailsBooking.id, { status: "Completed" });
                        setDetailsBooking(null);
                      }}
                      className="flex-1 py-3 px-4 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer text-sm inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle size={15} /> Mark Completed
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailsBooking;
                      setDetailsBooking(null);
                      openRoomPaymentModal(target);
                    }}
                    className="flex-1 py-3 px-4 rounded-xl font-bold bg-gold hover:bg-gold-light text-black transition-colors cursor-pointer text-sm"
                  >
                    Update Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsBooking(null)}
                    className="flex-1 py-3 px-4 rounded-xl font-bold bg-black hover:bg-gray-900 text-white transition-colors cursor-pointer text-sm"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}

        {/* Delete Booking Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="bg-white rounded-3xl p-8 w-full max-w-sm shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 size={28} className="text-red-600" />
              </div>
              <h2 className="text-2xl font-black text-black mb-2">Delete Booking?</h2>
              <p className="text-sm text-gray-500 font-medium mb-6">
                Remove <span className="font-bold text-black">{deleteTarget.guest}</span> ({deleteTarget.id}) permanently?
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const target = deleteTarget;
                    setDeleteTarget(null);
                    if (target.type === "room") {
                      await deleteBooking(target.id);
                    } else if (target.type === "event") {
                      await deleteConferenceBooking(target.id);
                    } else {
                      await deleteSaunaBooking(target.id);
                    }
                  }}
                  className="flex-1 py-3 rounded-xl font-black bg-red-600 hover:bg-red-700 text-white transition-colors shadow-md cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Monthly Booking Report & Export Modal */}
        {reportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl p-6 md:p-8 w-full max-w-4xl shadow-2xl relative max-h-[90vh] flex flex-col"
            >
              <button
                type="button"
                onClick={() => setReportModal(false)}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-black rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Close Monthly Report"
              >
                <X size={20} />
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-gray-100 pr-8">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-black rounded-2xl text-gold shadow-sm">
                    <FileBarChart2 size={22} />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-black">Monthly Booking Report</h2>
                    <p className="text-xs text-gray-500 font-medium">
                      Total guests hosted &amp; money brought in for {monthlyReport.monthLabel}
                    </p>
                  </div>
                </div>

                {/* Month Picker & Include Pending */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-gray-100 border border-gray-200 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setReportMonth((m) => shiftMonthIso(m, -1))}
                      className="p-1.5 rounded-lg text-gray-600 hover:text-black hover:bg-white transition-colors cursor-pointer"
                      aria-label="Previous month"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <input
                      type="month"
                      value={reportMonth}
                      onChange={(e) => {
                        if (e.target.value) setReportMonth(e.target.value);
                      }}
                      className="bg-transparent px-2 py-1 text-xs sm:text-sm font-black text-black outline-none cursor-pointer"
                      aria-label="Select report month"
                    />
                    <button
                      type="button"
                      onClick={() => setReportMonth((m) => shiftMonthIso(m, 1))}
                      className="p-1.5 rounded-lg text-gray-600 hover:text-black hover:bg-white transition-colors cursor-pointer"
                      aria-label="Next month"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includePendingInReport}
                      onChange={(e) => setIncludePendingInReport(e.target.checked)}
                      className="rounded border-gray-300 accent-black cursor-pointer"
                    />
                    Include Pending
                  </label>
                </div>
              </div>

              <div className="overflow-y-auto py-5 space-y-6 flex-1">
                {/* Summary KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-1">
                      <Users size={13} /> Total Guests
                    </div>
                    <p className="text-2xl sm:text-3xl font-black text-black">
                      {monthlyReport.totalGuests.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-500 font-medium mt-1">
                      {monthlyReport.categories.map((c) => `${c.category}: ${c.guests}`).join(" · ")}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-1">
                      <DollarSign size={13} /> Money Brought
                    </div>
                    <p className="text-xl sm:text-2xl font-black text-emerald-700">
                      RWF {monthlyReport.totalMoneyBrought.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-500 font-medium mt-1">
                      Cash / Advance collected
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                      <DollarSign size={13} /> Total Value
                    </div>
                    <p className="text-xl sm:text-2xl font-black text-black">
                      RWF {monthlyReport.totalValue.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-gray-500 font-medium mt-1">
                      Balance: RWF {monthlyReport.outstandingBalance.toLocaleString()}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                      <CalendarIcon size={13} /> Total Bookings
                    </div>
                    <p className="text-2xl sm:text-3xl font-black text-black">
                      {monthlyReport.totalBookings}
                    </p>
                    <p className="text-[11px] text-gray-500 font-medium mt-1">
                      {monthlyReport.categories
                        .map((c) => `${c.category}: ${c.bookingsCount}`)
                        .join(" · ")}
                    </p>
                  </div>
                </div>

                {/* Category Breakdown Table */}
                <div className="rounded-2xl border border-gray-200 overflow-hidden">
                  <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                      Monthly Breakdown by Service
                    </h3>
                    <span className="text-xs font-bold text-gray-500">{monthlyReport.monthLabel}</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-white text-gray-400 border-b border-gray-100">
                        <tr>
                          <th className="px-4 py-2.5 font-bold uppercase tracking-wider text-[11px]">Category</th>
                          <th className="px-4 py-2.5 font-bold uppercase tracking-wider text-[11px] text-right">Bookings</th>
                          <th className="px-4 py-2.5 font-bold uppercase tracking-wider text-[11px] text-right">Total Guests</th>
                          <th className="px-4 py-2.5 font-bold uppercase tracking-wider text-[11px] text-right">Total Value</th>
                          <th className="px-4 py-2.5 font-bold uppercase tracking-wider text-[11px] text-right">Money Brought</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {monthlyReport.categories.map((cat) => (
                          <tr key={cat.category} className="hover:bg-gray-50/60">
                            <td className="px-4 py-3 font-bold text-black">{cat.label}</td>
                            <td className="px-4 py-3 text-right font-semibold text-gray-700">{cat.bookingsCount}</td>
                            <td className="px-4 py-3 text-right font-black text-blue-700">{cat.guests}</td>
                            <td className="px-4 py-3 text-right font-semibold text-gray-800">
                              RWF {cat.totalValue.toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-right font-black text-emerald-700">
                              RWF {cat.moneyBrought.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-gray-50 font-black text-black">
                          <td className="px-4 py-3">Total ({monthlyReport.monthLabel})</td>
                          <td className="px-4 py-3 text-right">{monthlyReport.totalBookings}</td>
                          <td className="px-4 py-3 text-right text-blue-700">{monthlyReport.totalGuests}</td>
                          <td className="px-4 py-3 text-right">RWF {monthlyReport.totalValue.toLocaleString()}</td>
                          <td className="px-4 py-3 text-right text-emerald-700">
                            RWF {monthlyReport.totalMoneyBrought.toLocaleString()}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Detailed Bookings Preview */}
                <div className="rounded-2xl border border-gray-200 overflow-hidden">
                  <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                      Included Bookings ({monthlyReport.rows.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto max-h-60">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white text-gray-400 border-b border-gray-100 sticky top-0">
                        <tr>
                          <th className="px-4 py-2 font-bold uppercase tracking-wider text-[10px]">Type</th>
                          <th className="px-4 py-2 font-bold uppercase tracking-wider text-[10px]">Guest</th>
                          <th className="px-4 py-2 font-bold uppercase tracking-wider text-[10px]">Date</th>
                          <th className="px-4 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Guests</th>
                          <th className="px-4 py-2 font-bold uppercase tracking-wider text-[10px]">Status</th>
                          <th className="px-4 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Value</th>
                          <th className="px-4 py-2 font-bold uppercase tracking-wider text-[10px] text-right">Brought</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {monthlyReport.rows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-gray-400 font-medium">
                              No bookings found for {monthlyReport.monthLabel}.
                            </td>
                          </tr>
                        ) : (
                          monthlyReport.rows.map((row, idx) => (
                            <tr key={`${row.category}-${row.id}-${idx}`} className="hover:bg-gray-50/70">
                              <td className="px-4 py-2.5 font-bold text-gray-700">{row.category}</td>
                              <td className="px-4 py-2.5">
                                <span className="font-bold text-black block">{row.guestName}</span>
                                <span className="text-[10px] text-gray-400">{row.id} · {row.details}</span>
                              </td>
                              <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">
                                {row.date}
                                {row.endDate ? ` → ${row.endDate}` : ""}
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold text-black">{row.guests}</td>
                              <td className="px-4 py-2.5">
                                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-bold text-[10px]">
                                  {row.status}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right font-semibold text-gray-700 whitespace-nowrap">
                                RWF {row.totalValue.toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 text-right font-black text-emerald-700 whitespace-nowrap">
                                RWF {row.moneyBrought.toLocaleString()}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Export Footer */}
              <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setReportModal(false)}
                  className="px-5 py-3 rounded-xl font-bold border-2 border-gray-200 text-gray-600 hover:border-gray-400 transition-colors cursor-pointer text-sm"
                >
                  Close
                </button>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold bg-gray-100 hover:bg-gray-200 text-black transition-colors cursor-pointer text-sm"
                  >
                    <Printer size={17} /> Print / Save PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMonthlyCsv}
                    className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-black bg-black hover:bg-gold hover:text-black text-white transition-all shadow-md cursor-pointer text-sm"
                  >
                    <Download size={17} /> Export CSV ({monthlyReport.month})
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </div>

      {/* Official Printed Monthly Booking Report (Hidden on Screen) */}
      <PrintableReportShell
        title="Monthly Booking & Guest Revenue Report"
        subtitle={
          includePendingInReport
            ? "Confirmed, Completed & Pending Reservations"
            : "Confirmed & Completed Reservations"
        }
        periodLabel={monthlyReport.monthLabel}
        periodRange={monthlyReport.month}
        preparedBy={currentUser?.displayName || currentUser?.email}
        preparedRole={currentUser?.role}
        summaryItems={[
          {
            label: "Total Guests Hosted",
            value: String(monthlyReport.totalGuests),
            tone: "neutral",
            note: monthlyReport.categories.map((c) => `${c.category}: ${c.guests}`).join(" · "),
          },
          {
            label: "Money Brought (Collected)",
            value: `RWF ${monthlyReport.totalMoneyBrought.toLocaleString()}`,
            tone: "positive",
            note: "Cash & advances received",
          },
          {
            label: "Total Booking Value",
            value: `RWF ${monthlyReport.totalValue.toLocaleString()}`,
            tone: "neutral",
            note: `Outstanding: RWF ${monthlyReport.outstandingBalance.toLocaleString()}`,
          },
          {
            label: "Total Bookings",
            value: String(monthlyReport.totalBookings),
            tone: "accent",
            note: monthlyReport.categories.map((c) => `${c.category}: ${c.bookingsCount}`).join(" · "),
          },
        ]}
      >
        <PrintableSection
          title="Category Summary"
          count={monthlyReport.categories.length}
          rightMeta={`Total Guests: ${monthlyReport.totalGuests} · Money Brought: RWF ${monthlyReport.totalMoneyBrought.toLocaleString()}`}
        >
          <table className="w-full border-collapse border border-gray-300 text-[10px]">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Category</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Bookings</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Total Guests</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Total Value (RWF)</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Money Brought (RWF)</th>
              </tr>
            </thead>
            <tbody>
              {monthlyReport.categories.map((cat) => (
                <tr key={cat.category}>
                  <td className="border border-gray-300 px-2 py-1 font-semibold">{cat.label}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cat.bookingsCount}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">{cat.guests}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{cat.totalValue.toLocaleString()}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">{cat.moneyBrought.toLocaleString()}</td>
                </tr>
              ))}
              <tr className="bg-gray-100 font-bold">
                <td className="border border-gray-300 px-2 py-1.5">Total ({monthlyReport.monthLabel})</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">{monthlyReport.totalBookings}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">{monthlyReport.totalGuests}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">{monthlyReport.totalValue.toLocaleString()}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right tabular-nums">{monthlyReport.totalMoneyBrought.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </PrintableSection>

        <PrintableSection
          title="Detailed Monthly Bookings"
          count={monthlyReport.rows.length}
          rightMeta={monthlyReport.monthLabel}
        >
          <table className="w-full border-collapse border border-gray-300 text-[10px]">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Type</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Ref ID</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Guest / Contact</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Details</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Date</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Guests</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold">Payment</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Total Value</th>
                <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Money Brought</th>
              </tr>
            </thead>
            <tbody>
              {monthlyReport.rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                    No bookings recorded for {monthlyReport.monthLabel}.
                  </td>
                </tr>
              ) : (
                monthlyReport.rows.map((row, idx) => (
                  <tr key={`${row.category}-${row.id}-${idx}`} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                    <td className="border border-gray-300 px-2 py-1 font-semibold">{row.category}</td>
                    <td className="border border-gray-300 px-2 py-1 font-mono">{row.id}</td>
                    <td className="border border-gray-300 px-2 py-1 font-semibold">{row.guestName}</td>
                    <td className="border border-gray-300 px-2 py-1">{row.details}</td>
                    <td className="border border-gray-300 px-2 py-1 tabular-nums">
                      {row.date}{row.endDate ? ` → ${row.endDate}` : ""}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{row.guests}</td>
                    <td className="border border-gray-300 px-2 py-1">{row.paymentStatus}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">{row.totalValue.toLocaleString()}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">{row.moneyBrought.toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </PrintableSection>
      </PrintableReportShell>
    </>
  );
}
