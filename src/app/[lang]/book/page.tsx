"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  User,
  Phone,
  CheckCircle2,
  Home,
  Maximize2,
  X,
  Wifi,
  Tv,
  Droplets,
  Shirt,
  Sun,
  Eye,
  Crown,
  Briefcase,
  Wind,
  Sparkles,
  Printer,
  ChevronLeft,
  ChevronRight,
  Bed,
  Plus,
  Minus,
  Check,
} from "lucide-react";
import { useHotel, Booking } from "@/context/HotelContext";
import {
  ROOM_CATEGORIES,
  RoomCategory,
  getCategoryPriceStatus,
  findCategoryByQuery,
} from "@/lib/roomCategories";

const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

const PAYMENT_OPTIONS = [
  { value: "Cash / Pay on Arrival", labelEn: "Pay on Arrival", labelRw: "Kwishyura uhageze" },
  { value: "Mobile Money (MTN / Airtel)", labelEn: "Mobile Money", labelRw: "Mobile Money" },
  { value: "Credit / Debit Card", labelEn: "Card at Desk", labelRw: "Ikarita" },
];

function getDateOffset(addDays: number) {
  const d = new Date();
  d.setDate(d.getDate() + addDays);
  return d.toISOString().split("T")[0];
}

function formatDisplayDate(dateStr: string) {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getAmenityIcon(iconName: string) {
  switch (iconName) {
    case "Wifi":
      return <Wifi size={14} strokeWidth={1.8} />;
    case "Droplets":
      return <Droplets size={14} strokeWidth={1.8} />;
    case "Shirt":
      return <Shirt size={14} strokeWidth={1.8} />;
    case "Sun":
      return <Sun size={14} strokeWidth={1.8} />;
    case "Tv":
      return <Tv size={14} strokeWidth={1.8} />;
    case "Briefcase":
      return <Briefcase size={14} strokeWidth={1.8} />;
    case "Eye":
      return <Eye size={14} strokeWidth={1.8} />;
    case "Crown":
      return <Crown size={14} strokeWidth={1.8} />;
    case "Wind":
      return <Wind size={14} strokeWidth={1.8} />;
    case "Bed":
      return <Bed size={14} strokeWidth={1.8} />;
    default:
      return <Sparkles size={14} strokeWidth={1.8} />;
  }
}

function BookingCheckoutContent() {
  const searchParams = useSearchParams();
  const params = useParams();
  const lang = (params?.lang as string) || "en";
  const isRw = lang === "rw";

  const { addBooking, roomsData, roomsLoaded } = useHotel();

  const roomQuery = searchParams.get("room");
  const [prevRoomQuery, setPrevRoomQuery] = useState(roomQuery);
  const [selectedCategory, setSelectedCategory] = useState<RoomCategory>(() =>
    findCategoryByQuery(roomQuery)
  );
  const [photoIndex, setPhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  if (roomQuery !== prevRoomQuery) {
    setPrevRoomQuery(roomQuery);
    setSelectedCategory(findCategoryByQuery(roomQuery));
    setPhotoIndex(0);
  }

  const gallery = selectedCategory.gallery;
  const activePhoto = gallery[photoIndex] || gallery[0];

  const handleSelectCategory = (cat: RoomCategory) => {
    setSelectedCategory(cat);
    setPhotoIndex(0);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("room", cat.name);
    window.history.replaceState(null, "", `/${lang}/book?${nextParams.toString()}`);
  };

  const prevPhoto = useCallback(() => {
    setPhotoIndex((i) => (i - 1 + gallery.length) % gallery.length);
  }, [gallery.length]);

  const nextPhoto = useCallback(() => {
    setPhotoIndex((i) => (i + 1) % gallery.length);
  }, [gallery.length]);

  // Keyboard navigation for fullscreen lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowLeft") prevPhoto();
      if (e.key === "ArrowRight") nextPhoto();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, prevPhoto, nextPhoto]);

  const [formData, setFormData] = useState(() => {
    const queryCheckIn = searchParams.get("checkIn");
    const queryCheckOut = searchParams.get("checkOut");
    return {
      numberOfRooms: 1,
      guestCount: 2,
      checkIn: queryCheckIn || getDateOffset(1),
      checkOut: queryCheckOut || getDateOffset(2),
      guestName: "",
      phone: "",
      specialRequests: "",
      paymentMethod: PAYMENT_OPTIONS[0].value,
    };
  });

  const handleCheckInChange = (value: string) => {
    setFormData((prev) => {
      let nextCheckOut = prev.checkOut;
      if (value && (!prev.checkOut || prev.checkOut <= value)) {
        const d = new Date(`${value}T00:00:00`);
        if (!Number.isNaN(d.getTime())) {
          d.setDate(d.getDate() + 1);
          nextCheckOut = d.toISOString().split("T")[0];
        }
      }
      return { ...prev, checkIn: value, checkOut: nextCheckOut };
    });
  };

  const selectedPriceStatus = getCategoryPriceStatus(selectedCategory.id, roomsData);
  const currentPrice = !roomsLoaded ? selectedCategory.defaultPrice : (selectedPriceStatus.price ?? 0);
  const isPriceFixed = !roomsLoaded ? true : selectedPriceStatus.isFixed;

  const days = (() => {
    if (!formData.checkIn || !formData.checkOut) return 1;
    const d1 = new Date(`${formData.checkIn}T00:00:00`);
    const d2 = new Date(`${formData.checkOut}T00:00:00`);
    const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 3600 * 24));
    return Math.max(1, diff || 1);
  })();

  const currentRooms = Math.max(1, formData.numberOfRooms || 1);
  const totalRevenue = isPriceFixed ? days * currentPrice * currentRooms : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newBooking = addBooking({
      guestName: formData.guestName.trim(),
      roomType: selectedCategory.name,
      numberOfRooms: currentRooms,
      price: isPriceFixed ? currentPrice : 0,
      days,
      discount: 0,
      amount: isPriceFixed ? totalRevenue : 0,
      checkIn: formData.checkIn,
      checkOut: formData.checkOut,
      phone: formData.phone.trim(),
      guestCount: formData.guestCount,
      specialRequests: formData.specialRequests.trim() || undefined,
      paymentMethod: formData.paymentMethod,
      paymentStatus: "Not Yet Paid",
      status: "Pending",
      source: "public_booking",
    });
    setConfirmedBooking(newBooking);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleReset = () => {
    setConfirmedBooking(null);
    setFormData((prev) => ({
      ...prev,
      guestName: "",
      phone: "",
      specialRequests: "",
    }));
  };

  // CONFIRMATION VIEW
  if (confirmedBooking) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: LUXE_EASE }}
        className="max-w-2xl mx-auto px-4 sm:px-6"
      >
        <div className="bg-white rounded-3xl border border-[#11110F]/[0.08] shadow-[0_8px_40px_rgba(17,17,15,0.05)] overflow-hidden">
          {/* Room Banner Image */}
          <div className="relative h-44 sm:h-52 w-full bg-[#11110F]">
            <Image
              src={selectedCategory.image}
              alt={selectedCategory.name}
              fill
              className="object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between text-white">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-white/80 mb-1">
                  {isRw ? "Nimero y'ubutumire" : "Booking Reference"}
                </p>
                <p className="font-mono text-lg sm:text-xl font-semibold tracking-tight">
                  {confirmedBooking.id}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-medium border border-white/20">
                <CheckCircle2 size={14} className="text-gold-light" />
                {isRw ? "Byakiriwe" : "Received"}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#11110F] mb-1.5">
                {isRw ? "Icyumba cyafashwe neza" : "Reservation Confirmed"}
              </h1>
              <p className="text-sm text-[#11110F]/60">
                {isRw
                  ? `Murakoze, ${confirmedBooking.guestName}. Itsinda ryacu rya Hollywood Hotel ryakiriye ubusabe bwanyu.`
                  : `Thank you, ${confirmedBooking.guestName}. Our front desk has received your reservation.`}
              </p>
              {typeof navigator !== "undefined" && !navigator.onLine && (
                <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3.5 py-2">
                  Offline mode: saved locally and queued for automatic sync.
                </p>
              )}
            </div>

            {/* Minimalistic Summary Grid */}
            <div className="divide-y divide-[#11110F]/[0.07] border-y border-[#11110F]/[0.07] text-sm mb-7">
              <div className="py-3 flex justify-between gap-4">
                <span className="text-[#11110F]/55">{isRw ? "Icyumba" : "Room"}</span>
                <span className="font-medium text-[#11110F] text-right">
                  {confirmedBooking.roomType} · {currentRooms}{" "}
                  {currentRooms === 1 ? "room" : "rooms"}
                </span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-[#11110F]/55">{isRw ? "Amatariki" : "Dates"}</span>
                <span className="font-medium text-[#11110F] text-right">
                  {formatDisplayDate(confirmedBooking.checkIn)} –{" "}
                  {formatDisplayDate(confirmedBooking.checkOut)} ({days}{" "}
                  {days === 1 ? "night" : "nights"})
                </span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-[#11110F]/55">{isRw ? "Telefoni" : "Phone"}</span>
                <span className="font-medium text-[#11110F] text-right">
                  {confirmedBooking.phone}
                </span>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <span className="text-[#11110F]/55">{isRw ? "Kwishyura" : "Payment"}</span>
                <span className="font-medium text-[#11110F] text-right">
                  {formData.paymentMethod}
                </span>
              </div>
              <div className="py-3.5 flex justify-between items-baseline gap-4">
                <span className="text-[#11110F]/55">{isRw ? "Igiteranyo" : "Total"}</span>
                <span className="font-heading text-xl font-semibold text-[#11110F]">
                  {confirmedBooking.amount > 0
                    ? `RWF ${confirmedBooking.amount.toLocaleString()}`
                    : isRw
                    ? "Kizemezwa na Reception"
                    : "Confirmed by Reception"}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#11110F]/15 text-[#11110F] text-sm font-medium hover:bg-[#FAF8F4] transition-colors cursor-pointer"
              >
                <Printer size={16} />
                {isRw ? "Capisha inyemezabuguzi" : "Print Voucher"}
              </button>
              <Link
                href={`/${lang}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#11110F] text-white text-sm font-medium hover:bg-gold hover:text-[#11110F] transition-colors"
              >
                <Home size={16} />
                {isRw ? "Subira ahabanza" : "Back to Home"}
              </Link>
            </div>

            <div className="mt-4 text-center print:hidden">
              <button
                type="button"
                onClick={handleReset}
                className="text-xs text-[#11110F]/50 hover:text-[#11110F] underline underline-offset-4 transition-colors cursor-pointer"
              >
                {isRw ? "Fata ikindi cyumba" : "Make another reservation"}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Minimal Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-gold-dark mb-1">
            Hollywood Hotel · Rwimiyaga
          </p>
          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#11110F]">
            {isRw ? "Fata Icyumba" : "Reserve Your Room"}
          </h1>
        </div>
        <p className="text-xs text-[#11110F]/55">
          {isRw
            ? "Hitamo icyumba, wuzuze amatariki, wemeze ako kanya."
            : "Choose a room, pick your dates, and confirm in one step."}
        </p>
      </div>

      {/* Visual Room Selector Strip — Images Immediately Visible */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        {ROOM_CATEGORIES.map((cat) => {
          const isSelected = selectedCategory.id === cat.id;
          const catStatus = getCategoryPriceStatus(cat.id, roomsData);
          const catPrice = !roomsLoaded ? cat.defaultPrice : catStatus.price;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSelectCategory(cat)}
              className={`group text-left rounded-2xl overflow-hidden bg-white transition-all duration-300 cursor-pointer border ${
                isSelected
                  ? "border-[#11110F] ring-1 ring-[#11110F] shadow-[0_8px_24px_rgba(17,17,15,0.08)]"
                  : "border-[#11110F]/[0.08] hover:border-[#11110F]/30"
              }`}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F2EDE4]">
                <Image
                  src={cat.image}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                />
                {isSelected && (
                  <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#11110F] text-white flex items-center justify-center shadow-sm">
                    <Check size={13} strokeWidth={2.5} />
                  </span>
                )}
              </div>
              <div className="px-3.5 py-2.5 flex items-baseline justify-between gap-2">
                <span className="font-heading font-semibold text-sm sm:text-base text-[#11110F] truncate">
                  {cat.name}
                </span>
                <span className="text-xs font-medium text-[#11110F]/65 whitespace-nowrap">
                  {catPrice !== null ? (
                    <>
                      {(catPrice / 1000).toLocaleString()}k
                      <span className="text-[10px] text-[#11110F]/45">/nt</span>
                    </>
                  ) : (
                    <span className="text-[10px] text-amber-700 font-semibold">Ask desk</span>
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Checkout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* LEFT COLUMN (7 cols): Clear Photo Gallery + Minimalistic Room Details */}
        <div className="lg:col-span-7 space-y-5">
          {/* Primary Photo Viewer */}
          <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#11110F] group shadow-[0_10px_30px_rgba(17,17,15,0.08)]">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${selectedCategory.id}-${activePhoto.image}-${photoIndex}`}
                initial={{ opacity: 0.25 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0.25 }}
                transition={{ duration: 0.28, ease: LUXE_EASE }}
                className="absolute inset-0 cursor-zoom-in"
                onClick={() => setLightboxOpen(true)}
              >
                <Image
                  src={activePhoto.image}
                  alt={activePhoto.title}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 680px"
                  className="object-cover"
                />
              </motion.div>
            </AnimatePresence>

            {/* Prev / Next Gallery Controls */}
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    prevPhoto();
                  }}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    nextPhoto();
                  }}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}

            {/* Subtle Counter & Expand */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
              <span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-medium">
                {activePhoto.title} · {photoIndex + 1}/{gallery.length}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxOpen(true);
                }}
                aria-label="View fullscreen"
                className="pointer-events-auto p-2 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-md transition-colors cursor-pointer"
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </div>

          {/* Spacious Thumbnail Strip */}
          <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
            {gallery.map((item, idx) => {
              const isActive = idx === photoIndex;
              return (
                <button
                  key={`${selectedCategory.id}-${idx}`}
                  type="button"
                  onClick={() => setPhotoIndex(idx)}
                  title={item.title}
                  className={`relative w-24 sm:w-28 aspect-[4/3] rounded-xl overflow-hidden shrink-0 transition-all cursor-pointer border-2 ${
                    isActive
                      ? "border-[#11110F] opacity-100"
                      : "border-transparent opacity-65 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                </button>
              );
            })}
          </div>

          {/* Minimalistic Room Details */}
          <div className="pt-2 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-2xl font-heading font-semibold text-[#11110F]">
                  {selectedCategory.name}
                </h2>
                <p className="text-xs sm:text-sm text-[#11110F]/60 mt-1">
                  {selectedCategory.specs.size} · {selectedCategory.specs.bed} ·{" "}
                  {selectedCategory.specs.capacity} · {selectedCategory.specs.view}
                </p>
              </div>
              <div className="text-right">
                {isPriceFixed ? (
                  <>
                    <span className="font-heading text-xl font-semibold text-[#11110F]">
                      RWF {currentPrice.toLocaleString()}
                    </span>
                    <span className="text-xs text-[#11110F]/50">{isRw ? " / ijoro" : " / night"}</span>
                  </>
                ) : (
                  <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full">
                    {isRw ? "Igiciro kizemezwa na Reception" : "Price to be confirmed by Reception"}
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-[#11110F]/70 leading-relaxed">
              {selectedCategory.shortDescription}
            </p>

            {/* Clean Minimal Amenity Pills */}
            <div className="flex flex-wrap gap-2 pt-1">
              {selectedCategory.amenities.map((amenity, idx) => {
                const linkedPhotoIdx = amenity.photo
                  ? gallery.findIndex((g) => g.image === amenity.photo)
                  : -1;
                const clickable = linkedPhotoIdx !== -1;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!clickable}
                    onClick={() => {
                      if (clickable) setPhotoIndex(linkedPhotoIdx);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                      clickable
                        ? "bg-white border-[#11110F]/10 text-[#11110F]/80 hover:border-[#11110F]/40 hover:text-[#11110F] cursor-pointer"
                        : "bg-white/60 border-[#11110F]/[0.06] text-[#11110F]/65 cursor-default"
                    }`}
                  >
                    <span className="text-gold-dark">{getAmenityIcon(amenity.iconName)}</span>
                    <span>{amenity.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Single-Step, Minimalistic Checkout Form */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl p-6 sm:p-7 border border-[#11110F]/[0.08] shadow-[0_8px_36px_rgba(17,17,15,0.05)] space-y-5"
          >
            {/* Dates Row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#11110F]/55 mb-1.5">
                  {isRw ? "Kwinjira" : "Check-in"}
                </label>
                <div className="relative">
                  <Calendar
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#11110F]/40 pointer-events-none"
                  />
                  <input
                    required
                    type="date"
                    value={formData.checkIn}
                    onChange={(e) => handleCheckInChange(e.target.value)}
                    className="w-full pl-9 pr-2.5 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4]/60 text-[#11110F] text-sm font-medium focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#11110F]/55 mb-1.5">
                  {isRw ? "Gusohoka" : "Check-out"}
                </label>
                <div className="relative">
                  <Calendar
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#11110F]/40 pointer-events-none"
                  />
                  <input
                    required
                    type="date"
                    min={formData.checkIn}
                    value={formData.checkOut}
                    onChange={(e) =>
                      setFormData({ ...formData, checkOut: e.target.value })
                    }
                    className="w-full pl-9 pr-2.5 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4]/60 text-[#11110F] text-sm font-medium focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Rooms & Guests Compact Steppers */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4]/60">
                <span className="text-xs font-medium text-[#11110F]/65">
                  {isRw ? "Ibyumba" : "Rooms"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease rooms"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        numberOfRooms: Math.max(1, p.numberOfRooms - 1),
                      }))
                    }
                    className="w-6 h-6 rounded-lg bg-white border border-[#11110F]/12 flex items-center justify-center text-[#11110F] hover:border-[#11110F] transition-colors cursor-pointer"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-5 text-center text-sm font-semibold text-[#11110F]">
                    {formData.numberOfRooms}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase rooms"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        numberOfRooms: Math.min(20, p.numberOfRooms + 1),
                      }))
                    }
                    className="w-6 h-6 rounded-lg bg-white border border-[#11110F]/12 flex items-center justify-center text-[#11110F] hover:border-[#11110F] transition-colors cursor-pointer"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4]/60">
                <span className="text-xs font-medium text-[#11110F]/65">
                  {isRw ? "Abashyitsi" : "Guests"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease guests"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        guestCount: Math.max(1, p.guestCount - 1),
                      }))
                    }
                    className="w-6 h-6 rounded-lg bg-white border border-[#11110F]/12 flex items-center justify-center text-[#11110F] hover:border-[#11110F] transition-colors cursor-pointer"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-5 text-center text-sm font-semibold text-[#11110F]">
                    {formData.guestCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase guests"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        guestCount: Math.min(10, p.guestCount + 1),
                      }))
                    }
                    className="w-6 h-6 rounded-lg bg-white border border-[#11110F]/12 flex items-center justify-center text-[#11110F] hover:border-[#11110F] transition-colors cursor-pointer"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </div>
            </div>

            {/* Guest Name & Phone */}
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#11110F]/55 mb-1.5">
                  {isRw ? "Amazina yose" : "Full Name"}
                </label>
                <div className="relative">
                  <User
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#11110F]/40 pointer-events-none"
                  />
                  <input
                    required
                    type="text"
                    placeholder={isRw ? "Urugero: Jean Damascene" : "Your full name"}
                    value={formData.guestName}
                    onChange={(e) =>
                      setFormData({ ...formData, guestName: e.target.value })
                    }
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4]/60 text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#11110F]/55 mb-1.5">
                  {isRw ? "Telefoni (WhatsApp / Guhamagara)" : "Phone / WhatsApp"}
                </label>
                <div className="relative">
                  <Phone
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#11110F]/40 pointer-events-none"
                  />
                  <input
                    required
                    type="tel"
                    placeholder="+250 788 123 456"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4]/60 text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Payment Option Pills */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#11110F]/55 mb-1.5">
                {isRw ? "Uburyo bwo kwishyura" : "Payment"}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_OPTIONS.map((opt) => {
                  const active = formData.paymentMethod === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setFormData({ ...formData, paymentMethod: opt.value })
                      }
                      className={`py-2 px-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                        active
                          ? "bg-[#11110F] text-white border-[#11110F]"
                          : "bg-[#FAF8F4]/60 text-[#11110F]/70 border-[#11110F]/10 hover:border-[#11110F]/30"
                      }`}
                    >
                      {isRw ? opt.labelRw : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Note Toggle */}
            <div>
              {!showNotes ? (
                <button
                  type="button"
                  onClick={() => setShowNotes(true)}
                  className="text-xs text-[#11110F]/55 hover:text-[#11110F] transition-colors cursor-pointer"
                >
                  + {isRw ? "Ongeraho ubutumwa (si itegeko)" : "Add a special request (optional)"}
                </button>
              ) : (
                <textarea
                  rows={2}
                  placeholder={
                    isRw
                      ? "Urugero: Kugera nyuma ya saa mbiri z'ijoro..."
                      : "Late check-in, extra pillow, arrival note..."
                  }
                  value={formData.specialRequests}
                  onChange={(e) =>
                    setFormData({ ...formData, specialRequests: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4]/60 text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                />
              )}
            </div>

            {/* Clean Price Summary */}
            <div className="pt-4 border-t border-[#11110F]/[0.08] space-y-1.5">
              {isPriceFixed ? (
                <>
                  <div className="flex items-center justify-between text-xs text-[#11110F]/60">
                    <span>
                      RWF {currentPrice.toLocaleString()} × {days}{" "}
                      {isRw ? "amajoro" : days === 1 ? "night" : "nights"}
                      {currentRooms > 1 ? ` × ${currentRooms} ${isRw ? "ibyumba" : "rooms"}` : ""}
                    </span>
                    <span>RWF {totalRevenue.toLocaleString()}</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <span className="text-sm font-medium text-[#11110F]">
                      {isRw ? "Igiteranyo" : "Total"}
                    </span>
                    <span className="font-heading text-2xl font-semibold text-[#11110F]">
                      RWF {totalRevenue.toLocaleString()}
                    </span>
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 font-medium">
                  {isRw
                    ? "Igiciro cy'iki cyumba ntikirashyirwaho — Reception irakumenyesha igiteranyo n'uko wemeza."
                    : "Price to be confirmed by Reception upon confirmation."}
                </div>
              )}
            </div>

            {/* Primary CTA */}
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#11110F] hover:bg-gold text-white hover:text-[#11110F] font-medium text-sm tracking-wide transition-colors duration-300 shadow-sm cursor-pointer"
            >
              {isRw ? "Emeza Icyumba" : "Confirm Reservation"}
            </button>

            <p className="text-[11px] text-center text-[#11110F]/45">
              {isRw
                ? "Nta kiguzi cyo gufata mbere · Ishyura uhageze"
                : "No prepayment required · Pay on arrival"}
            </p>
          </form>
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full flex flex-col gap-4"
            >
              {/* Top Bar */}
              <div className="flex items-center justify-between text-white">
                <div>
                  <p className="text-xs text-white/60">
                    {selectedCategory.name} · {photoIndex + 1} / {gallery.length}
                  </p>
                  <p className="font-heading text-lg font-medium">{activePhoto.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close fullscreen"
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Large Photo */}
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-black">
                <Image
                  src={activePhoto.image}
                  alt={activePhoto.title}
                  fill
                  sizes="100vw"
                  className="object-contain"
                />
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prevPhoto}
                      aria-label="Previous photo"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={nextPhoto}
                      aria-label="Next photo"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>

              {/* Lightbox Thumbnails */}
              <div className="flex justify-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {gallery.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoIndex(idx)}
                    className={`relative w-20 aspect-[4/3] rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      idx === photoIndex
                        ? "border-gold opacity-100"
                        : "border-transparent opacity-50 hover:opacity-90"
                    }`}
                  >
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function BookPage() {
  return (
    <div className="pt-28 pb-24 min-h-screen bg-[#FAF8F4]">
      <Suspense
        fallback={
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-[#11110F]/55">
            Loading room checkout...
          </div>
        }
      >
        <BookingCheckoutContent />
      </Suspense>
    </div>
  );
}
