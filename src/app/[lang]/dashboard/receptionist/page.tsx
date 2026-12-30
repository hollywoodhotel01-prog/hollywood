"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BedDouble, CheckCircle, Users, Calendar, CalendarDays, LogOut, ClipboardList, X, BarChart3, TrendingUp, DollarSign, Flame, Sparkles, Plus, Edit2, Check, Printer, ArrowRight, Wallet, CreditCard } from "lucide-react";
import EmailPaginationBar, { paginateSlice } from "@/components/EmailPaginationBar";
import PendingBookingsHub from "@/components/PendingBookingsHub";
import CashierTodayPanel from "@/components/CashierTodayPanel";
import { useHotel, SaunaBooking, DEFAULT_SAUNA_PRICE, Booking, ConferenceBooking } from "@/context/HotelContext";
import { useFinance } from "@/context/FinanceContext";
import { useLanguage } from "@/context/LanguageContext";
import { computeFinancialSnapshot } from "@/lib/accountingEngine";
import { ROOM_CATEGORIES, getCategoryPriceStatus, roomMatchesCategory } from "@/lib/roomCategories";
import { findBookingForInHouseGuest, findExistingBookingForCheckIn } from "@/lib/dueBookings";
import { getSaunaEarnedAmount, isActiveSaunaSession } from "@/lib/financeCalculations";
import {
  ReportPeriod,
  extractIsoDate,
  getDateRangeForPeriod,
  getTodayIso,
  isDateInPeriod,
} from "@/lib/dateFilters";
import ReportDateFilterBar from "@/components/ReportDateFilterBar";
import PrintableReportShell, {
  PrintableSection,
} from "@/components/reports/PrintableReportShell";

interface MonthlyPerformanceReport {
  month: string;
  monthKey: string;
  rawDate: Date;
  totalGuests: number;
  checkedOutGuests: number;
  checkedOutRooms: Booking[];
  roomBookingsList: Booking[];
  eventsList: ConferenceBooking[];
  saunaList: SaunaBooking[];
  posList: Array<{ date: string; totalSales?: number; totalItemsSold?: number }>;
  totalAmount: number;
  roomAmount: number;
  eventsAmount: number;
  bookings: number;
  events: number;
  saunaCount: number;
  saunaAmount: number;
  posAmount: number;
}

export default function ReceptionistDashboardPage() {
  const { 
    roomsData, 
    inHouseGuests, 
    conferenceBookings, 
    updateConferenceBooking, 
    addInHouseGuest, 
    checkOutGuest, 
    currentUser, 
    addBooking, 
    updateBooking, 
    bookings,
    saunaBookings,
    addSaunaBooking,
    updateSaunaBooking,
    deleteSaunaBooking,
    updateRoomStatus,
    dailySalesHistory,
    customerAdvances,
    expenses,
    otherRevenues,
    dayClosures,
  } = useHotel();
  const { invoices, receipts } = useFinance();
  const { lang, dict } = useLanguage();
  const d = dict.dashboard as any;

  const [activeTab, setActiveTab] = useState<"frontdesk" | "sauna" | "cashier" | "reports">("frontdesk");
  const [cashierViewDate, setCashierViewDate] = useState<string>(() => getTodayIso());
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>("today");
  const [reportDate, setReportDate] = useState<string>(() => getTodayIso());
  const [selectedMonthReport, setSelectedMonthReport] = useState<MonthlyPerformanceReport | null>(null);
  const [monthModalTab, setMonthModalTab] = useState<"checkedOut" | "rooms" | "events" | "saunaPos">("checkedOut");
  const [showPeriodCheckedOutModal, setShowPeriodCheckedOutModal] = useState(false);
  const [form, setForm] = useState({ fullName: "", idNumber: "", phone: "", nationality: "", roomAssigned: "", guestCount: "1", checkIn: "", checkOut: "", discount: "0", customRate: "", amountPaid: "", paymentMethod: "Cash" });
  const [linkedBookingId, setLinkedBookingId] = useState<string>("");
  const [formStatus, setFormStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [saunaDeskPage, setSaunaDeskPage] = useState(1);
  const [insightsDate, setInsightsDate] = useState(() => getTodayIso());

  // Pending Room Booking Fix Price / Room Assignment Modal State
  const [fixingRoomBooking, setFixingRoomBooking] = useState<Booking | null>(null);
  const [roomFixForm, setRoomFixForm] = useState({
    price: "",
    amount: "",
    roomAssigned: "",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    advancePaid: "0",
    paymentMethod: "Cash",
  });

  // Conference / Event Pricing & Walk-In State
  const [fixingEvent, setFixingEvent] = useState<ConferenceBooking | null>(null);
  const [eventFixForm, setEventFixForm] = useState({
    amount: "0",
    paymentMethod: "Cash",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    status: "Confirmed" as "Pending" | "Confirmed" | "Completed" | "Declined",
  });

  // Sauna Controller State
  const [fixingSauna, setFixingSauna] = useState<SaunaBooking | null>(null);
  const [fixForm, setFixForm] = useState({
    price: "10000",
    amount: "10000",
    paymentMethod: "Cash",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    notes: "",
  });
  const [newSaunaModal, setNewSaunaModal] = useState(false);
  const [newSaunaForm, setNewSaunaForm] = useState({
    guestName: "",
    phone: "",
    roomNumber: "",
    date: new Date().toISOString().split("T")[0],
    timeSlot: "14:00 - 15:30",
    guests: 1,
    sessionType: "Traditional Dry Sauna",
    price: 10000,
    amount: 10000,
    paymentMethod: "Cash",
    paymentStatus: "Not Yet Paid" as "Full Paid" | "Partially Paid" | "Not Yet Paid",
    notes: "",
  });
  const [saunaFilter, setSaunaFilter] = useState<"all" | "Pending" | "Confirmed" | "Completed">("all");

  const selectedRoomForForm = roomsData.find(r => r.id === form.roomAssigned);
  const selectedRoomFixedPrice = selectedRoomForForm
    ? (selectedRoomForForm.price && selectedRoomForForm.price > 0
        ? selectedRoomForForm.price
        : getCategoryPriceStatus(selectedRoomForForm.type, roomsData).price)
    : null;
  const effectiveRoomPrice = selectedRoomFixedPrice ?? (parseFloat(form.customRate) || 0);
  const currentFormRoomPrice = effectiveRoomPrice;
  const currentFormDays = (() => {
    if (!form.checkIn || !form.checkOut) return 1;
    const d1 = new Date(form.checkIn);
    const d2 = new Date(form.checkOut);
    return Math.max(1, Math.round((d2.getTime() - d1.getTime()) / (1000 * 3600 * 24)) || 1);
  })();
  const currentFormDiscount = parseFloat(form.discount) || 0;
  const currentFormCalculatedRevenue = Math.max(0, (currentFormDays * currentFormRoomPrice) - currentFormDiscount);

  const todayIso = getTodayIso();

  const isCheckedOutRoomBooking = (b: Booking): boolean => {
    if (b.status === "Completed") return true;
    if (b.status !== "Confirmed") return false;
    const outIso = extractIsoDate(b.checkOut);
    if (!outIso || outIso >= todayIso) return false;
    const bName = (b.guestName || "").toLowerCase().trim();
    const bIn = extractIsoDate(b.checkIn);
    const stillInHouse = inHouseGuests.some(
      (g) =>
        (g.fullName || "").toLowerCase().trim() === bName &&
        extractIsoDate(g.checkIn) === bIn
    );
    return !stillInHouse;
  };

  const getRoomGuestCount = (b: Booking): number =>
    Math.max(1, b.numberOfRooms || 1);

  const getMonthlyReports = (): MonthlyPerformanceReport[] => {
    const map: Record<string, MonthlyPerformanceReport> = {};
    const ensureMonth = (dStr: string): MonthlyPerformanceReport | null => {
      try {
        if (!dStr) return null;
        const iso = extractIsoDate(dStr);
        let year: number;
        let monthNum: number;
        if (iso) {
          const parts = iso.split("-").map((n) => parseInt(n, 10));
          year = parts[0];
          monthNum = parts[1];
        } else {
          const parsed = new Date(dStr);
          if (isNaN(parsed.getTime())) return null;
          year = parsed.getFullYear();
          monthNum = parsed.getMonth() + 1;
        }
        const monthKey = `${year}-${String(monthNum).padStart(2, "0")}`;
        const rawDate = new Date(Date.UTC(year, monthNum - 1, 1));
        const m = rawDate.toLocaleDateString("en-US", {
          timeZone: "UTC",
          month: "long",
          year: "numeric",
        });
        if (!map[monthKey]) {
          map[monthKey] = {
            month: m,
            monthKey,
            rawDate,
            totalGuests: 0,
            checkedOutGuests: 0,
            checkedOutRooms: [],
            roomBookingsList: [],
            eventsList: [],
            saunaList: [],
            posList: [],
            totalAmount: 0,
            roomAmount: 0,
            eventsAmount: 0,
            bookings: 0,
            events: 0,
            saunaCount: 0,
            saunaAmount: 0,
            posAmount: 0,
          };
        }
        return map[monthKey];
      } catch {
        return null;
      }
    };

    bookings
      .filter((b) => b.status !== "Cancelled" && b.status !== "Pending")
      .forEach((b) => {
        const entry = ensureMonth(b.checkIn);
        if (!entry) return;
        const amt = b.amount || 0;
        entry.roomAmount += amt;
        entry.totalAmount += amt;
        entry.bookings += 1;
        entry.roomBookingsList.push(b);
        if (isCheckedOutRoomBooking(b)) {
          const guests = getRoomGuestCount(b);
          entry.checkedOutGuests += guests;
          entry.totalGuests += guests;
          entry.checkedOutRooms.push(b);
        }
      });

    conferenceBookings
      .filter((c) => c.status === "Confirmed" || c.status === "Completed")
      .forEach((c) => {
        const entry = ensureMonth(c.date);
        if (!entry) return;
        const amt = Number(c.amount) || 0;
        entry.events += 1;
        entry.eventsAmount += amt;
        entry.totalAmount += amt;
        entry.eventsList.push(c);
      });

    saunaBookings
      .filter((s) => isActiveSaunaSession(s.status))
      .forEach((s) => {
        const entry = ensureMonth(s.date);
        if (!entry) return;
        const amt = getSaunaEarnedAmount(s);
        entry.saunaCount += 1;
        entry.saunaAmount += amt;
        entry.totalAmount += amt;
        entry.saunaList.push(s);
      });

    (dailySalesHistory || []).forEach((pos) => {
      const entry = ensureMonth(pos.date);
      if (!entry) return;
      const sales = pos.totalSales || 0;
      entry.posAmount += sales;
      entry.totalAmount += sales;
      entry.posList.push(pos);
    });

    return Object.values(map).sort(
      (a, b) => b.rawDate.getTime() - a.rawDate.getTime()
    );
  };
  const generatedReports = getMonthlyReports();

  const handleCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    setFormStatus("submitting");
    setTimeout(() => {
      const selectedRoom = roomsData.find(r => r.id === form.roomAssigned);
      const existingBooking = findExistingBookingForCheckIn(
        {
          fullName: form.fullName,
          phone: form.phone,
          checkIn: form.checkIn,
          checkOut: form.checkOut,
          linkedBookingId,
        },
        bookings,
        inHouseGuests
      );
      let resolvedBookingId: string | undefined = existingBooking?.id;
      if (selectedRoom) {
        const roomPrice = currentFormRoomPrice;
        const days = currentFormDays;
        const discount = currentFormDiscount;
        const totalStay = currentFormCalculatedRevenue;
        const paidAmount = form.amountPaid !== "" ? (parseFloat(form.amountPaid) || 0) : totalStay;
        const paymentStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
          paidAmount >= totalStay && totalStay > 0
            ? "Full Paid"
            : paidAmount > 0
            ? "Partially Paid"
            : "Not Yet Paid";
        const todayStr = getTodayIso();

        if (existingBooking) {
          const existingPaid =
            existingBooking.paymentStatus === "Not Yet Paid"
              ? 0
              : Math.max(0, Number(existingBooking.advancePaid) || 0);
          const resolvedAdvanceDate =
            paidAmount <= 0
              ? ""
              : existingPaid > 0 && paidAmount <= existingPaid && existingBooking.advanceDate
              ? existingBooking.advanceDate
              : todayStr;
          updateBooking(existingBooking.id, {
            status: "Confirmed",
            amount: totalStay,
            price: roomPrice,
            days,
            discount,
            paymentMethod: form.paymentMethod,
            paymentStatus,
            advancePaid: paidAmount,
            advanceDate: resolvedAdvanceDate,
            phone: form.phone || existingBooking.phone,
            roomType: selectedRoom.type,
            checkIn: form.checkIn,
            checkOut: form.checkOut
          });
        } else {
          const created = addBooking({
            guestName: form.fullName,
            phone: form.phone,
            roomType: selectedRoom.type,
            checkIn: form.checkIn,
            checkOut: form.checkOut,
            price: roomPrice,
            days,
            discount,
            amount: totalStay,
            paymentMethod: form.paymentMethod,
            paymentStatus,
            advancePaid: paidAmount,
            advanceDate: paidAmount > 0 ? todayStr : "",
            status: "Confirmed",
          });
          resolvedBookingId = created.id;
        }
      }
      addInHouseGuest({
        ...form,
        guestCount: parseInt(form.guestCount) || 1,
        bookingId: resolvedBookingId,
      });
      setLinkedBookingId("");
      setForm({ fullName: "", idNumber: "", phone: "", nationality: "", roomAssigned: "", guestCount: "1", checkIn: "", checkOut: "", discount: "0", customRate: "", amountPaid: "", paymentMethod: "Cash" });
      setFormStatus("success");
      setTimeout(() => setFormStatus("idle"), 3000);
    }, 1000);
  };

  const inputClass = "w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-black focus:bg-white focus:ring-0 focus:border-gold outline-none transition-all font-medium text-sm";

  const isToday = insightsDate === new Date().toISOString().split("T")[0];
  const actualAvailable = roomsData.filter(r => r.status === "Available").length;
  const actualOccupied = roomsData.filter(r => r.status === "Occupied").length;
  const actualBooked = roomsData.filter(r => r.status === "Booked").length;

  // Compute real historical/future occupancy for non-today dates from bookings & in-house guests
  const occupiedOnDate = inHouseGuests.filter(
    (g) => g.checkIn <= insightsDate && g.checkOut >= insightsDate
  ).length;
  const bookedOnDate = bookings.filter(
    (b) => b.status === "Confirmed" && b.checkIn <= insightsDate && b.checkOut > insightsDate
  ).reduce((sum, b) => sum + (b.numberOfRooms || 1), 0);
  const totalRoomsCount = roomsData.length;

  const displayAvailable = isToday
    ? actualAvailable
    : Math.max(0, totalRoomsCount - occupiedOnDate - bookedOnDate);
  const displayOccupied = isToday ? actualOccupied : occupiedOnDate;
  const displayBooked = isToday ? actualBooked : bookedOnDate;

  // Sauna Controller Metrics
  const pendingSaunaCount = saunaBookings.filter(s => s.status === "Pending").length;
  const confirmedSaunaToday = saunaBookings.filter(s => isActiveSaunaSession(s.status) && s.date === insightsDate).length;
  const totalSaunaRevenue = saunaBookings.reduce((sum, s) => sum + getSaunaEarnedAmount(s), 0);

  const handleOpenRoomConfirm = (b: Booking) => {
    const catResolved = getCategoryPriceStatus(b.roomType, roomsData).price;
    const price = b.price && b.price > 0 ? b.price : (catResolved ?? 0);
    const needsPrice = !b.price || b.price <= 0 || !b.amount || b.amount <= 0;
    const days = b.days || 1;
    const rooms = b.numberOfRooms || 1;
    const suggestedPrice = price > 0 ? price : 0;
    const suggestedAmt =
      b.amount && b.amount > 0 && !needsPrice
        ? b.amount
        : suggestedPrice > 0
        ? Math.max(0, days * suggestedPrice * rooms - (b.discount || 0))
        : 0;
    const cat = ROOM_CATEGORIES.find((c) => roomMatchesCategory(b.roomType, c));
    const defaultRoomId =
      roomsData.find(
        (r) =>
          r.status === "Available" &&
          (r.type.toLowerCase().trim() === b.roomType.toLowerCase().trim() ||
            (cat ? roomMatchesCategory(r.type, cat) : false))
      )?.id || "";
    const initialPayStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
      b.paymentStatus || "Not Yet Paid";
    const initialAdv =
      b.advancePaid !== undefined
        ? b.advancePaid
        : initialPayStatus === "Full Paid"
        ? suggestedAmt
        : 0;
    setFixingRoomBooking(b);
    setRoomFixForm({
      price: String(suggestedPrice),
      amount: String(suggestedAmt),
      roomAssigned: defaultRoomId,
      paymentStatus: initialPayStatus,
      advancePaid: String(initialAdv),
      paymentMethod: b.paymentMethod || "Cash",
    });
  };

  const handleOpenEventFix = (cb: ConferenceBooking) => {
    setFixingEvent(cb);
    setEventFixForm({
      amount: String(cb.amount || 0),
      paymentMethod: cb.paymentMethod || "Cash",
      paymentStatus: cb.paymentStatus || "Not Yet Paid",
      status: cb.status === "Pending" ? "Confirmed" : cb.status,
    });
  };

  const handleOpenFixModal = (booking: SaunaBooking) => {
    setFixingSauna(booking);
    const suggestedPrice = booking.price && booking.price > 0 ? booking.price : DEFAULT_SAUNA_PRICE;
    const guests = booking.guests || 1;
    const suggestedAmount = booking.amount && booking.amount > 0 ? booking.amount : (suggestedPrice * guests);
    setFixForm({
      price: String(suggestedPrice),
      amount: String(suggestedAmount),
      paymentMethod: booking.paymentMethod || "Cash",
      paymentStatus: booking.paymentStatus || "Not Yet Paid",
      notes: booking.notes || "",
    });
  };

  const handleSaveFixedPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fixingSauna) return;
    const price = parseFloat(fixForm.price) || 0;
    const amount = parseFloat(fixForm.amount) || (price * (fixingSauna.guests || 1));
    await updateSaunaBooking(fixingSauna.id, {
      price,
      amount,
      paymentMethod: fixForm.paymentMethod,
      paymentStatus: fixForm.paymentStatus,
      notes: fixForm.notes,
      status: "Confirmed", // fixed and confirmed by sauna controller!
    });
    setFixingSauna(null);
  };

  const handleCreateNewSauna = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(newSaunaForm.price) || 0;
    const amount = Number(newSaunaForm.amount) || (price * (newSaunaForm.guests || 1));
    await addSaunaBooking({
      ...newSaunaForm,
      price,
      amount,
      status: "Confirmed", // Front desk registered bookings are confirmed immediately with fixed price
    });
    setNewSaunaModal(false);
    setNewSaunaForm({
      guestName: "",
      phone: "",
      roomNumber: "",
      date: new Date().toISOString().split("T")[0],
      timeSlot: "14:00 - 15:30",
      guests: 1,
      sessionType: "Traditional Dry Sauna",
      price: 10000,
      amount: 10000,
      paymentMethod: "Cash",
      paymentStatus: "Not Yet Paid",
      notes: "",
    });
  };

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10 print:hidden">
        <div>
          <h1 className="text-4xl font-heading font-black text-black mb-2">{d.frontDesk}</h1>
          <p className="text-gray-600 font-medium text-lg">{d.welcomeRec?.replace("{name}", currentUser?.role || "")}</p>
        </div>
        <div className="flex bg-gray-100 p-1.5 rounded-2xl flex-wrap gap-1">
          <button onClick={() => setActiveTab("frontdesk")} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === "frontdesk" ? "bg-white text-black shadow-sm" : "text-gray-500 hover:text-black"}`}>
            <ClipboardList size={18} /> {d.frontDesk}
          </button>
          <button onClick={() => setActiveTab("sauna")} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === "sauna" ? "bg-white text-black shadow-sm" : "text-gray-500 hover:text-black"}`}>
            <Flame size={18} className="text-amber-500" /> Sauna Controller
            {pendingSaunaCount > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse">
                {pendingSaunaCount}
              </span>
            )}
          </button>
          <button onClick={() => setActiveTab("cashier")} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === "cashier" ? "bg-white text-black shadow-sm" : "text-gray-500 hover:text-black"}`}>
            <CreditCard size={18} className="text-gold" /> {d.cashier || "Cashier"}
          </button>
          <button onClick={() => setActiveTab("reports")} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === "reports" ? "bg-white text-black shadow-sm" : "text-gray-500 hover:text-black"}`}>
            <BarChart3 size={18} /> {d.monthlyPerformance}
          </button>
        </div>
      </div>

      {activeTab === "frontdesk" && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="print:hidden">
          {/* Room Status Summary with Date Picker */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
            <h2 className="text-xl font-black text-black">{d.dailyInsights}</h2>
            <div className="flex items-center gap-3 bg-white px-4 py-2.5 rounded-xl border-2 border-gray-100 shadow-sm">
              <Calendar size={18} className="text-gold" />
              <input type="date" value={insightsDate} onChange={(e) => setInsightsDate(e.target.value)} className="border-none bg-transparent outline-none text-sm font-bold text-black" />
            </div>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-10">
            {[
              { label: d.totalRooms, value: roomsData.length, col: "text-black" },
              { label: d.available, value: displayAvailable, col: "text-green-500" },
              { label: d.occupied, value: displayOccupied, col: "text-blue-500" },
              { label: d.booked, value: displayBooked, col: "text-purple-500" },
            ].map((s, i) => (
              <div key={i} className="bg-white p-5 rounded-2xl border-2 border-gray-100 shadow-sm">
                <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-1">{s.label}</p>
                <p className={`text-3xl font-black ${s.col}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* 3-Panel Pending Bookings Hub (Rooms, Conference, Sauna from Bookings) */}
          <PendingBookingsHub
            onConfirmRoom={handleOpenRoomConfirm}
            onFixEvent={handleOpenEventFix}
            onFixSauna={handleOpenFixModal}
            onOpenSaunaDesk={() => setActiveTab("sauna")}
          />

          {/* Guest Check-In Form */}
          <div className="bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden relative mb-10">
            <div className="absolute top-0 left-0 w-full h-1 bg-gold"></div>
            <div className="p-6 border-b-2 border-gray-100 bg-gray-50/50 flex items-center gap-3">
              <ClipboardList size={20} className="text-gold" />
              <h2 className="text-xl font-black text-black">{d.newGuestCheckIn}</h2>
            </div>
            <div className="p-6">
              <AnimatePresence>
                {formStatus === "success" && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-4 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3 text-green-700 font-bold text-sm">
                    <CheckCircle size={18} />
                    {d.guestCheckedIn}
                  </motion.div>
                )}
              </AnimatePresence>
              <form onSubmit={handleCheckIn} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="md:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Link Existing Booking (Optional)
                    </label>
                    <select
                      value={linkedBookingId}
                      onChange={(e) => {
                        const bid = e.target.value;
                        setLinkedBookingId(bid);
                        if (!bid) return;
                        const b = bookings.find((bk) => bk.id === bid);
                        if (b) {
                          const cat = ROOM_CATEGORIES.find((c) => roomMatchesCategory(b.roomType, c));
                          const candidateRoom = roomsData.find(
                            (r) =>
                              (r.status === "Booked" || r.status === "Available") &&
                              (r.type.toLowerCase().trim() === b.roomType.toLowerCase().trim() ||
                                (cat ? roomMatchesCategory(r.type, cat) : false))
                          );
                          setForm((prev) => ({
                            ...prev,
                            fullName: b.guestName || prev.fullName,
                            phone: b.phone || prev.phone,
                            checkIn: b.checkIn || prev.checkIn,
                            checkOut: b.checkOut || prev.checkOut,
                            discount: String(b.discount || 0),
                            amountPaid: b.advancePaid && b.advancePaid > 0 ? String(b.advancePaid) : prev.amountPaid,
                            roomAssigned: candidateRoom?.id || prev.roomAssigned,
                          }));
                        }
                      }}
                      className={`${inputClass} appearance-none`}
                    >
                      <option value="">Walk-in / No Linked Booking</option>
                      {bookings
                        .filter((b) => b.status === "Pending" || b.status === "Confirmed")
                        .map((b, idx) => (
                          <option key={`${b.id || "booking"}-${idx}`} value={b.id}>
                            {b.id} — {b.guestName} ({b.roomType}, {b.status})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.fullName}</label>
                    <input required type="text" value={form.fullName} onChange={e => setForm({...form, fullName: e.target.value})} className={inputClass} placeholder={d.fullName} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.idPassport}</label>
                    <input required type="text" value={form.idNumber} onChange={e => setForm({...form, idNumber: e.target.value})} className={inputClass} placeholder={d.idPassport} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.phone}</label>
                    <input required type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className={inputClass} placeholder="+250..." />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.nationality}</label>
                    <input required type="text" value={form.nationality} onChange={e => setForm({...form, nationality: e.target.value})} className={inputClass} placeholder={d.nationality} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.roomNo}</label>
                    <select required value={form.roomAssigned} onChange={e => setForm({...form, roomAssigned: e.target.value, customRate: ""})} className={`${inputClass} appearance-none`}>
                      <option value="">{d.selectRoom}</option>
                      {roomsData.filter(r => r.status === "Available" || r.status === "Booked").map(r => {
                        const catPrice = getCategoryPriceStatus(r.type, roomsData).price;
                        const rPrice = r.price !== undefined && r.price > 0 ? r.price : catPrice;
                        return (
                          <option key={r.id} value={r.id}>
                            {r.id} — {r.type} ({r.status === "Booked" ? "Booked · " : ""}{rPrice && rPrice > 0 ? `RWF ${rPrice.toLocaleString()}/night` : "Price Not Fixed"})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.guestCount || "Guests"}</label>
                    <input required type="number" min="1" max="10" value={form.guestCount} onChange={e => setForm({...form, guestCount: e.target.value})} className={inputClass} />
                  </div>
                  {form.roomAssigned && selectedRoomFixedPrice === null && (
                    <div className="md:col-span-2 lg:col-span-3 p-3 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
                      <p className="text-xs font-bold text-amber-900">
                        This room does not have a fixed price in the dashboard yet. Enter nightly rate:
                      </p>
                      <input
                        required
                        type="number"
                        min="1"
                        value={form.customRate}
                        onChange={e => setForm({ ...form, customRate: e.target.value })}
                        className={inputClass}
                        placeholder="Nightly Rate (RWF)"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.checkInDate}</label>
                    <input required type="date" value={form.checkIn} onChange={e => setForm({...form, checkIn: e.target.value})} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.checkOutDate}</label>
                    <input required type="date" value={form.checkOut} min={form.checkIn} onChange={e => setForm({...form, checkOut: e.target.value})} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Discount (RWF)</label>
                    <input type="number" min="0" value={form.discount} onChange={e => setForm({...form, discount: e.target.value})} className={inputClass} placeholder="0" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.amountPaid || "Amount Paid (RWF)"}</label>
                    <input required type="number" min="0" value={form.amountPaid} onChange={e => setForm({...form, amountPaid: e.target.value})} className={inputClass} placeholder={String(currentFormCalculatedRevenue)} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">{d.paymentMethod || "Payment Method"}</label>
                    <select required value={form.paymentMethod} onChange={e => setForm({...form, paymentMethod: e.target.value})} className={`${inputClass} appearance-none`}>
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>

                  {form.roomAssigned && (
                    <div className="md:col-span-2 lg:col-span-3 p-3 bg-gray-100 rounded-xl text-xs space-y-1 font-bold text-gray-700">
                      <div className="flex justify-between">
                        <span>Room Rate:</span>
                        <span>RWF {currentFormRoomPrice.toLocaleString()} / night × {currentFormDays} day(s)</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span>RWF {(currentFormDays * currentFormRoomPrice).toLocaleString()}</span>
                      </div>
                      {currentFormDiscount > 0 && (
                        <div className="flex justify-between text-red-600">
                          <span>Discount:</span>
                          <span>-RWF {currentFormDiscount.toLocaleString()}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-black font-black text-sm pt-1 border-t border-gray-200">
                        <span>Total Revenue:</span>
                        <span className="text-green-600">RWF {currentFormCalculatedRevenue.toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>
                <button type="submit" disabled={formStatus === "submitting"} className="w-full bg-black hover:bg-gray-900 text-white py-3.5 rounded-xl font-bold transition-all shadow-md hover:shadow-[0_10px_20px_rgba(251,191,36,0.2)] disabled:opacity-70 flex items-center justify-center gap-2">
                  {formStatus === "submitting" ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span> : d.checkInGuest}
                </button>
              </form>
            </div>
          </div>

          {/* In-House Guests Table */}
          <div className="bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden">
            <div className="p-6 md:p-8 border-b-2 border-gray-100 bg-gray-50/50 flex items-center gap-3">
              <Users size={20} className="text-gold" />
              <h2 className="text-2xl font-black text-black">{d.abantuBariMubyumba}</h2>
              <span className="bg-gold/20 text-black px-3 py-1 rounded-lg text-sm font-black border border-gold/30">{inHouseGuests.length}</span>
            </div>
            {(() => {
              const activeCredits = (customerAdvances || []).filter(
                (a) =>
                  a.status === "Active" &&
                  (a.balanceRemaining ?? Math.max(0, a.totalAmount - a.consumedAmount - (a.refundedAmount || 0))) > 0
              );
              if (activeCredits.length === 0) return null;
              return (
                <div className="px-6 py-3 bg-amber-50/80 border-b border-amber-200 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-black text-amber-900">
                    <Wallet size={14} className="text-amber-600" /> Active Guest Advances at Accounts:
                  </span>
                  {activeCredits.slice(0, 6).map((adv) => {
                    const rem =
                      adv.balanceRemaining ??
                      Math.max(0, adv.totalAmount - adv.consumedAmount - (adv.refundedAmount || 0));
                    return (
                      <span
                        key={adv.id}
                        className="px-2.5 py-1 rounded-full bg-white border border-amber-300 font-bold text-amber-950"
                      >
                        {adv.guestName}: <strong className="text-amber-700">RWF {rem.toLocaleString()}</strong>
                      </span>
                    );
                  })}
                </div>
              );
            })()}
            <div className="overflow-x-auto pb-4">
              <table className="w-full text-left text-sm min-w-[800px]">
                <thead className="bg-white text-gray-400 border-b-2 border-gray-100">
                  <tr>
                    <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs whitespace-nowrap">{d.guest}</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs whitespace-nowrap">{d.room}</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs whitespace-nowrap">{d.nationality}</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs whitespace-nowrap">Payment</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs whitespace-nowrap">{d.dates}</th>
                    <th className="px-6 py-5 font-bold uppercase tracking-widest text-xs text-right whitespace-nowrap">{d.action}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {inHouseGuests.map((guest, i) => (
                    <motion.tr key={`${guest.id || "guest"}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }} className="hover:bg-gold/5 transition-colors">
                      <td className="px-6 py-5 whitespace-nowrap">
                        <p className="font-bold text-black">{guest.fullName}</p>
                        <p className="text-xs text-gray-400 font-medium">{guest.idNumber}</p>
                        {guest.bookingId && (
                          <span className="mt-1 mr-1 inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-black">
                            {guest.bookingId}
                          </span>
                        )}
                        {(() => {
                          const guestCredit = (customerAdvances || [])
                            .filter(
                              (a) =>
                                a.status === "Active" &&
                                a.guestName.toLowerCase().trim() === guest.fullName.toLowerCase().trim()
                            )
                            .reduce(
                              (sum, a) =>
                                sum +
                                (a.balanceRemaining ??
                                  Math.max(0, a.totalAmount - a.consumedAmount - (a.refundedAmount || 0))),
                              0
                            );
                          if (guestCredit <= 0) return null;
                          return (
                            <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                              <Wallet size={10} /> Advance Credit: RWF {guestCredit.toLocaleString()}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-6 py-5 font-black text-black whitespace-nowrap">{guest.roomAssigned}</td>
                      <td className="px-6 py-5 text-gray-600 font-medium whitespace-nowrap">{guest.nationality}</td>
                      <td className="px-6 py-5 whitespace-nowrap">
                        {(() => {
                          const gb =
                            (guest.bookingId
                              ? bookings.find((b) => b.id === guest.bookingId)
                              : undefined) || findBookingForInHouseGuest(guest, bookings);
                          if (!gb) return <span className="text-gray-400 text-xs">No Booking</span>;
                          return (
                            <div className="flex flex-col gap-1">
                              <select 
                                value={gb.paymentStatus || "Full Paid"} 
                                onChange={(e) => {
                                  const newStatus = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                                  let newAdvance = gb.advancePaid ?? gb.amount;
                                  if (newStatus === "Full Paid") {
                                    newAdvance = gb.amount;
                                  } else if (newStatus === "Partially Paid") {
                                    const amtStr = window.prompt(`Enter advance paid for ${newStatus} (RWF):`, String(newAdvance));
                                    if (amtStr === null) return;
                                    newAdvance = Math.max(0, parseFloat(amtStr) || 0);
                                  } else {
                                    newAdvance = 0;
                                  }
                                  updateBooking(gb.id, {
                                    paymentStatus: newStatus,
                                    advancePaid: newAdvance,
                                    advanceDate: newAdvance > 0 ? getTodayIso() : "",
                                  });
                                }}
                                className={`text-xs font-bold px-2 py-1 rounded-lg border cursor-pointer outline-none ${
                                  gb.paymentStatus === 'Full Paid' || !gb.paymentStatus ? 'bg-green-100 text-green-700 border-green-200' :
                                  gb.paymentStatus === 'Partially Paid' ? 'bg-orange-100 text-orange-700 border-orange-200' :
                                  'bg-red-100 text-red-700 border-red-200'
                                }`}
                              >
                                <option value="Full Paid">Full Paid</option>
                                <option value="Partially Paid">Partially Paid</option>
                                <option value="Not Yet Paid">Not Yet Paid</option>
                              </select>
                              <span className="text-xs font-black text-black">RWF {gb.amount.toLocaleString()}</span>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-6 py-5 text-gray-500 font-medium text-xs whitespace-nowrap">
                        {guest.checkIn} <span className="text-gray-300 mx-1">&rarr;</span> {guest.checkOut}
                      </td>
                      <td className="px-6 py-5 text-right whitespace-nowrap">
                        <button
                          onClick={() => checkOutGuest(guest.id)}
                          title="Check out guest & mark booking Completed"
                          className="flex items-center gap-2 ml-auto px-4 py-2 bg-black hover:bg-red-600 text-white rounded-xl font-bold text-xs transition-colors shadow-sm cursor-pointer"
                        >
                          <LogOut size={14} /> {d.checkOut}
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                  {inHouseGuests.length === 0 && (
                    <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-400 font-medium">{d.noGuests}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === "sauna" && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 print:hidden">
          {/* Sauna Controller KPI Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border-2 border-gray-100 shadow-sm">
              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-1">Total Reservations</p>
              <p className="text-3xl font-black text-black">{saunaBookings.length}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border-2 border-amber-200 shadow-sm ring-2 ring-amber-100">
              <p className="text-xs text-amber-700 font-bold uppercase tracking-widest mb-1">Pending Price Fix</p>
              <div className="flex items-center gap-2">
                <p className="text-3xl font-black text-amber-600">{pendingSaunaCount}</p>
                {pendingSaunaCount > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping"></span>
                )}
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border-2 border-gray-100 shadow-sm">
              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-1">Confirmed Today</p>
              <p className="text-3xl font-black text-green-600">{confirmedSaunaToday}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border-2 border-gray-100 shadow-sm">
              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-1">Sauna Revenue</p>
              <p className="text-2xl font-black text-black">RWF {totalSaunaRevenue.toLocaleString()}</p>
            </div>
          </div>

          {/* Sauna Controller Desk Toolbar & Filter */}
          {(() => {
            const saunaFilteredList = saunaBookings.filter((s) =>
              saunaFilter === "all" ? true : s.status === saunaFilter
            );
            const saunaPaged = paginateSlice(saunaFilteredList, saunaDeskPage, 5);
            return (
          <div className="bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden">
            <div className="p-6 md:p-8 border-b-2 border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-black text-gold rounded-xl shadow-md">
                  <Flame size={22} />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-black">Sauna Controller Station</h2>
                  <p className="text-xs text-gray-500 font-medium">Receptionist Pricing, Scheduling &amp; Session Management</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex bg-gray-200/70 p-1 rounded-xl text-xs font-bold">
                  {(["all", "Pending", "Confirmed", "Completed"] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => {
                        setSaunaFilter(st);
                        setSaunaDeskPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg capitalize transition-all cursor-pointer ${
                        saunaFilter === st ? "bg-white text-black shadow-sm font-black" : "text-gray-600 hover:text-black"
                      }`}
                    >
                      {st} {st !== "all" && `(${saunaBookings.filter(s => s.status === st).length})`}
                    </button>
                  ))}
                </div>
                <EmailPaginationBar
                  totalItems={saunaFilteredList.length}
                  pageSize={5}
                  currentPage={saunaPaged.safePage}
                  onPageChange={setSaunaDeskPage}
                />
                <button
                  onClick={() => setNewSaunaModal(true)}
                  className="flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-gray-900 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
                >
                  <Plus size={15} /> New Walk-in / Phone Session
                </button>
              </div>
            </div>

            {/* Sauna Bookings Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[900px]">
                <thead className="bg-white text-gray-400 border-b-2 border-gray-100">
                  <tr>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Ref ID</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Guest Name &amp; Contact</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Session &amp; Guests</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Date &amp; Time Slot</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Fixed Price / Person</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Total Amount</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Payment</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs">Status</th>
                    <th className="px-6 py-4 font-bold uppercase tracking-widest text-xs text-right">Controller Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {saunaPaged.items.map((s, idx) => (
                      <tr key={`${s.id || "sauna"}-${idx}`} className="hover:bg-amber-50/20 transition-colors">
                        <td className="px-6 py-4 font-black text-black">{s.id}</td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-black">{s.guestName}</p>
                          <p className="text-xs text-gray-400 font-medium">{s.phone}</p>
                          {s.roomNumber && (
                            <span className="inline-block mt-1 text-[11px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
                              {s.roomNumber}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-bold text-gray-800 block text-xs">{s.sessionType}</span>
                          <span className="text-xs text-gray-500 font-medium">{s.guests} Person(s)</span>
                        </td>
                        <td className="px-6 py-4 text-xs font-medium text-gray-700">
                          <span className="font-bold block text-black">{s.date}</span>
                          <span>{s.timeSlot}</span>
                        </td>
                        <td className="px-6 py-4 font-bold text-gray-800">
                          {s.price > 0 ? `RWF ${s.price.toLocaleString()}` : (
                            <span className="text-amber-600 italic text-xs">Awaiting Fix</span>
                          )}
                        </td>
                        <td className="px-6 py-4 font-black text-green-600 text-base">
                          {s.amount > 0 ? `RWF ${s.amount.toLocaleString()}` : "RWF 0"}
                        </td>
                        <td className="px-6 py-4">
                          <select
                            value={s.paymentStatus || "Not Yet Paid"}
                            onChange={(e) => updateSaunaBooking(s.id, { paymentStatus: e.target.value as any })}
                            className={`text-xs font-bold px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                              s.paymentStatus === "Full Paid"
                                ? "bg-green-50 text-green-700 border-green-200"
                                : s.paymentStatus === "Partially Paid"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }`}
                          >
                            <option value="Not Yet Paid">Not Yet Paid</option>
                            <option value="Partially Paid">Partially Paid</option>
                            <option value="Full Paid">Full Paid</option>
                          </select>
                          <span className="block text-[10px] text-gray-400 mt-0.5">{s.paymentMethod || "Cash"}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-wider ${
                            s.status === "Confirmed"
                              ? "bg-green-100 text-green-800 border border-green-200"
                              : s.status === "Pending"
                              ? "bg-amber-100 text-amber-800 border border-amber-200 animate-pulse"
                              : s.status === "Completed"
                              ? "bg-blue-100 text-blue-800 border border-blue-200"
                              : "bg-gray-100 text-gray-600"
                          }`}>
                            {s.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {s.status === "Pending" && (
                              <button
                                onClick={() => handleOpenFixModal(s)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs transition-transform hover:scale-105 cursor-pointer shadow-sm"
                              >
                                <Edit2 size={12} /> Fix Price &amp; Confirm
                              </button>
                            )}
                            {s.status === "Confirmed" && (
                              <>
                                <button
                                  onClick={() => handleOpenFixModal(s)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-black rounded-lg font-bold text-xs transition-colors cursor-pointer"
                                  title="Edit Pricing"
                                >
                                  <Edit2 size={12} /> Edit Price
                                </button>
                                <button
                                  onClick={() => updateSaunaBooking(s.id, { status: "Completed" })}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs uppercase transition-colors shadow-sm cursor-pointer"
                                >
                                  <Check size={12} /> Complete
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete reservation ${s.id}?`)) {
                                  deleteSaunaBooking(s.id);
                                }
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {saunaFilteredList.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-gray-400 font-medium">
                        No sauna bookings match this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
            );
          })()}
        </motion.div>
      )}

      {activeTab === "cashier" && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border-2 border-gray-100 rounded-2xl p-4 shadow-xs">
            <div>
              <h2 className="text-lg font-black text-black">
                {lang === "rw" ? "Raporo y'Umubitsi (Cashier)" : "Cashier Daily Records"}
              </h2>
              <p className="text-xs text-gray-500 font-medium">
                {lang === "rw"
                  ? "Reba amafaranga yinjiye uyu munsi kuri POS (Cash & CODE/POS), ideni (IDENI), na Sauna."
                  : "Live view of today's POS collections (Cash & CODE/POS), IDENI credit sent to Accountant, voids, and Sauna payments."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-xl border border-gray-200">
                <Calendar size={15} className="text-gold" />
                <input
                  type="date"
                  max={todayIso}
                  value={cashierViewDate}
                  onChange={(e) => e.target.value && setCashierViewDate(e.target.value)}
                  className="bg-transparent border-none outline-none text-xs font-black text-black cursor-pointer"
                />
              </div>
              {cashierViewDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => setCashierViewDate(todayIso)}
                  className="px-3 py-2 rounded-xl bg-black text-gold text-xs font-black cursor-pointer"
                >
                  {lang === "rw" ? "Uyu Munsi" : "Today"}
                </button>
              )}
            </div>
          </div>

          <CashierTodayPanel date={cashierViewDate} variant="full" />
        </motion.div>
      )}

      {activeTab === "reports" && (() => {
        const pRange = getDateRangeForPeriod(reportPeriod, reportDate, lang);
        const pBookings = bookings.filter(
          (b) =>
            b.status !== "Cancelled" &&
            b.status !== "Pending" &&
            (isDateInPeriod(b.checkIn, reportPeriod, reportDate) ||
              isDateInPeriod(b.advanceDate, reportPeriod, reportDate))
        );
        const pEvents = conferenceBookings.filter(
          (c) =>
            (c.status === "Confirmed" || c.status === "Completed") &&
            isDateInPeriod(c.date, reportPeriod, reportDate)
        );
        const pSauna = saunaBookings.filter(
          (s) => isActiveSaunaSession(s.status) && isDateInPeriod(s.date, reportPeriod, reportDate)
        );

        const pSnapshot = computeFinancialSnapshot(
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
          reportPeriod,
          reportDate,
          lang
        );

        const pCheckedOutRooms = pBookings.filter(isCheckedOutRoomBooking);
        const pCheckedOutGuests = pCheckedOutRooms.reduce(
          (sum, b) => sum + getRoomGuestCount(b),
          0
        );

        const roomAmt = pSnapshot.cash.roomCash;
        const eventsAmt = pSnapshot.cash.conferenceCash;
        const saunaAmt = pSnapshot.cash.saunaCash;
        const posAmt = pSnapshot.cash.diningPosCash;
        const totalAmt = pSnapshot.cash.collectedRevenues;
        const guestsTotal = pCheckedOutGuests;

        return (
          <>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-10 print:hidden">
            {/* Today-Default Period Snapshot & Past-Day Navigator */}
            <div className="bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden">
              <div className="p-6 md:p-8 border-b-2 border-gray-100 bg-gray-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <CalendarDays size={24} className="text-gold" />
                    <h2 className="text-2xl font-black text-black">
                      {lang === "rw" ? "Raporo y'Igihe & Imikorere" : "Reception Period Performance"}
                    </h2>
                  </div>
                  <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs">
                    <span className="font-bold text-amber-900">{pRange.label}</span>
                    <span className="text-amber-700/80 font-medium">({pRange.shortRange})</span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 print:hidden">
                  <ReportDateFilterBar
                    period={reportPeriod}
                    onPeriodChange={setReportPeriod}
                    selectedDate={reportDate}
                    onDateChange={setReportDate}
                    lang={lang}
                    align="right"
                  />
                  <button
                    onClick={() => window.print()}
                    className="bg-gold text-black px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-yellow-500 transition-colors cursor-pointer"
                  >
                    <Printer size={18} /> {d.printReport || "Print Report"}
                  </button>
                </div>
              </div>
              <div className="p-6 md:p-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                <button
                  type="button"
                  onClick={() => setShowPeriodCheckedOutModal(true)}
                  className="text-left bg-gray-50 hover:bg-amber-50/60 border border-gray-100 hover:border-gold rounded-2xl p-4 transition-all cursor-pointer group"
                >
                  <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                    <span>{d.totalGuests}</span>
                    <ArrowRight size={13} className="text-gray-300 group-hover:text-gold transition-colors" />
                  </p>
                  <p className="text-2xl font-black text-black mt-1">{guestsTotal}</p>
                  <p className="text-[11px] font-bold text-amber-700 mt-0.5">
                    {pCheckedOutRooms.length} room{pCheckedOutRooms.length === 1 ? "" : "s"} checked out
                  </p>
                </button>
                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{d.roomBookings}</p>
                  <p className="text-2xl font-black text-black mt-1">{pBookings.length}</p>
                </div>
                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{d.eventsHosted}</p>
                  <p className="text-2xl font-black text-black mt-1">{pEvents.length}</p>
                </div>
                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Sauna Sessions</p>
                  <p className="text-xl font-black text-black mt-1">
                    {pSauna.length} <span className="text-xs font-bold text-amber-700 block">RWF {saunaAmt.toLocaleString()}</span>
                  </p>
                </div>
                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">POS Sales</p>
                  <p className="text-xl font-black text-black mt-1">RWF {posAmt.toLocaleString()}</p>
                </div>
                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4">
                  <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">{d.revenue}</p>
                  <p className="text-xl font-black text-emerald-700 mt-1">RWF {totalAmt.toLocaleString()}</p>
                </div>
              </div>
            </div>

          <div className="bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.05)] overflow-hidden">
            <div className="p-6 md:p-8 border-b-2 border-gray-100 bg-gray-50/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <BarChart3 size={24} className="text-gold" />
                <h2 className="text-2xl font-black text-black">{d.monthlyPerformance}</h2>
              </div>
            </div>
            <div className="p-6 md:p-8">
              {generatedReports.length === 0 ? (
                <div className="text-center py-10 text-gray-400 font-medium">No performance data available yet.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {generatedReports.map((report) => (
                    <button
                      type="button"
                      key={report.monthKey}
                      onClick={() => {
                        setMonthModalTab("checkedOut");
                        setSelectedMonthReport(report);
                      }}
                      className="text-left w-full bg-white border-2 border-gray-100 rounded-2xl p-6 shadow-sm hover:border-gold hover:shadow-lg hover:-translate-y-0.5 transition-all group cursor-pointer"
                    >
                      <h3 className="text-lg font-black text-black mb-4 flex items-center justify-between">
                        <span>{report.month}</span>
                        <TrendingUp size={18} className="text-green-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                      </h3>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-gray-500">
                            <Users size={16} /> <span className="font-bold text-sm">Checked-Out Guests</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-black">{report.checkedOutGuests}</span>
                            <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                              {report.checkedOutRooms.length} rooms
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-gray-500">
                            <BedDouble size={16} /> <span className="font-bold text-sm">{d.roomBookings}</span>
                          </div>
                          <span className="font-black text-black">{report.bookings}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-gray-500">
                            <Calendar size={16} /> <span className="font-bold text-sm">{d.eventsHosted}</span>
                          </div>
                          <span className="font-black text-black">{report.events}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-gray-500">
                            <Flame size={16} /> <span className="font-bold text-sm">Sauna Sessions</span>
                          </div>
                          <span className="font-black text-black">
                            {report.saunaCount} (RWF {(report.saunaAmount || 0).toLocaleString()})
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-gray-500">
                            <Sparkles size={16} /> <span className="font-bold text-sm">POS Sales</span>
                          </div>
                          <span className="font-black text-black">
                            RWF {(report.posAmount || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="pt-4 border-t-2 border-gray-50 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-gray-500">
                            <DollarSign size={16} className="text-gold" /> <span className="font-bold text-sm">{d.revenue}</span>
                          </div>
                          <span className="font-black text-green-600">RWF {report.totalAmount.toLocaleString()}</span>
                        </div>
                        <div className="pt-2 flex items-center justify-end gap-1 text-[11px] font-bold text-gray-400 group-hover:text-black transition-colors">
                          <span>Click to inspect breakdown</span>
                          <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          </motion.div>

          {/* ── Official Printed Reception Performance Report (Hidden on Screen) ── */}
          <PrintableReportShell
            title="Reception Operations & Performance Report"
            subtitle="Period Activity Details & Monthly Performance Summary"
            periodLabel={pRange.label}
            periodRange={pRange.shortRange}
            preparedBy={currentUser?.displayName || currentUser?.email}
            preparedRole={currentUser?.role}
            signatories={["Receptionist / Front Desk", "Hotel Manager Verification"]}
            summaryItems={[
              {
                label: d.totalGuests || "Total Guests",
                value: String(guestsTotal),
                tone: "neutral",
                note: `${pCheckedOutRooms.length} room(s) checked out`,
              },
              {
                label: "Rooms & Events",
                value: `RWF ${(roomAmt + eventsAmt).toLocaleString()}`,
                tone: "neutral",
                note: `Rooms: ${roomAmt.toLocaleString()} · Events: ${eventsAmt.toLocaleString()}`,
              },
              {
                label: "Sauna & POS",
                value: `RWF ${(saunaAmt + posAmt).toLocaleString()}`,
                tone: "neutral",
                note: `Sauna: ${saunaAmt.toLocaleString()} · POS: ${posAmt.toLocaleString()}`,
              },
              {
                label: d.revenue || "Total Period Revenue",
                value: `RWF ${totalAmt.toLocaleString()}`,
                tone: "positive",
                note: pRange.label,
              },
            ]}
          >
            {/* 1. Confirmed Room Bookings in Period */}
            <PrintableSection
              title="Room Bookings in Period"
              count={pBookings.length}
              rightMeta={`Total: RWF ${roomAmt.toLocaleString()}`}
            >
              <table className="w-full border-collapse border border-gray-300 text-[10px]">
                <thead>
                  <tr className="bg-gray-100 text-left">
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Guest</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Room Type</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Check-in → Check-out</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Nights</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Payment</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Amount (RWF)</th>
                  </tr>
                </thead>
                <tbody>
                  {pBookings.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                        No confirmed room bookings in this period.
                      </td>
                    </tr>
                  ) : (
                    pBookings.map((b, idx) => (
                      <tr key={b.id || idx} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                        <td className="border border-gray-300 px-2 py-1 font-semibold">{b.guestName}</td>
                        <td className="border border-gray-300 px-2 py-1">{b.roomType}</td>
                        <td className="border border-gray-300 px-2 py-1 tabular-nums">{b.checkIn} → {b.checkOut}</td>
                        <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{b.days || 1}</td>
                        <td className="border border-gray-300 px-2 py-1">{b.paymentStatus || "Confirmed"}</td>
                        <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                          {(b.amount || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </PrintableSection>

            {/* 2. Conferences & Events in Period */}
            <PrintableSection
              title="Conferences & Events in Period"
              count={pEvents.length}
              rightMeta={`Total: RWF ${eventsAmt.toLocaleString()}`}
            >
              <table className="w-full border-collapse border border-gray-300 text-[10px]">
                <thead>
                  <tr className="bg-gray-100 text-left">
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Date</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Event Type</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Contact</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Guests</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Amount (RWF)</th>
                  </tr>
                </thead>
                <tbody>
                  {pEvents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                        No confirmed events in this period.
                      </td>
                    </tr>
                  ) : (
                    pEvents.map((ev, idx) => (
                      <tr key={ev.id || idx} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                        <td className="border border-gray-300 px-2 py-1 tabular-nums">{ev.date}</td>
                        <td className="border border-gray-300 px-2 py-1 font-semibold">{ev.eventType}</td>
                        <td className="border border-gray-300 px-2 py-1">{ev.contactName}</td>
                        <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{ev.guests || 0}</td>
                        <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                          {((ev as any).amount || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </PrintableSection>

            {/* 3. Sauna & Wellness Sessions in Period */}
            <PrintableSection
              title="Sauna & Wellness Sessions in Period"
              count={pSauna.length}
              rightMeta={`Total: RWF ${saunaAmt.toLocaleString()}`}
            >
              <table className="w-full border-collapse border border-gray-300 text-[10px]">
                <thead>
                  <tr className="bg-gray-100 text-left">
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Date / Slot</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Guest</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Session Type</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Guests</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Payment</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Amount (RWF)</th>
                  </tr>
                </thead>
                <tbody>
                  {pSauna.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                        No sauna sessions in this period.
                      </td>
                    </tr>
                  ) : (
                    pSauna.map((s, idx) => (
                      <tr key={s.id || idx} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                        <td className="border border-gray-300 px-2 py-1 tabular-nums">{s.date} · {s.timeSlot}</td>
                        <td className="border border-gray-300 px-2 py-1 font-semibold">{s.guestName}</td>
                        <td className="border border-gray-300 px-2 py-1">{s.sessionType}</td>
                        <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{s.guests || 1}</td>
                        <td className="border border-gray-300 px-2 py-1">{s.paymentStatus || "Not Yet Paid"}</td>
                        <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                          {getSaunaEarnedAmount(s).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </PrintableSection>

            {/* 4. Monthly Performance History */}
            <PrintableSection
              title={d.monthlyPerformance || "Monthly Performance Summary"}
              count={generatedReports.length}
            >
              <table className="w-full border-collapse border border-gray-300 text-[10px]">
                <thead>
                  <tr className="bg-gray-100 text-left">
                    <th className="border border-gray-300 px-2 py-1.5 font-bold">Month</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Guests</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Rooms</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-center">Events</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Sauna (RWF)</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">POS (RWF)</th>
                    <th className="border border-gray-300 px-2 py-1.5 font-bold text-right">Total Revenue (RWF)</th>
                  </tr>
                </thead>
                <tbody>
                  {generatedReports.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="border border-gray-300 px-2 py-3 text-center text-gray-500">
                        No monthly performance data available yet.
                      </td>
                    </tr>
                  ) : (
                    generatedReports.map((rep, idx) => (
                      <tr key={idx} className={idx % 2 === 1 ? "bg-gray-50/50" : ""}>
                        <td className="border border-gray-300 px-2 py-1 font-semibold">{rep.month}</td>
                        <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{rep.totalGuests}</td>
                        <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{rep.bookings}</td>
                        <td className="border border-gray-300 px-2 py-1 text-center tabular-nums">{rep.events}</td>
                        <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">
                          {(rep.saunaAmount || 0).toLocaleString()} ({rep.saunaCount})
                        </td>
                        <td className="border border-gray-300 px-2 py-1 text-right tabular-nums">
                          {(rep.posAmount || 0).toLocaleString()}
                        </td>
                        <td className="border border-gray-300 px-2 py-1 text-right font-bold tabular-nums">
                          {(rep.totalAmount || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </PrintableSection>
          </PrintableReportShell>
          </>
        );
      })()}

      {/* Modals */}
      <AnimatePresence>
        {/* Sauna Controller: Fix Price & Confirm Modal */}
        {fixingSauna && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border-2 border-gray-100 relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-amber-400 via-gold to-yellow-500"></div>
              
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-sm">
                    <Flame size={20} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-black">Fix Sauna Price &amp; Confirm</h3>
                    <p className="text-xs text-amber-700 font-bold uppercase tracking-wider">Sauna Controller Desk</p>
                  </div>
                </div>
                <button
                  onClick={() => setFixingSauna(null)}
                  className="p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Guest Summary Card */}
              <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-4 mb-6 text-xs text-gray-700 space-y-1.5">
                <div className="flex justify-between items-center font-bold">
                  <span>Guest Name:</span>
                  <span className="text-black text-sm">{fixingSauna.guestName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Reference ID:</span>
                  <span className="font-mono font-bold text-black">{fixingSauna.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Phone / WhatsApp:</span>
                  <span className="font-bold text-black">{fixingSauna.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span>Session &amp; People:</span>
                  <span className="font-bold text-black">{fixingSauna.sessionType} • {fixingSauna.guests} guest(s)</span>
                </div>
                <div className="flex justify-between">
                  <span>Date &amp; Time Slot:</span>
                  <span className="font-bold text-black">{fixingSauna.date} ({fixingSauna.timeSlot})</span>
                </div>
              </div>

              <form onSubmit={handleSaveFixedPrice} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Price / Person (RWF) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={fixForm.price}
                      onChange={(e) => {
                        const newP = e.target.value;
                        const pNum = parseFloat(newP) || 0;
                        setFixForm({
                          ...fixForm,
                          price: newP,
                          amount: String(pNum * (fixingSauna.guests || 1))
                        });
                      }}
                      className={inputClass}
                      placeholder="10000"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Total Revenue (RWF) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={fixForm.amount}
                      onChange={(e) => setFixForm({ ...fixForm, amount: e.target.value })}
                      className={`${inputClass} font-black text-green-700 bg-green-50/50`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Payment Method
                    </label>
                    <select
                      value={fixForm.paymentMethod}
                      onChange={(e) => setFixForm({ ...fixForm, paymentMethod: e.target.value })}
                      className={inputClass}
                    >
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Payment Status
                    </label>
                    <select
                      value={fixForm.paymentStatus}
                      onChange={(e) => setFixForm({ ...fixForm, paymentStatus: e.target.value as any })}
                      className={inputClass}
                    >
                      <option value="Not Yet Paid">Not Yet Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Full Paid">Full Paid</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                    Controller Notes / Special Instructions
                  </label>
                  <input
                    type="text"
                    value={fixForm.notes}
                    onChange={(e) => setFixForm({ ...fixForm, notes: e.target.value })}
                    className={inputClass}
                    placeholder="e.g. VIP towels, herbal infusion confirmed..."
                  />
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setFixingSauna(null)}
                    className="w-1/3 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-black font-bold text-sm transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-2/3 py-3 rounded-xl bg-gold hover:bg-yellow-400 text-black font-black text-sm uppercase tracking-wider transition-all shadow-md cursor-pointer"
                  >
                    Confirm &amp; Fix Price
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* New Walk-In Sauna Modal */}
        {newSaunaModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border-2 border-gray-100 relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-amber-400 via-gold to-yellow-500"></div>

              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-black text-gold rounded-xl shadow-sm">
                    <Plus size={20} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-black">New Walk-In / Phone Sauna Booking</h3>
                    <p className="text-xs text-gray-500 font-medium">Register session with instant fixed pricing</p>
                  </div>
                </div>
                <button
                  onClick={() => setNewSaunaModal(false)}
                  className="p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateNewSauna} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Guest Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newSaunaForm.guestName}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, guestName: e.target.value })}
                      className={inputClass}
                      placeholder="e.g. Paul Kagabo"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={newSaunaForm.phone}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, phone: e.target.value })}
                      className={inputClass}
                      placeholder="+250 788 123 456"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Room (Optional)
                    </label>
                    <input
                      type="text"
                      value={newSaunaForm.roomNumber}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, roomNumber: e.target.value })}
                      className={inputClass}
                      placeholder="e.g. Room 104"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={newSaunaForm.date}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, date: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Guests Count *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      max="15"
                      value={newSaunaForm.guests}
                      onChange={(e) => {
                        const g = parseInt(e.target.value, 10) || 1;
                        setNewSaunaForm({
                          ...newSaunaForm,
                          guests: g,
                          amount: g * (newSaunaForm.price || 10000)
                        });
                      }}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Session Type
                    </label>
                    <select
                      value={newSaunaForm.sessionType}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, sessionType: e.target.value })}
                      className={inputClass}
                    >
                      <option value="Traditional Dry Sauna">Traditional Dry Sauna</option>
                      <option value="Steam Sauna & Detox">Steam Sauna & Detox</option>
                      <option value="Herbal Detox & Aromatherapy">Herbal Detox & Aromatherapy</option>
                      <option value="Private VIP Suite Session">Private VIP Suite Session</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Time Slot
                    </label>
                    <input
                      type="text"
                      required
                      value={newSaunaForm.timeSlot}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, timeSlot: e.target.value })}
                      className={inputClass}
                      placeholder="e.g. 14:00 - 15:30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Price / Person (RWF)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newSaunaForm.price}
                      onChange={(e) => {
                        const p = parseFloat(e.target.value) || 0;
                        setNewSaunaForm({
                          ...newSaunaForm,
                          price: p,
                          amount: p * (newSaunaForm.guests || 1)
                        });
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Total Amount (RWF)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newSaunaForm.amount}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, amount: parseFloat(e.target.value) || 0 })}
                      className={`${inputClass} font-black text-green-700 bg-green-50/50`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Payment Status
                    </label>
                    <select
                      value={newSaunaForm.paymentStatus}
                      onChange={(e) => setNewSaunaForm({ ...newSaunaForm, paymentStatus: e.target.value as any })}
                      className={inputClass}
                    >
                      <option value="Full Paid">Full Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Not Yet Paid">Not Yet Paid</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={newSaunaForm.notes}
                    onChange={(e) => setNewSaunaForm({ ...newSaunaForm, notes: e.target.value })}
                    className={inputClass}
                    placeholder="Special requests or instructions..."
                  />
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setNewSaunaModal(false)}
                    className="w-1/3 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-black font-bold text-sm transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-2/3 py-3 rounded-xl bg-black hover:bg-gray-900 text-white font-black text-sm uppercase tracking-wider transition-all shadow-md cursor-pointer"
                  >
                    Save &amp; Confirm Booking
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Fix Pending Room Booking Price Modal */}
        {fixingRoomBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border-2 border-gray-100"
            >
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
                <div>
                  <h3 className="font-heading font-black text-xl text-black">Confirm Booking &amp; Assign Room</h3>
                  <p className="text-xs text-gray-500 font-bold">
                    {fixingRoomBooking.id} • {fixingRoomBooking.guestName} ({fixingRoomBooking.numberOfRooms || 1}x {fixingRoomBooking.roomType}, {fixingRoomBooking.days || 1}d)
                  </p>
                </div>
                <button
                  onClick={() => setFixingRoomBooking(null)}
                  className="p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100"
                >
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const price = Math.max(0, parseFloat(roomFixForm.price) || 0);
                  const amount = Math.max(0, parseFloat(roomFixForm.amount) || 0);
                  const adv =
                    roomFixForm.paymentStatus === "Full Paid"
                      ? amount
                      : roomFixForm.paymentStatus === "Not Yet Paid"
                      ? 0
                      : Math.max(0, parseFloat(roomFixForm.advancePaid) || 0);
                  const finalPayStatus: "Full Paid" | "Partially Paid" | "Not Yet Paid" =
                    adv <= 0
                      ? "Not Yet Paid"
                      : amount > 0 && adv >= amount
                      ? "Full Paid"
                      : roomFixForm.paymentStatus;
                  const existingPaid =
                    fixingRoomBooking.paymentStatus === "Not Yet Paid"
                      ? 0
                      : Math.max(0, Number(fixingRoomBooking.advancePaid) || 0);
                  const resolvedFixAdvDate =
                    adv <= 0
                      ? ""
                      : existingPaid > 0 && adv <= existingPaid && fixingRoomBooking.advanceDate
                      ? fixingRoomBooking.advanceDate
                      : getTodayIso();
                  updateBooking(fixingRoomBooking.id, {
                    price,
                    amount,
                    status: "Confirmed",
                    paymentStatus: finalPayStatus,
                    advancePaid: adv,
                    paymentMethod: roomFixForm.paymentMethod,
                    advanceDate: resolvedFixAdvDate,
                  });
                  if (roomFixForm.roomAssigned) {
                    updateRoomStatus(roomFixForm.roomAssigned, "Booked");
                  }
                  setFixingRoomBooking(null);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Price / Night (RWF)
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={roomFixForm.price}
                    onChange={(e) => {
                      const p = parseFloat(e.target.value) || 0;
                      const days = fixingRoomBooking.days || 1;
                      const rooms = fixingRoomBooking.numberOfRooms || 1;
                      const disc = fixingRoomBooking.discount || 0;
                      const nextAmt = Math.max(0, days * p * rooms - disc);
                      setRoomFixForm({
                        ...roomFixForm,
                        price: e.target.value,
                        amount: String(nextAmt),
                        advancePaid:
                          roomFixForm.paymentStatus === "Full Paid"
                            ? String(nextAmt)
                            : roomFixForm.advancePaid,
                      });
                    }}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Total Stay Amount (RWF)
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={roomFixForm.amount}
                    onChange={(e) =>
                      setRoomFixForm({
                        ...roomFixForm,
                        amount: e.target.value,
                        advancePaid:
                          roomFixForm.paymentStatus === "Full Paid"
                            ? e.target.value
                            : roomFixForm.advancePaid,
                      })
                    }
                    className={`${inputClass} font-black text-green-700 bg-green-50`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Payment Status
                    </label>
                    <select
                      value={roomFixForm.paymentStatus}
                      onChange={(e) => {
                        const next = e.target.value as "Full Paid" | "Partially Paid" | "Not Yet Paid";
                        const amtNum = Math.max(0, parseFloat(roomFixForm.amount) || 0);
                        setRoomFixForm({
                          ...roomFixForm,
                          paymentStatus: next,
                          advancePaid:
                            next === "Full Paid"
                              ? String(amtNum)
                              : next === "Not Yet Paid"
                              ? "0"
                              : roomFixForm.advancePaid,
                        });
                      }}
                      className={inputClass}
                    >
                      <option value="Not Yet Paid">Not Yet Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Full Paid">Full Paid</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Payment Method
                    </label>
                    <select
                      value={roomFixForm.paymentMethod}
                      onChange={(e) => setRoomFixForm({ ...roomFixForm, paymentMethod: e.target.value })}
                      className={inputClass}
                    >
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                </div>
                {roomFixForm.paymentStatus === "Partially Paid" && (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Advance Paid (RWF)
                    </label>
                    <input
                      required
                      type="number"
                      min="1"
                      value={roomFixForm.advancePaid}
                      onChange={(e) => setRoomFixForm({ ...roomFixForm, advancePaid: e.target.value })}
                      className={inputClass}
                      placeholder="Enter advance amount received"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Assign Room (Sets room status to Booked)
                  </label>
                  <select
                    value={roomFixForm.roomAssigned}
                    onChange={(e) => setRoomFixForm({ ...roomFixForm, roomAssigned: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Confirm without assigning specific room yet</option>
                    {roomsData
                      .filter((r) => r.status === "Available")
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          Room {r.id} — {r.type}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setFixingRoomBooking(null)}
                    className="w-1/3 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-black font-bold text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-2/3 py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white font-black text-sm uppercase tracking-wider shadow-md"
                  >
                    Confirm &amp; Assign
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Fix Event Price Modal */}
        {fixingEvent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border-2 border-gray-100"
            >
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
                <div>
                  <h3 className="font-heading font-black text-xl text-black">Set Event Price</h3>
                  <p className="text-xs text-gray-500 font-bold">
                    {fixingEvent.id} • {fixingEvent.contactName} ({fixingEvent.guests} guests)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFixingEvent(null)}
                  className="p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100"
                >
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await updateConferenceBooking(fixingEvent.id, {
                    amount: Math.max(0, parseFloat(eventFixForm.amount) || 0),
                    paymentMethod: eventFixForm.paymentMethod,
                    paymentStatus: eventFixForm.paymentStatus,
                    status: eventFixForm.status,
                  });
                  setFixingEvent(null);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Total Amount (RWF)</label>
                  <input required type="number" min="0" value={eventFixForm.amount} onChange={(e) => setEventFixForm({ ...eventFixForm, amount: e.target.value })} className={`${inputClass} font-black text-green-700 bg-green-50`} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Payment Method</label>
                    <select value={eventFixForm.paymentMethod} onChange={(e) => setEventFixForm({ ...eventFixForm, paymentMethod: e.target.value })} className={inputClass}>
                      <option value="Cash">Cash</option>
                      <option value="Mobile Money">Mobile Money</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Payment Status</label>
                    <select value={eventFixForm.paymentStatus} onChange={(e) => setEventFixForm({ ...eventFixForm, paymentStatus: e.target.value as any })} className={inputClass}>
                      <option value="Not Yet Paid">Not Yet Paid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Full Paid">Full Paid</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">Status</label>
                  <select value={eventFixForm.status} onChange={(e) => setEventFixForm({ ...eventFixForm, status: e.target.value as "Pending" | "Confirmed" | "Completed" | "Declined" })} className={inputClass}>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Completed">Completed</option>
                    <option value="Pending">Pending</option>
                    <option value="Declined">Declined</option>
                  </select>
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setFixingEvent(null)} className="w-1/3 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-black font-bold text-sm">Cancel</button>
                  <button type="submit" className="w-2/3 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-sm uppercase tracking-wider shadow-md">Save Price</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* Monthly Performance Breakdown Modal */}
        {selectedMonthReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 md:p-8 max-w-4xl w-full shadow-2xl border-2 border-gray-100 max-h-[90vh] flex flex-col"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-100">
                <div>
                  <h3 className="font-heading font-black text-2xl text-black">
                    {selectedMonthReport.month} — Performance Details
                  </h3>
                  <p className="text-xs text-gray-500 font-medium mt-0.5">
                    Checked-out room guests, bookings, events, sauna &amp; POS breakdown
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReportPeriod("month");
                      setReportDate(`${selectedMonthReport.monthKey}-01`);
                      setSelectedMonthReport(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-gold hover:bg-gold-light text-black font-black text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Open in Period Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMonthReport(null)}
                    className="p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Checked-Out Guests</p>
                  <p className="text-2xl font-black text-black mt-0.5">{selectedMonthReport.checkedOutGuests}</p>
                  <p className="text-[11px] text-amber-700 font-semibold">{selectedMonthReport.checkedOutRooms.length} room(s) checked out</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Room Bookings</p>
                  <p className="text-2xl font-black text-black mt-0.5">{selectedMonthReport.bookings}</p>
                  <p className="text-[11px] text-gray-600 font-semibold">RWF {selectedMonthReport.roomAmount.toLocaleString()}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Events &amp; Sauna</p>
                  <p className="text-2xl font-black text-black mt-0.5">
                    {selectedMonthReport.events} / {selectedMonthReport.saunaCount}
                  </p>
                  <p className="text-[11px] text-gray-600 font-semibold">
                    RWF {(selectedMonthReport.eventsAmount + selectedMonthReport.saunaAmount).toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Total Revenue</p>
                  <p className="text-xl font-black text-emerald-700 mt-0.5">
                    RWF {selectedMonthReport.totalAmount.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-emerald-700/80 font-semibold">
                    POS: RWF {selectedMonthReport.posAmount.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {[
                  { id: "checkedOut", label: `Checked-Out Guests (${selectedMonthReport.checkedOutRooms.length})` },
                  { id: "rooms", label: `All Room Bookings (${selectedMonthReport.roomBookingsList.length})` },
                  { id: "events", label: `Events Hosted (${selectedMonthReport.eventsList.length})` },
                  { id: "saunaPos", label: `Sauna & POS (${selectedMonthReport.saunaList.length + selectedMonthReport.posList.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMonthModalTab(tab.id as "checkedOut" | "rooms" | "events" | "saunaPos")}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      monthModalTab === tab.id
                        ? "bg-black text-gold"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="overflow-y-auto flex-1 border border-gray-200 rounded-2xl">
                {(monthModalTab === "checkedOut" || monthModalTab === "rooms") && (() => {
                  const list =
                    monthModalTab === "checkedOut"
                      ? selectedMonthReport.checkedOutRooms
                      : selectedMonthReport.roomBookingsList;
                  return (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 sticky top-0">
                        <tr>
                          <th className="px-4 py-2.5 font-bold uppercase">Ref ID</th>
                          <th className="px-4 py-2.5 font-bold uppercase">Guest</th>
                          <th className="px-4 py-2.5 font-bold uppercase">Room &amp; Qty</th>
                          <th className="px-4 py-2.5 font-bold uppercase">Dates</th>
                          <th className="px-4 py-2.5 font-bold uppercase">Status</th>
                          <th className="px-4 py-2.5 font-bold uppercase">Payment</th>
                          <th className="px-4 py-2.5 font-bold uppercase text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {list.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-gray-400 font-medium">
                              No {monthModalTab === "checkedOut" ? "checked-out rooms" : "room bookings"} in {selectedMonthReport.month}.
                            </td>
                          </tr>
                        ) : (
                          list.map((b, idx) => (
                            <tr key={`${b.id}-${idx}`} className="hover:bg-gray-50">
                              <td className="px-4 py-2.5 font-mono font-bold text-black">{b.id}</td>
                              <td className="px-4 py-2.5">
                                <p className="font-bold text-black">{b.guestName}</p>
                                {b.phone && <p className="text-[10px] text-gray-400">{b.phone}</p>}
                              </td>
                              <td className="px-4 py-2.5 font-medium text-gray-700">{b.numberOfRooms || 1} × {b.roomType}</td>
                              <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">{b.checkIn} → {b.checkOut}</td>
                              <td className="px-4 py-2.5">
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                                  {monthModalTab === "checkedOut" ? "Checked Out" : b.status}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-gray-600">{b.paymentStatus || "Full Paid"}</td>
                              <td className="px-4 py-2.5 text-right font-black text-emerald-700 whitespace-nowrap">
                                RWF {(b.amount || 0).toLocaleString()}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  );
                })()}

                {monthModalTab === "events" && (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5 font-bold uppercase">Ref ID</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Contact</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Event</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Date</th>
                        <th className="px-4 py-2.5 font-bold uppercase text-right">Guests</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Status</th>
                        <th className="px-4 py-2.5 font-bold uppercase text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {selectedMonthReport.eventsList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-gray-400 font-medium">
                            No confirmed events in {selectedMonthReport.month}.
                          </td>
                        </tr>
                      ) : (
                        selectedMonthReport.eventsList.map((ev, idx) => (
                          <tr key={`${ev.id}-${idx}`} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 font-mono font-bold text-black">{ev.id}</td>
                            <td className="px-4 py-2.5 font-bold text-black">{ev.contactName}</td>
                            <td className="px-4 py-2.5 text-gray-700">{ev.eventType}</td>
                            <td className="px-4 py-2.5 text-gray-600">{ev.date}</td>
                            <td className="px-4 py-2.5 text-right font-bold">{ev.guests}</td>
                            <td className="px-4 py-2.5">{ev.status}</td>
                            <td className="px-4 py-2.5 text-right font-black text-emerald-700">
                              RWF {(Number(ev.amount) || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}

                {monthModalTab === "saunaPos" && (
                  <div className="divide-y divide-gray-100">
                    {selectedMonthReport.saunaList.length === 0 && selectedMonthReport.posList.length === 0 ? (
                      <p className="px-4 py-8 text-center text-gray-400 text-xs font-medium">
                        No sauna or POS sales recorded in {selectedMonthReport.month}.
                      </p>
                    ) : (
                      <>
                        {selectedMonthReport.saunaList.map((s, idx) => (
                          <div key={`sauna-${s.id}-${idx}`} className="px-4 py-3 flex items-center justify-between text-xs hover:bg-gray-50">
                            <div>
                              <span className="font-bold text-black">{s.guestName}</span>{" "}
                              <span className="text-gray-500">· {s.sessionType} ({s.guests}p)</span>
                              <p className="text-[10px] text-gray-400">{s.date} · {s.timeSlot} · {s.id}</p>
                            </div>
                            <span className="font-black text-amber-700">RWF {getSaunaEarnedAmount(s).toLocaleString()}</span>
                          </div>
                        ))}
                        {selectedMonthReport.posList.map((p, idx) => (
                          <div key={`pos-${p.date}-${idx}`} className="px-4 py-3 flex items-center justify-between text-xs hover:bg-gray-50">
                            <div>
                              <span className="font-bold text-black">POS Daily Sales</span>
                              <p className="text-[10px] text-gray-400">{p.date} · {p.totalItemsSold || 0} items</p>
                            </div>
                            <span className="font-black text-emerald-700">RWF {(p.totalSales || 0).toLocaleString()}</span>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {/* Period Checked-Out Guests Modal */}
        {showPeriodCheckedOutModal && (() => {
          const periodBookings = bookings.filter(
            (b) =>
              b.status !== "Cancelled" &&
              b.status !== "Pending" &&
              (isDateInPeriod(b.checkIn, reportPeriod, reportDate) ||
                isDateInPeriod(b.advanceDate, reportPeriod, reportDate))
          );
          const periodCheckedOut = periodBookings.filter(isCheckedOutRoomBooking);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl p-6 md:p-8 max-w-3xl w-full shadow-2xl border-2 border-gray-100 max-h-[85vh] flex flex-col"
              >
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
                  <div>
                    <h3 className="font-heading font-black text-xl text-black">
                      Checked-Out Guests (Rooms Checked Out)
                    </h3>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">
                      {periodCheckedOut.length} checked-out room booking(s)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPeriodCheckedOutModal(false)}
                    className="p-2 text-gray-400 hover:text-black rounded-xl hover:bg-gray-100 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="overflow-y-auto flex-1 border border-gray-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-gray-500 border-b border-gray-200 sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5 font-bold uppercase">Ref ID</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Guest</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Room &amp; Qty</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Dates</th>
                        <th className="px-4 py-2.5 font-bold uppercase">Payment</th>
                        <th className="px-4 py-2.5 font-bold uppercase text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {periodCheckedOut.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-gray-400 font-medium">
                            No checked-out rooms found in this period.
                          </td>
                        </tr>
                      ) : (
                        periodCheckedOut.map((b, idx) => (
                          <tr key={`${b.id}-${idx}`} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 font-mono font-bold text-black">{b.id}</td>
                            <td className="px-4 py-2.5">
                              <p className="font-bold text-black">{b.guestName}</p>
                              {b.phone && <p className="text-[10px] text-gray-400">{b.phone}</p>}
                            </td>
                            <td className="px-4 py-2.5 font-medium text-gray-700">{b.numberOfRooms || 1} × {b.roomType}</td>
                            <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">{b.checkIn} → {b.checkOut}</td>
                            <td className="px-4 py-2.5 text-gray-600">{b.paymentStatus || "Full Paid"}</td>
                            <td className="px-4 py-2.5 text-right font-black text-emerald-700 whitespace-nowrap">
                              RWF {(b.amount || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </>
  );
}
