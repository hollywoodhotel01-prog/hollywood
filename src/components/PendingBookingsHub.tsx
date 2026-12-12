"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  Calendar,
  Flame,
  CheckCircle,
  Edit2,
  Trash2,
  ArrowRight,
  Clock,
  Users,
  Phone,
  Mail,
  MessageSquare,
} from "lucide-react";
import {
  useHotel,
  Booking,
  ConferenceBooking,
  SaunaBooking,
} from "@/context/HotelContext";
import { useLanguage } from "@/context/LanguageContext";
import { getCategoryPriceStatus } from "@/lib/roomCategories";
import EmailPaginationBar, { paginateSlice } from "@/components/EmailPaginationBar";

export interface PendingBookingsHubProps {
  onConfirmRoom?: (booking: Booking) => void;
  onFixEvent?: (event: ConferenceBooking) => void;
  onFixSauna?: (sauna: SaunaBooking) => void;
  onOpenSaunaDesk?: () => void;
  className?: string;
}

export default function PendingBookingsHub({
  onConfirmRoom,
  onFixEvent,
  onFixSauna,
  onOpenSaunaDesk,
  className = "mb-10",
}: PendingBookingsHubProps) {
  const {
    bookings,
    conferenceBookings,
    saunaBookings,
    roomsData,
    updateBooking,
    deleteBooking,
    updateConferenceBooking,
    deleteConferenceBooking,
    updateSaunaBooking,
    deleteSaunaBooking,
  } = useHotel();
  const { lang } = useLanguage();
  const isRw = lang === "rw";

  const [roomPage, setRoomPage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const [saunaPage, setSaunaPage] = useState(1);

  const pendingRooms = bookings.filter((b) => b.status === "Pending");
  const pendingEvents = conferenceBookings.filter((c) => c.status === "Pending");
  const pendingSauna = saunaBookings.filter((s) => s.status === "Pending");
  const totalPending =
    pendingRooms.length + pendingEvents.length + pendingSauna.length;

  const roomsPaged = paginateSlice(pendingRooms, roomPage, 5);
  const eventsPaged = paginateSlice(pendingEvents, eventPage, 5);
  const saunaPaged = paginateSlice(pendingSauna, saunaPage, 5);

  return (
    <section
      className={`bg-white rounded-3xl border-2 border-gray-100 shadow-[0_20px_50px_rgba(0,0,0,0.06)] overflow-hidden ${className}`}
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-black via-gold to-black" />

      {/* Header Banner */}
      <div className="bg-[#11110F] text-white px-5 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="p-2.5 rounded-2xl bg-white/10 border border-white/15 shrink-0">
            <Clock
              size={20}
              className={totalPending > 0 ? "text-amber-400" : "text-emerald-400"}
            />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  totalPending > 0
                    ? "bg-amber-400 animate-pulse"
                    : "bg-emerald-400"
                }`}
              />
              <h2 className="text-lg sm:text-xl font-heading font-black tracking-tight">
                {isRw
                  ? "Ibisabwa Bitegereje Kwemezwa"
                  : "Pending Bookings Hub"}
              </h2>
            </div>
            <p className="text-xs text-white/65 font-medium mt-0.5">
              {isRw
                ? "Ibyumba, Inama na Sauna bitegereje kwemezwa bivuye muri Bookings"
                : "Live pending Room, Conference & Sauna requests from Bookings"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border ${
              totalPending > 0
                ? "bg-amber-500/20 text-amber-300 border-amber-400/30"
                : "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
            }`}
          >
            {totalPending} Pending
          </span>
          <Link
            href={`/${lang}/dashboard/bookings`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold hover:bg-gold-light text-black font-black text-xs uppercase tracking-wider transition-colors"
          >
            All Bookings <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* 3-Column Framed Queues */}
      <div className="p-4 sm:p-6 bg-gray-50/70 grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* 1. Pending Room Bookings */}
        <div className="border-2 border-gray-100 hover:border-gold/60 rounded-2xl bg-white flex flex-col overflow-hidden transition-colors shadow-xs">
          <div className="h-1 bg-gold" />
          <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-gray-50/40">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-black text-gold shrink-0">
                <BedDouble size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-sm text-black truncate">
                  Pending Room Bookings
                </h3>
                <p className="text-[11px] text-gray-500 font-medium">
                  Guest stay requests
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black shrink-0">
              {pendingRooms.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-gray-100">
            {roomsPaged.items.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <CheckCircle
                  size={28}
                  className="text-emerald-500 mx-auto mb-2"
                />
                <p className="text-xs font-bold text-gray-500">
                  No pending room bookings
                </p>
              </div>
            ) : (
              roomsPaged.items.map((b, idx) => {
                const catResolved = getCategoryPriceStatus(
                  b.roomType,
                  roomsData
                ).price;
                const resolvedNightly =
                  b.price && b.price > 0 ? b.price : catResolved ?? 0;
                const needsPrice =
                  !b.price || b.price <= 0 || !b.amount || b.amount <= 0;

                return (
                  <div
                    key={`${b.id}-${idx}`}
                    className="p-4 hover:bg-amber-50/30 transition-colors space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-black text-sm text-black truncate">
                          {b.guestName}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 font-medium mt-0.5">
                          <span className="font-mono font-bold text-gray-700">
                            {b.id}
                          </span>
                          {b.phone && (
                            <a
                              href={`tel:${b.phone.replace(/\s+/g, "")}`}
                              className="inline-flex items-center gap-1 hover:text-black hover:underline"
                            >
                              <Phone size={10} /> {b.phone}
                            </a>
                          )}
                          {b.email && (
                            <a
                              href={`mailto:${b.email}`}
                              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:underline max-w-[180px] truncate"
                              title={b.email}
                            >
                              <Mail size={10} className="shrink-0" />
                              <span className="truncate">{b.email}</span>
                            </a>
                          )}
                        </div>
                      </div>
                      {b.amount && b.amount > 0 ? (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black shrink-0">
                          RWF {b.amount.toLocaleString()}
                        </span>
                      ) : resolvedNightly > 0 ? (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-black shrink-0">
                          RWF {resolvedNightly.toLocaleString()}/nt
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black shrink-0">
                          Price Pending
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-600 font-medium bg-gray-50 px-2.5 py-1.5 rounded-xl">
                      <span className="font-bold text-gray-800">
                        {b.numberOfRooms || 1} × {b.roomType}
                        {b.guestCount ? ` · ${b.guestCount}p` : ""}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {b.checkIn} → {b.checkOut} ({b.days || 1}d)
                      </span>
                    </div>

                    {b.specialRequests && (
                      <p
                        className="flex items-center gap-1 text-[11px] text-amber-800 italic truncate"
                        title={b.specialRequests}
                      >
                        <MessageSquare size={11} className="shrink-0" />
                        <span className="truncate">{b.specialRequests}</span>
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      {onConfirmRoom ? (
                        <button
                          type="button"
                          onClick={() => onConfirmRoom(b)}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs cursor-pointer ${
                            needsPrice
                              ? "bg-amber-500 hover:bg-amber-600 text-white"
                              : "bg-green-600 hover:bg-green-700 text-white"
                          }`}
                        >
                          {needsPrice ? (
                            <>
                              <Edit2 size={12} /> Fix Price &amp; Confirm
                            </>
                          ) : (
                            <>
                              <CheckCircle size={13} /> Confirm &amp; Assign
                            </>
                          )}
                        </button>
                      ) : !needsPrice ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateBooking(b.id, { status: "Confirmed" })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs cursor-pointer"
                        >
                          <CheckCircle size={13} /> Confirm
                        </button>
                      ) : (
                        <Link
                          href={`/${lang}/dashboard/bookings`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs"
                        >
                          <Edit2 size={12} /> Fix in Bookings
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete booking ${b.id} (${b.guestName})?`
                            )
                          ) {
                            deleteBooking(b.id);
                          }
                        }}
                        title="Delete booking"
                        aria-label={`Delete booking ${b.id}`}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl border border-gray-200 hover:border-red-200 transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {pendingRooms.length > 5 && (
            <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50/50 flex justify-end">
              <EmailPaginationBar
                totalItems={pendingRooms.length}
                pageSize={5}
                currentPage={roomsPaged.safePage}
                onPageChange={setRoomPage}
              />
            </div>
          )}
        </div>

        {/* 2. Pending Conference Bookings */}
        <div className="border-2 border-gray-100 hover:border-purple-300 rounded-2xl bg-white flex flex-col overflow-hidden transition-colors shadow-xs">
          <div className="h-1 bg-purple-600" />
          <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-purple-50/30">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-purple-600 text-white shrink-0">
                <Calendar size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-sm text-black truncate">
                  Pending Conference
                </h3>
                <p className="text-[11px] text-gray-500 font-medium">
                  Meetings, events &amp; halls
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-800 border border-purple-200 text-xs font-black shrink-0">
              {pendingEvents.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-gray-100">
            {eventsPaged.items.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <CheckCircle
                  size={28}
                  className="text-emerald-500 mx-auto mb-2"
                />
                <p className="text-xs font-bold text-gray-500">
                  No pending conference bookings
                </p>
              </div>
            ) : (
              eventsPaged.items.map((cb, idx) => (
                <div
                  key={`${cb.id}-${idx}`}
                  className="p-4 hover:bg-purple-50/30 transition-colors space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-black text-sm text-black truncate">
                        {cb.contactName}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 font-medium mt-0.5">
                        <span className="font-mono font-bold text-gray-700">
                          {cb.id}
                        </span>
                        {cb.phone && (
                          <a
                            href={`tel:${cb.phone.replace(/\s+/g, "")}`}
                            className="inline-flex items-center gap-1 hover:text-black hover:underline"
                          >
                            <Phone size={10} /> {cb.phone}
                          </a>
                        )}
                      </div>
                    </div>
                    {cb.amount && cb.amount > 0 ? (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black shrink-0">
                        RWF {cb.amount.toLocaleString()}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black shrink-0">
                        Price Pending
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-600 font-medium bg-gray-50 px-2.5 py-1.5 rounded-xl">
                    <span className="font-bold text-gray-800 truncate max-w-[60%]">
                      {cb.eventType}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                      {cb.date} · <Users size={11} /> {cb.guests}
                    </span>
                  </div>

                  {cb.requirements && (
                    <p
                      className="text-[11px] text-gray-500 italic truncate"
                      title={cb.requirements}
                    >
                      &ldquo;{cb.requirements}&rdquo;
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {onFixEvent ? (
                      <button
                        type="button"
                        onClick={() => onFixEvent(cb)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs cursor-pointer"
                      >
                        <Edit2 size={12} /> Fix Price &amp; Confirm
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateConferenceBooking(cb.id, {
                              status: "Confirmed",
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs cursor-pointer"
                        >
                          <CheckCircle size={13} /> Confirm
                        </button>
                        {(!cb.amount || cb.amount <= 0) && (
                          <Link
                            href={`/${lang}/dashboard/bookings`}
                            className="inline-flex items-center gap-1 px-3 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl font-bold text-xs transition-colors"
                          >
                            <Edit2 size={12} /> Edit
                          </Link>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete event booking ${cb.id} (${cb.contactName})?`
                          )
                        ) {
                          deleteConferenceBooking(cb.id);
                        }
                      }}
                      title="Delete conference booking"
                      aria-label={`Delete conference booking ${cb.id}`}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl border border-gray-200 hover:border-red-200 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {pendingEvents.length > 5 && (
            <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50/50 flex justify-end">
              <EmailPaginationBar
                totalItems={pendingEvents.length}
                pageSize={5}
                currentPage={eventsPaged.safePage}
                onPageChange={setEventPage}
              />
            </div>
          )}
        </div>

        {/* 3. Pending Sauna Bookings */}
        <div className="border-2 border-gray-100 hover:border-amber-300 rounded-2xl bg-white flex flex-col overflow-hidden transition-colors shadow-xs">
          <div className="h-1 bg-amber-500" />
          <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-amber-50/40">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0">
                <Flame size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-sm text-black truncate">
                  Pending Sauna
                </h3>
                <p className="text-[11px] text-gray-500 font-medium">
                  Spa &amp; sauna sessions
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenSaunaDesk && (
                <button
                  type="button"
                  onClick={onOpenSaunaDesk}
                  className="text-[11px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  Desk &rarr;
                </button>
              )}
              <span className="px-2.5 py-1 rounded-lg bg-red-500 text-white text-xs font-black">
                {pendingSauna.length}
              </span>
            </div>
          </div>

          <div className="flex-1 divide-y divide-gray-100">
            {saunaPaged.items.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <CheckCircle
                  size={28}
                  className="text-emerald-500 mx-auto mb-2"
                />
                <p className="text-xs font-bold text-gray-500">
                  No pending sauna bookings
                </p>
              </div>
            ) : (
              saunaPaged.items.map((s, idx) => (
                <div
                  key={`${s.id || "sauna"}-${idx}`}
                  className="p-4 hover:bg-amber-50/30 transition-colors space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-black text-sm text-black truncate">
                          {s.guestName}
                        </p>
                        {s.roomNumber && (
                          <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded shrink-0">
                            {s.roomNumber}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 font-medium mt-0.5">
                        <span className="font-mono font-bold text-gray-700">
                          {s.id}
                        </span>
                        {s.phone && (
                          <a
                            href={`tel:${s.phone.replace(/\s+/g, "")}`}
                            className="inline-flex items-center gap-1 hover:text-black hover:underline"
                          >
                            <Phone size={10} /> {s.phone}
                          </a>
                        )}
                      </div>
                    </div>
                    {s.amount > 0 ? (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black shrink-0">
                        RWF {s.amount.toLocaleString()}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black shrink-0">
                        Price Pending
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-600 font-medium bg-gray-50 px-2.5 py-1.5 rounded-xl">
                    <span className="font-bold text-gray-800 truncate max-w-[55%]">
                      {s.sessionType}
                    </span>
                    <span className="text-[11px] text-gray-500">
                      {s.date} · {s.timeSlot} · {s.guests}p
                    </span>
                  </div>

                  {s.notes && (
                    <p
                      className="text-[11px] text-gray-500 italic truncate"
                      title={s.notes}
                    >
                      &ldquo;{s.notes}&rdquo;
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {onFixSauna ? (
                      <button
                        type="button"
                        onClick={() => onFixSauna(s)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs cursor-pointer"
                      >
                        <Edit2 size={12} /> Fix Price &amp; Confirm
                      </button>
                    ) : s.amount > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateSaunaBooking(s.id, { status: "Confirmed" })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs cursor-pointer"
                      >
                        <CheckCircle size={13} /> Confirm
                      </button>
                    ) : (
                      <Link
                        href={`/${lang}/dashboard/bookings`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-xs"
                      >
                        <Edit2 size={12} /> Fix in Bookings
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete sauna booking ${s.id} (${s.guestName})?`
                          )
                        ) {
                          deleteSaunaBooking(s.id);
                        }
                      }}
                      title="Delete sauna booking"
                      aria-label={`Delete sauna booking ${s.id}`}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl border border-gray-200 hover:border-red-200 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {pendingSauna.length > 5 && (
            <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50/50 flex justify-end">
              <EmailPaginationBar
                totalItems={pendingSauna.length}
                pageSize={5}
                currentPage={saunaPaged.safePage}
                onPageChange={setSaunaPage}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
