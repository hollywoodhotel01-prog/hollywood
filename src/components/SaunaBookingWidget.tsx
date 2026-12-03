"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Sparkles,
  Phone,
  User,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
} from "lucide-react";
import { useHotel, SaunaBooking } from "@/context/HotelContext";

const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

export const SAUNA_SESSION_TYPES = [
  {
    id: "Traditional Dry Sauna",
    nameEn: "Traditional Dry Sauna",
    nameRw: "Sawuna y'Ibiti",
    duration: "45–60 min",
    rateEn: "From RWF 10,000",
    rateRw: "Kuva RWF 10,000",
    icon: Flame,
  },
  {
    id: "Steam Sauna & Detox",
    nameEn: "Steam & Eucalyptus",
    nameRw: "Umwuka w'Inturusu",
    duration: "45 min",
    rateEn: "From RWF 12,000",
    rateRw: "Kuva RWF 12,000",
    icon: Sparkles,
  },
  {
    id: "Herbal Detox & Aromatherapy",
    nameEn: "Herbal Aromatherapy",
    nameRw: "Ibyatsi & Impumuro",
    duration: "60 min",
    rateEn: "From RWF 15,000",
    rateRw: "Kuva RWF 15,000",
    icon: Sparkles,
  },
  {
    id: "Private VIP Suite Session",
    nameEn: "Private VIP Session",
    nameRw: "Icyumba Cyihariye VIP",
    duration: "90 min",
    rateEn: "Custom VIP Rate",
    rateRw: "Igiciro cya VIP",
    icon: Flame,
  },
];

export const SAUNA_TIME_SLOTS = [
  "08:00 AM - 09:30 AM",
  "10:00 AM - 11:30 AM",
  "12:00 PM - 01:30 PM",
  "02:00 PM - 03:30 PM",
  "04:00 PM - 05:30 PM",
  "06:00 PM - 07:30 PM",
  "08:00 PM - 09:30 PM",
  "09:30 PM - 11:00 PM",
];

function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

export default function SaunaBookingWidget({ lang }: { lang: string }) {
  const isRw = lang === "rw";
  const { addSaunaBooking } = useHotel();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<SaunaBooking | null>(null);

  const [formData, setFormData] = useState({
    guestName: "",
    phone: "",
    roomNumber: "",
    date: getTodayStr(),
    timeSlot: SAUNA_TIME_SLOTS[3],
    guests: 1,
    sessionType: SAUNA_SESSION_TYPES[0].id,
    notes: "",
  });

  const handleReset = () => {
    setConfirmedBooking(null);
    setErrorMsg(null);
    setStep(1);
    setFormData((prev) => ({
      ...prev,
      guestName: "",
      phone: "",
      roomNumber: "",
      notes: "",
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const newBooking = await addSaunaBooking({
        guestName: formData.guestName,
        phone: formData.phone,
        roomNumber: formData.roomNumber || undefined,
        date: formData.date,
        timeSlot: formData.timeSlot,
        guests: Math.max(1, Number(formData.guests) || 1),
        sessionType: formData.sessionType,
        status: "Pending",
        price: 0,
        amount: 0,
        notes: formData.notes,
        paymentStatus: "Not Yet Paid",
      });
      setConfirmedBooking(newBooking);
      setStep(3);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        isRw
          ? "Ntibyakunze kohereza ubusabe. Ongera ugerageze."
          : "Could not submit your request. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 3 && confirmedBooking) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: LUXE_EASE }}
        className="bg-white rounded-[26px] p-7 sm:p-9 border border-[#11110F]/[0.08] shadow-[0_24px_60px_rgba(17,17,15,0.06)] text-center"
      >
        <div className="w-14 h-14 rounded-full bg-[#143326]/10 text-[#143326] flex items-center justify-center mx-auto mb-5">
          <CheckCircle2 size={28} strokeWidth={1.8} />
        </div>

        <span className="text-[10px] uppercase tracking-[0.26em] text-[#9A7426] font-medium block mb-2">
          {isRw ? "Ubusabe Bwakiriwe" : "Request Confirmed"}
        </span>
        <h3 className="font-heading text-2xl sm:text-3xl font-normal text-[#11110F] mb-2">
          {isRw ? "Murakoze, " : "Thank you, "}
          {confirmedBooking.guestName}
        </h3>
        <p className="text-sm text-[#11110F]/60 font-light mb-7 max-w-sm mx-auto">
          {isRw
            ? "Reception iravugana nawe mu kanya kwemeza isaha n'igiciro."
            : "Reception will confirm your slot and rate shortly on your phone."}
        </p>

        <div className="rounded-2xl bg-[#FAF8F4] border border-[#11110F]/[0.07] p-5 text-left mb-7 space-y-3 text-sm">
          <div className="flex justify-between items-center pb-3 border-b border-[#11110F]/[0.07]">
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#11110F]/45">
              Ref
            </span>
            <span className="font-medium text-[#11110F]">{confirmedBooking.id}</span>
          </div>
          <div className="grid grid-cols-2 gap-3.5 text-xs sm:text-sm">
            <div>
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                {isRw ? "Ubwoko" : "Session"}
              </span>
              <span className="text-[#11110F] font-medium">{confirmedBooking.sessionType}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                {isRw ? "Abantu" : "Guests"}
              </span>
              <span className="text-[#11110F] font-medium">{confirmedBooking.guests}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                {isRw ? "Itariki" : "Date"}
              </span>
              <span className="text-[#11110F] font-medium">{confirmedBooking.date}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                {isRw ? "Isaha" : "Time"}
              </span>
              <span className="text-[#11110F] font-medium">{confirmedBooking.timeSlot}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] font-medium text-[#11110F]/70 hover:text-[#11110F] transition-colors cursor-pointer"
        >
          <RotateCcw size={13} />
          <span>{isRw ? "Saba indi saha" : "Book another session"}</span>
        </button>
      </motion.div>
    );
  }

  return (
    <div className="bg-white rounded-[26px] p-6 sm:p-8 lg:p-9 border border-[#11110F]/[0.08] shadow-[0_24px_60px_rgba(17,17,15,0.06)]">
      {/* Header & Stepper */}
      <div className="flex items-center justify-between gap-4 pb-6 mb-6 border-b border-[#11110F]/[0.07]">
        <div>
          <span className="text-[10px] uppercase tracking-[0.26em] text-[#9A7426] font-medium block mb-1">
            {isRw ? "Fata Umwanya" : "Reserve a Session"}
          </span>
          <h3 className="font-heading text-2xl sm:text-[26px] font-normal text-[#11110F] leading-tight">
            {isRw ? "Sawuna & Kuruhuka" : "Book Cedar Sauna"}
          </h3>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] uppercase">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
              step === 1
                ? "bg-[#11110F] text-[#FAF8F4]"
                : "bg-[#E6BC63]/25 text-[#8A6922]"
            }`}
          >
            1
          </span>
          <span className="w-4 h-[1px] bg-[#11110F]/15" />
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
              step === 2
                ? "bg-[#11110F] text-[#FAF8F4]"
                : "bg-[#FAF8F4] text-[#11110F]/35 border border-[#11110F]/10"
            }`}
          >
            2
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={
          step === 1
            ? (e) => {
                e.preventDefault();
                setStep(2);
              }
            : handleSubmit
        }
      >
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.3, ease: LUXE_EASE }}
              className="space-y-5"
            >
              {/* Session Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SAUNA_SESSION_TYPES.map((item) => {
                  const selected = formData.sessionType === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, sessionType: item.id }))
                      }
                      className={`text-left p-4 rounded-2xl border transition-all duration-300 cursor-pointer ${
                        selected
                          ? "border-[#11110F] bg-[#FAF8F4] shadow-xs"
                          : "border-[#11110F]/[0.08] bg-white hover:border-[#11110F]/25"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <Icon
                          size={15}
                          className={selected ? "text-[#9A7426]" : "text-[#11110F]/40"}
                        />
                        <span className="text-[10px] uppercase tracking-[0.16em] text-[#11110F]/45">
                          {item.duration}
                        </span>
                      </div>
                      <p className="font-heading text-base text-[#11110F] leading-snug mb-1">
                        {isRw ? item.nameRw : item.nameEn}
                      </p>
                      <span className="text-[11px] text-[#9A7426] font-medium">
                        {isRw ? item.rateRw : item.rateEn}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Date, Time, Guests */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#11110F]/55 font-medium flex items-center gap-1.5 mb-1.5">
                    <Calendar size={11} className="text-[#9A7426]" />
                    {isRw ? "Itariki" : "Date"}
                  </span>
                  <input
                    type="date"
                    required
                    min={getTodayStr()}
                    value={formData.date}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#11110F]/55 font-medium flex items-center gap-1.5 mb-1.5">
                    <Clock size={11} className="text-[#9A7426]" />
                    {isRw ? "Isaha" : "Time"}
                  </span>
                  <select
                    required
                    value={formData.timeSlot}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, timeSlot: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  >
                    {SAUNA_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#11110F]/55 font-medium flex items-center gap-1.5 mb-1.5">
                    <Users size={11} className="text-[#9A7426]" />
                    {isRw ? "Abantu" : "Guests"}
                  </span>
                  <select
                    value={formData.guests}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        guests: parseInt(e.target.value, 10) || 1,
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10].map((num) => (
                      <option key={num} value={num}>
                        {num} {num === 1 ? (isRw ? "Umuntu" : "Guest") : isRw ? "Abantu" : "Guests"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="submit"
                className="group w-full py-3.5 px-6 bg-[#11110F] hover:bg-[#143326] text-[#FAF8F4] rounded-full text-xs uppercase tracking-[0.22em] font-medium transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isRw ? "Komeza" : "Continue"}</span>
                <ArrowRight
                  size={14}
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.3, ease: LUXE_EASE }}
              className="space-y-4"
            >
              <label className="block">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#11110F]/55 font-medium flex items-center gap-1.5 mb-1.5">
                  <User size={11} className="text-[#9A7426]" />
                  {isRw ? "Amazina *" : "Full Name *"}
                </span>
                <input
                  type="text"
                  required
                  placeholder={isRw ? "Urugero: Jean-Luc N." : "e.g. Jean-Luc N."}
                  value={formData.guestName}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, guestName: e.target.value }))
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#11110F]/55 font-medium flex items-center gap-1.5 mb-1.5">
                    <Phone size={11} className="text-[#9A7426]" />
                    {isRw ? "Telefoni / WhatsApp *" : "Phone / WhatsApp *"}
                  </span>
                  <input
                    type="tel"
                    required
                    placeholder="+250 788 000 000"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#11110F]/55 font-medium block mb-1.5">
                    {isRw ? "Icyumba (Niba uharaye)" : "Room No. (Optional)"}
                  </span>
                  <input
                    type="text"
                    placeholder={isRw ? "Urugero: 204" : "e.g. Room 204"}
                    value={formData.roomNumber}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, roomNumber: e.target.value }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#11110F]/55 font-medium block mb-1.5">
                  {isRw ? "Icyifuzo (Niba gihari)" : "Preferences (Optional)"}
                </span>
                <input
                  type="text"
                  placeholder={
                    isRw
                      ? "Amazi ashyushye, ibyatsi, isume..."
                      : "Essential oils, extra towels, herbal tea..."
                  }
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] text-sm focus:bg-white focus:border-[#11110F] outline-none transition-colors"
                />
              </label>

              <p className="text-[11px] text-[#11110F]/50 font-light">
                {isRw
                  ? "Igiciro cya nyuma cyemezwa na reception mbere yo kwinjira."
                  : "Final rate is confirmed by reception upon review."}
              </p>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-3.5 rounded-full border border-[#11110F]/15 hover:border-[#11110F] text-[#11110F] text-xs uppercase tracking-[0.18em] font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft size={13} />
                  <span>{isRw ? "Inyuma" : "Back"}</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3.5 px-6 bg-[#E6BC63] hover:bg-[#11110F] text-[#11110F] hover:text-[#FAF8F4] rounded-full text-xs uppercase tracking-[0.2em] font-semibold transition-all duration-300 disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? isRw
                      ? "Biroherezwa..."
                      : "Submitting..."
                    : isRw
                      ? "Emeza Sawuna"
                      : "Confirm Sauna"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
}
