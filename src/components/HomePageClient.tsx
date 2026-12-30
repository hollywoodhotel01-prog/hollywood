"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Star,
} from "lucide-react";
import { useHotel } from "@/context/HotelContext";
import { ROOM_CATEGORIES, getCategoryPriceStatus } from "@/lib/roomCategories";

const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

const HERO_SCENES = [
  {
    src: "/evening.webp",
    alt: "Hollywood Hotel twilight architecture in Rwimiyaga, Nyagatare District, Eastern Province, Rwanda",
  },
  {
    src: "/night.webp",
    alt: "Hollywood Hotel illuminated courtyard at night on Kagitumba Road, Nyagatare, Rwanda",
  },
  {
    src: "/hero.webp",
    alt: "Hollywood Hotel sunlit facade and gardens in Eastern Province, Rwanda",
  },
];

interface HomeDict {
  welcome?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  bookSuite?: string;
  planEvent?: string;
  why?: {
    label?: string;
    titleLine1?: string;
    titleLine2?: string;
    description?: string;
    exploreSuites?: string;
  };
  accommodations?: {
    label?: string;
    title?: string;
    description?: string;
  };
  wellnessSection?: {
    title?: string;
    description?: string;
  };
  conferenceSection?: {
    title?: string;
    description?: string;
    explore?: string;
  };
  reviews?: {
    testimonials?: Array<{ quote: string; author: string; role: string }>;
  };
  cta?: {
    title?: string;
    description?: string;
    button?: string;
  };
}

export default function HomePageClient({
  lang,
  dict,
}: {
  lang: string;
  dict: HomeDict;
}) {
  const { roomsData, roomsLoaded } = useHotel();
  const isRw = lang === "rw";

  const [sceneIndex, setSceneIndex] = useState(0);
  const [activeReview, setActiveReview] = useState(0);
  const [activeRoomIndex, setActiveRoomIndex] = useState(0);
  const [showMobileDock, setShowMobileDock] = useState(false);

  // Refs
  const heroRef = useRef<HTMLElement>(null);
  const sanctuaryRef = useRef<HTMLElement>(null);
  const finaleRef = useRef<HTMLElement>(null);
  const roomsScrollRef = useRef<HTMLDivElement>(null);
  const touchStartXRef = useRef<number | null>(null);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroImageY = useTransform(heroScroll, [0, 1], ["0%", "14%"]);
  const heroContentOpacity = useTransform(heroScroll, [0, 0.72], [1, 0]);
  const heroContentY = useTransform(heroScroll, [0, 0.72], [0, 44]);

  const { scrollYProgress: sanctuaryScroll } = useScroll({
    target: sanctuaryRef,
    offset: ["start end", "end start"],
  });
  const insetY = useTransform(sanctuaryScroll, [0, 1], [24, -24]);

  const { scrollYProgress: finaleScroll } = useScroll({
    target: finaleRef,
    offset: ["start end", "end start"],
  });
  const finaleY = useTransform(finaleScroll, [0, 1], ["-8%", "8%"]);

  // Auto-advance hero Day/Dusk/Night cycle
  useEffect(() => {
    const timer = setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % HERO_SCENES.length);
    }, 5600);
    return () => clearInterval(timer);
  }, []);

  // Floating mobile quick-reserve dock visibility (appears after hero, hides near finale CTA)
  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      const finaleTop = finaleRef.current
        ? finaleRef.current.getBoundingClientRect().top
        : Infinity;
      const pastHero = y > 540;
      const beforeFinale = finaleTop > window.innerHeight * 0.88;
      setShowMobileDock(pastHero && beforeFinale);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const testimonials: Array<{ quote: string; author: string; role: string }> =
    dict.reviews?.testimonials || [];

  // Auto-advance testimonial reflections
  useEffect(() => {
    if (testimonials.length <= 1) return;
    const timer = setInterval(() => {
      setActiveReview((prev) => (prev + 1) % testimonials.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [testimonials.length]);

  // Track active suite card during mobile horizontal swipe
  const handleRoomsScroll = () => {
    const container = roomsScrollRef.current;
    if (!container) return;
    const cards = container.querySelectorAll<HTMLElement>("[data-room-card]");
    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let minDistance = Infinity;
    cards.forEach((card, idx) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const distance = Math.abs(containerCenter - cardCenter);
      if (distance < minDistance) {
        minDistance = distance;
        closestIdx = idx;
      }
    });
    if (closestIdx !== activeRoomIndex) {
      setActiveRoomIndex(closestIdx);
    }
  };

  const scrollToRoomCard = (idx: number) => {
    const container = roomsScrollRef.current;
    if (!container) return;
    const cards = container.querySelectorAll<HTMLElement>("[data-room-card]");
    const target = cards[idx];
    if (target) {
      target.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
      setActiveRoomIndex(idx);
    }
  };

  // Touch swipe handlers for mobile Guest Reflections slider
  const handleReviewTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleReviewTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || testimonials.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = touchStartXRef.current - endX;
    if (Math.abs(delta) > 40) {
      setActiveReview((prev) =>
        delta > 0
          ? (prev + 1) % testimonials.length
          : (prev - 1 + testimonials.length) % testimonials.length
      );
    }
    touchStartXRef.current = null;
  };

  const fixedPrices = ROOM_CATEGORIES.map((cat) =>
    !roomsLoaded ? cat.defaultPrice : getCategoryPriceStatus(cat.id, roomsData).price
  ).filter((p): p is number => p !== null && p > 0);
  const startingPrice = fixedPrices.length > 0 ? Math.min(...fixedPrices) : null;

  const experiences = [
    {
      title: isRw ? "Ubusitani" : "Botanical Gardens",
      caption: isRw ? "Aho kuruhukira" : "Outdoor sanctuary",
      image: "/garden.webp",
      alt: "Hollywood Hotel landscaped botanical gardens and wooden swings in Rwimiyaga, Nyagatare",
      href: `/${lang}/facilities`,
      span: "col-span-2 lg:col-span-7 h-[230px] sm:h-[360px] lg:h-[460px]",
      compact: false,
    },
    {
      title: "Hollywood Bar",
      caption: isRw ? "Ibinyobwa" : "Pours & dining",
      image: "/bar.webp",
      alt: "Hollywood Bar illuminated spirits counter and cocktail lounge at Hollywood Hotel Rwanda",
      href: `/${lang}/dining`,
      span: "col-span-1 lg:col-span-5 h-[220px] sm:h-[340px] lg:h-[460px]",
      compact: true,
    },
    {
      title: isRw ? "Sawuna y'Ibiti" : "Cedar Sauna",
      caption: isRw ? "Ubushyuhe" : "Finnish heat",
      image: "/sauna.webp",
      alt: "Hollywood Hotel luxury cedar-wood Finnish sauna in Nyagatare, Eastern Province, Rwanda",
      href: `/${lang}/facilities#sauna`,
      span: "col-span-1 lg:col-span-5 h-[220px] sm:h-[340px] lg:h-[420px]",
      compact: true,
    },
    {
      title: isRw ? "Siporo & Ubuzima" : "Wellness Studio",
      caption: isRw ? "Imyitozo igezweho" : "Fitness & recovery",
      image: "/gym.webp",
      alt: "Hollywood Hotel modern fitness gymnasium and massage chairs in Rwimiyaga, Rwanda",
      href: `/${lang}/facilities`,
      span: "col-span-2 lg:col-span-7 h-[225px] sm:h-[340px] lg:h-[420px]",
      compact: false,
    },
  ];

  const roomHighlights: Record<string, string> = {
    standard: isRw ? "26 m² · Queen" : "26 m² · Queen Bed",
    superior: isRw ? "34 m² · Sky View" : "34 m² · Sky View",
    deluxe: isRw ? "46 m² · Balcony" : "46 m² · Private Balcony",
    "executive-suite": isRw ? "72 m² · VIP Lounge" : "72 m² · VIP Lounge",
    economy: isRw ? "18 m² · Icyumba n'ubwogero" : "18 m² · Room & Bath",
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#FAF8F4] text-[#11110F] overflow-x-clip">
      {/* =====================================================================
          1. FULL-VIEWPORT CINEMATIC HERO — DAY · DUSK · NIGHT ARCHITECTURE
         ===================================================================== */}
      <section
        ref={heroRef}
        aria-label="Hollywood Hotel Showcase"
        className="relative h-[100svh] min-h-[600px] sm:min-h-[680px] max-h-[1040px] flex items-center justify-center overflow-hidden bg-[#0D0D0B]"
      >
        {/* Parallax architectural crossfade backdrop */}
        <motion.div
          style={{ y: heroImageY }}
          className="absolute inset-0 -top-[6%] -bottom-[6%] z-0 pointer-events-none"
        >
          {HERO_SCENES.map((scene, idx) => {
            const isActive = idx === sceneIndex;
            return (
              <motion.div
                key={scene.src}
                initial={false}
                animate={{
                  opacity: isActive ? 1 : 0,
                  scale: isActive ? 1.0 : 1.07,
                }}
                transition={{
                  opacity: { duration: 2.1, ease: "easeInOut" },
                  scale: { duration: 7.5, ease: "easeOut" },
                }}
                className="absolute inset-0"
              >
                <Image
                  src={scene.src}
                  alt={scene.alt}
                  fill
                  preload={idx === 0}
                  loading={idx === 0 ? undefined : "eager"}
                  quality={90}
                  sizes="100vw"
                  className="object-cover object-center"
                />
              </motion.div>
            );
          })}
          {/* Refined editorial gradient veil — keeps architectural warmth vivid */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/58 via-black/28 to-black/72" />
        </motion.div>

        {/* Center Minimalist Title & Two Clean CTAs */}
        <motion.div
          style={{ opacity: heroContentOpacity, y: heroContentY }}
          className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 pt-12 text-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: LUXE_EASE }}
            className="inline-flex items-center gap-3 mb-4 sm:mb-6"
          >
            <span className="w-6 sm:w-8 h-[1px] bg-[#FACC15]/90" />
            <span className="text-[10px] sm:text-xs uppercase tracking-[0.3em] sm:tracking-[0.34em] text-[#FAF8F4]/90 font-medium">
              {dict.welcome || "RWIMIYAGA · RWANDA"}
            </span>
            <span className="w-6 sm:w-8 h-[1px] bg-[#FACC15]/90" />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.95, delay: 0.1, ease: LUXE_EASE }}
            className="font-heading font-normal text-[44px] sm:text-7xl md:text-8xl lg:text-[92px] text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.3)] tracking-[-0.025em] leading-[1.03] mb-4 sm:mb-6"
          >
            Hollywood{" "}
            <span className="italic font-normal text-[#FACC15]">Hotel</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.24, ease: LUXE_EASE }}
            className="text-[15px] sm:text-lg md:text-xl text-[#FAF8F4]/85 font-light tracking-[0.02em] max-w-xs sm:max-w-md mx-auto"
          >
            {dict.heroSubtitle || "Quiet luxury in eastern Rwanda."}
          </motion.p>

          {/* Two Clean Minimalist CTAs (Book & Contact) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.36, ease: LUXE_EASE }}
            className="mt-9 sm:mt-11 flex flex-row items-center justify-center gap-3 sm:gap-4"
          >
            <Link
              href={`/${lang}/book`}
              className="group inline-flex items-center justify-center gap-2 bg-[#FACC15] hover:bg-[#FDE047] text-[#11110F] border-2 border-[#FACC15] px-7 sm:px-9 py-3.5 sm:py-4 rounded-full text-[11px] sm:text-xs uppercase tracking-[0.22em] font-semibold transition-all duration-300 shadow-[0_14px_38px_rgba(250,204,21,0.3)]"
            >
              <span>{dict.bookSuite || "Book Now"}</span>
              <ArrowUpRight
                size={15}
                className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </Link>
            <Link
              href={`/${lang}/contact`}
              className="inline-flex items-center justify-center gap-2 bg-white hover:bg-[#FEFCE8] text-[#11110F] border-2 border-[#FACC15] px-7 sm:px-9 py-3.5 sm:py-4 rounded-full text-[11px] sm:text-xs uppercase tracking-[0.22em] font-semibold transition-all duration-300 shadow-[0_14px_38px_rgba(0,0,0,0.28)]"
            >
              <span>{dict.planEvent || "Contact Us"}</span>
            </Link>
          </motion.div>
        </motion.div>
      </section>

      {/* =====================================================================
          2. THE SANCTUARY — ASYMMETRIC PARALLAX EDITORIAL STORY
         ===================================================================== */}
      <section
        ref={sanctuaryRef}
        id="about"
        aria-label="The Sanctuary"
        className="py-16 sm:py-28 lg:py-40 bg-[#FAF8F4]"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-14 lg:gap-16 items-center">
            {/* Editorial Copy (Minimal — few words) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.7, ease: LUXE_EASE }}
              className="lg:col-span-5 order-2 lg:order-1"
            >
              <span className="inline-block text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-medium mb-3.5 sm:mb-5">
                {dict.why?.label || "The Sanctuary"}
              </span>

              <h2 className="font-heading font-normal text-[34px] sm:text-5xl lg:text-[54px] text-[#11110F] leading-[1.08] tracking-[-0.02em] mb-5 sm:mb-7">
                {dict.why?.titleLine1 || "Where Calm Meets"}
                <br />
                <span className="italic text-[#143326]">
                  {dict.why?.titleLine2 || "Refined Living."}
                </span>
              </h2>

              <p className="text-[#11110F]/65 text-[15px] sm:text-[17px] leading-[1.7] sm:leading-[1.75] font-light max-w-md mb-8 sm:mb-10">
                {dict.why?.description ||
                  "An intimate sanctuary of sunlit suites, lantern-lit courtyards, and effortless Rwandan hospitality."}
              </p>

              {/* Quiet Editorial Metrics */}
              <div className="grid grid-cols-3 gap-4 sm:gap-6 py-6 sm:py-7 border-y border-[#11110F]/10 mb-8 sm:mb-10">
                <div>
                  <span className="font-heading text-2xl sm:text-4xl font-normal text-[#11110F] block">
                    100+
                  </span>
                  <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#11110F]/50 mt-1 block">
                    {isRw ? "Ibyumba" : "Suites"}
                  </span>
                </div>
                <div>
                  <span className="font-heading text-2xl sm:text-4xl font-normal text-[#11110F] block">
                    500+
                  </span>
                  <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#11110F]/50 mt-1 block">
                    {isRw ? "Ibirori" : "Events"}
                  </span>
                </div>
                <div>
                  <span className="font-heading text-2xl sm:text-4xl font-normal text-[#11110F] block">
                    24/7
                  </span>
                  <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#11110F]/50 mt-1 block">
                    {isRw ? "Serivisi" : "Concierge"}
                  </span>
                </div>
              </div>

              <Link
                href={`/${lang}/tour`}
                className="group inline-flex items-center gap-3 text-xs uppercase tracking-[0.24em] font-medium text-[#11110F] hover:text-[#143326] transition-colors py-1"
              >
                <span className="border-b border-[#11110F]/30 group-hover:border-[#143326] pb-1 transition-colors">
                  {dict.why?.exploreSuites || "Discover the hotel"}
                </span>
                <ArrowRight
                  size={15}
                  className="transition-transform duration-300 group-hover:translate-x-1.5"
                />
              </Link>
            </motion.div>

            {/* Dual-Photo Parallax Architectural Composition (visible on mobile & desktop!) */}
            <div className="lg:col-span-7 order-1 lg:order-2 relative pb-10 sm:pb-16 pl-4 sm:pl-10">
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.8, ease: LUXE_EASE }}
                className="relative aspect-[4/3] sm:aspect-[5/4] w-full rounded-[22px] sm:rounded-[28px] overflow-hidden shadow-[0_24px_65px_rgba(17,17,15,0.12)]"
              >
                <Image
                  src="/reception.webp"
                  alt="Hollywood Hotel reception desk and warm welcome lobby in Rwimiyaga, Nyagatare, Rwanda"
                  fill
                  quality={85}
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  className="object-cover hover:scale-[1.03] transition-transform duration-1000 ease-out"
                />
              </motion.div>

              {/* Floating Fountain Inset with Scroll Parallax */}
              <motion.div
                style={{ y: insetY }}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.75, delay: 0.12, ease: LUXE_EASE }}
                className="absolute left-0 bottom-0 w-[38%] sm:w-[42%] max-w-[148px] sm:max-w-none aspect-square rounded-[18px] sm:rounded-[22px] overflow-hidden border-[5px] sm:border-[7px] border-[#FAF8F4] shadow-[0_20px_50px_rgba(17,17,15,0.22)]"
              >
                <Image
                  src="/spring.webp"
                  alt="Hollywood Hotel illuminated courtyard fountain at dusk in Nyagatare, Eastern Province"
                  fill
                  quality={85}
                  sizes="(max-width: 640px) 40vw, 25vw"
                  className="object-cover"
                />
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. SUITES & ROOMS — SIGNATURE EDITORIAL GALLERY CARDS
         ===================================================================== */}
      <section
        aria-label="Suites and Rooms"
        className="py-16 sm:py-28 lg:py-32 bg-white border-y border-[#11110F]/[0.06]"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
          {/* Header */}
          <div className="flex items-end justify-between gap-4 mb-9 sm:mb-16">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.65, ease: LUXE_EASE }}
            >
              <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-medium block mb-2.5 sm:mb-3.5">
                {dict.accommodations?.label || "Accommodations"}
              </span>
              <h2 className="font-heading font-normal text-[34px] sm:text-5xl lg:text-[54px] text-[#11110F] tracking-[-0.02em] leading-[1.06]">
                {dict.accommodations?.title || "Suites & Rooms"}
              </h2>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.65, delay: 0.08, ease: LUXE_EASE }}
              className="shrink-0"
            >
              <Link
                href={`/${lang}/rooms`}
                className="group inline-flex items-center gap-2 text-[11px] sm:text-xs uppercase tracking-[0.2em] font-medium text-[#11110F]/75 hover:text-[#11110F] transition-colors pb-1"
              >
                <span className="border-b border-[#11110F]/25 group-hover:border-[#11110F] pb-0.5 transition-colors">
                  {isRw ? "Byose" : "View all"}
                </span>
                <ArrowRight
                  size={14}
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </Link>
            </motion.div>
          </div>

          {/* 5 Room Category Cards (Interactive snap carousel on mobile, 5-col gallery on desktop) */}
          <div
            ref={roomsScrollRef}
            onScroll={handleRoomsScroll}
            className="flex lg:grid overflow-x-auto lg:overflow-visible snap-x snap-mandatory lg:snap-none gap-4 sm:gap-5 lg:grid-cols-5 pb-2 lg:pb-0 -mx-5 px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0 no-scrollbar scroll-smooth"
          >
            {ROOM_CATEGORIES.map((cat, index) => {
              const priceStatus = getCategoryPriceStatus(cat.id, roomsData);
              const livePrice = !roomsLoaded ? cat.defaultPrice : priceStatus.price;
              const metaLine = roomHighlights[cat.id] || cat.specs.size;

              return (
                <motion.div
                  key={cat.id}
                  data-room-card
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.05 }}
                  transition={{
                    duration: 0.65,
                    delay: index * 0.06,
                    ease: LUXE_EASE,
                  }}
                  className="w-[78vw] max-w-[300px] sm:w-[320px] lg:w-auto lg:max-w-none shrink-0 snap-center"
                >
                  <Link
                    href={`/${lang}/book?room=${encodeURIComponent(cat.name)}`}
                    className="group relative block aspect-[4/5] lg:aspect-[3/4] rounded-[22px] sm:rounded-[24px] overflow-hidden bg-[#161513] shadow-[0_14px_38px_rgba(17,17,15,0.08)] hover:shadow-[0_28px_65px_rgba(17,17,15,0.18)] transition-all duration-500 hover:-translate-y-1.5"
                  >
                    <Image
                      src={cat.image}
                      alt={`${cat.name} at Hollywood Hotel, Nyagatare, Eastern Province, Rwanda`}
                      fill
                      quality={85}
                      sizes="(max-width: 768px) 80vw, (max-width: 1200px) 45vw, 25vw"
                      className="object-cover transition-transform duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07]"
                    />

                    {/* Subtle lower luminance scrim — upper 65% of photo stays pure & bright */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/84 via-black/18 to-transparent transition-opacity duration-500" />

                    {/* Top-right whisper-quiet frosted rate pill */}
                    <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 px-3.5 py-1.5 rounded-full bg-[#11110F]/72 backdrop-blur-md border border-white/20 text-[#FAF8F4] shadow-sm">
                      <span className="text-[11px] font-medium tracking-[0.06em]">
                        {livePrice !== null
                          ? `RWF ${livePrice.toLocaleString()}`
                          : isRw
                          ? "Baza kuri Reception"
                          : "Contact Reception"}
                      </span>
                    </div>

                    {/* Bottom minimalist typography */}
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-3">
                      <div>
                        <span className="text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.22em] text-[#E6BC63] font-medium block mb-1">
                          {metaLine}
                        </span>
                        <h3 className="font-heading text-2xl sm:text-[26px] font-normal text-white leading-tight">
                          {cat.name}
                        </h3>
                      </div>

                      <span className="w-10 h-10 rounded-full border border-white/30 bg-white/10 backdrop-blur-sm text-white flex items-center justify-center shrink-0 transition-all duration-400 group-hover:bg-[#E6BC63] group-hover:border-[#E6BC63] group-hover:text-[#11110F]">
                        <ArrowUpRight
                          size={16}
                          className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>

          {/* Mobile Interactive Carousel Controls & Indicators */}
          <div className="flex lg:hidden items-center justify-between mt-6">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-medium tracking-[0.2em] text-[#11110F]/55 tabular-nums">
                0{activeRoomIndex + 1} / 0{ROOM_CATEGORIES.length}
              </span>
              <div className="flex items-center gap-1.5">
                {ROOM_CATEGORIES.map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-label={`View ${cat.name}`}
                    onClick={() => scrollToRoomCard(idx)}
                    className={`h-[2.5px] rounded-full transition-all duration-300 cursor-pointer ${
                      idx === activeRoomIndex
                        ? "w-7 bg-[#11110F]"
                        : "w-2.5 bg-[#11110F]/20"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous suite"
                onClick={() =>
                  scrollToRoomCard(
                    (activeRoomIndex - 1 + ROOM_CATEGORIES.length) %
                      ROOM_CATEGORIES.length
                  )
                }
                className="w-9 h-9 rounded-full border border-[#11110F]/15 active:border-[#11110F] text-[#11110F]/75 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Next suite"
                onClick={() =>
                  scrollToRoomCard((activeRoomIndex + 1) % ROOM_CATEGORIES.length)
                }
                className="w-9 h-9 rounded-full border border-[#11110F]/15 active:border-[#11110F] text-[#11110F]/75 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. CURATED EXPERIENCES — 1-2-1 MOBILE & ASYMMETRIC DESKTOP BENTO
         ===================================================================== */}
      <section
        aria-label="Experiences and Amenities"
        className="py-16 sm:py-28 lg:py-36 bg-[#11110F] text-[#FAF8F4] relative overflow-hidden"
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[54rem] h-[20rem] bg-[#D4A441]/[0.07] blur-[140px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 relative z-10">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-10 sm:mb-16">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.65, ease: LUXE_EASE }}
            >
              <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#E6BC63] font-medium block mb-2.5 sm:mb-3.5">
                {isRw ? "Ibikorwaremezo" : "The Experience"}
              </span>
              <h2 className="font-heading font-normal text-[34px] sm:text-5xl lg:text-[56px] text-[#FAF8F4] tracking-[-0.02em] leading-[1.06]">
                {dict.wellnessSection?.title || "Crafted to Linger."}
              </h2>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.65, delay: 0.08, ease: LUXE_EASE }}
              className="text-white/55 text-sm sm:text-base font-light max-w-xs"
            >
              {dict.wellnessSection?.description ||
                "Gardens, curated pours, cedar heat, and quiet movement."}
            </motion.p>
          </div>

          {/* 4-Photo Editorial Bento: 1-2-1 Magazine Grid on Mobile, 7/5 + 5/7 on Desktop */}
          <div className="grid grid-cols-2 lg:grid-cols-12 gap-3.5 sm:gap-5 lg:gap-6">
            {experiences.map((exp, idx) => (
              <motion.div
                key={exp.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{
                  duration: 0.65,
                  delay: idx * 0.05,
                  ease: LUXE_EASE,
                }}
                className={exp.span}
              >
                <Link
                  href={exp.href}
                  className="group relative block w-full h-full rounded-[20px] sm:rounded-[26px] overflow-hidden bg-[#1A1916] border border-white/[0.08]"
                >
                  <Image
                    src={exp.image}
                    alt={exp.alt}
                    fill
                    quality={85}
                    sizes={
                      exp.compact
                        ? "(max-width: 1024px) 50vw, 42vw"
                        : "(max-width: 1024px) 100vw, 58vw"
                    }
                    className="object-cover transition-transform duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/84 via-black/20 to-transparent" />

                  {/* Mobile top-right floating arrow for compact 2-up cards so bottom text gets 100% width */}
                  {exp.compact && (
                    <span className="sm:hidden absolute top-3 right-3 w-8 h-8 rounded-full border border-white/25 bg-black/30 backdrop-blur-md text-white flex items-center justify-center">
                      <ArrowUpRight size={14} />
                    </span>
                  )}

                  <div
                    className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 sm:gap-4 ${
                      exp.compact ? "p-3.5 sm:p-7 lg:p-8" : "p-5 sm:p-7 lg:p-8"
                    }`}
                  >
                    <div className="min-w-0">
                      <span
                        className={`uppercase text-[#E6BC63] font-medium block mb-1 ${
                          exp.compact
                            ? "text-[9px] sm:text-[11px] tracking-[0.15em] sm:tracking-[0.22em]"
                            : "text-[10px] sm:text-[11px] tracking-[0.2em] sm:tracking-[0.22em]"
                        }`}
                      >
                        {exp.caption}
                      </span>
                      <h3
                        className={`font-heading font-normal text-white leading-tight ${
                          exp.compact
                            ? "text-[18px] sm:text-2xl lg:text-3xl"
                            : "text-2xl sm:text-3xl"
                        }`}
                      >
                        {exp.title}
                      </h3>
                    </div>

                    <span
                      className={`rounded-full border border-white/25 bg-white/10 backdrop-blur-md text-white items-center justify-center shrink-0 transition-all duration-400 group-hover:bg-[#E6BC63] group-hover:border-[#E6BC63] group-hover:text-[#11110F] ${
                        exp.compact
                          ? "hidden sm:flex sm:w-11 sm:h-11"
                          : "flex w-9 h-9 sm:w-11 sm:h-11"
                      }`}
                    >
                      <ArrowUpRight
                        size={16}
                        className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. GRAND GATHERINGS — WEDDING MARQUEE & EXECUTIVE CONFERENCE HALL
         ===================================================================== */}
      <section
        aria-label="Weddings and Conferences"
        className="py-16 sm:py-28 lg:py-36 bg-[#FAF8F4]"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.65, ease: LUXE_EASE }}
            className="text-center max-w-xl mx-auto mb-10 sm:mb-16"
          >
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-medium block mb-2.5 sm:mb-3.5">
              {isRw ? "Ibirori & Inama" : "Celebrations & Summits"}
            </span>
            <h2 className="font-heading font-normal text-[34px] sm:text-5xl lg:text-[54px] text-[#11110F] tracking-[-0.02em] leading-[1.06] mb-3 sm:mb-4">
              {dict.conferenceSection?.title || "Grand Gatherings"}
            </h2>
            <p className="text-[#11110F]/60 text-[15px] sm:text-base font-light">
              {dict.conferenceSection?.description ||
                "Weddings under the stars. Summits without distraction."}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
            {/* Venue 1: Garden Wedding Marquee */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.65, ease: LUXE_EASE }}
            >
              <Link href={`/${lang}/conference`} className="group block">
                <div className="relative aspect-[16/10] w-full rounded-[22px] sm:rounded-[26px] overflow-hidden bg-[#EAE5DB] mb-4 sm:mb-6 shadow-[0_16px_45px_rgba(17,17,15,0.08)]">
                  <Image
                    src="/weed.webp"
                    alt="Hollywood Hotel outdoor garden wedding and celebration marquee tent in Rwimiyaga, Nyagatare"
                    fill
                    quality={85}
                    sizes="(max-width: 1024px) 100vw, 48vw"
                    className="object-cover transition-transform duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                  />
                </div>
                <div className="flex items-center sm:items-end justify-between gap-4 px-0.5 sm:px-1">
                  <div className="min-w-0">
                    <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#9A7426] font-medium block mb-1 sm:mb-1.5">
                      {isRw ? "500+ Abashyitsi · Ubukwe" : "500+ Guests · Weddings"}
                    </span>
                    <h3 className="font-heading text-[23px] sm:text-3xl font-normal text-[#11110F] group-hover:text-[#143326] transition-colors leading-snug">
                      {isRw ? "Ihema ry'Ubusitani" : "The Garden Marquee"}
                    </h3>
                  </div>

                  {/* Mobile circular arrow, Desktop text CTA */}
                  <span className="sm:hidden w-10 h-10 rounded-full border border-[#11110F]/15 text-[#11110F] flex items-center justify-center shrink-0">
                    <ArrowUpRight size={16} />
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-medium text-[#11110F]/70 group-hover:text-[#11110F] pb-1 border-b border-transparent group-hover:border-[#11110F] transition-all shrink-0">
                    <span>{dict.conferenceSection?.explore || "Inquire"}</span>
                    <ArrowRight
                      size={14}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </span>
                </div>
              </Link>
            </motion.div>

            {/* Venue 2: Executive Conference Hall */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.65, delay: 0.08, ease: LUXE_EASE }}
            >
              <Link href={`/${lang}/conference`} className="group block">
                <div className="relative aspect-[16/10] w-full rounded-[22px] sm:rounded-[26px] overflow-hidden bg-[#EAE5DB] mb-4 sm:mb-6 shadow-[0_16px_45px_rgba(17,17,15,0.08)]">
                  <Image
                    src="/salle.webp"
                    alt="Hollywood Hotel executive indoor conference hall in Nyagatare, Eastern Province, Rwanda"
                    fill
                    quality={85}
                    sizes="(max-width: 1024px) 100vw, 48vw"
                    className="object-cover transition-transform duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                  />
                </div>
                <div className="flex items-center sm:items-end justify-between gap-4 px-0.5 sm:px-1">
                  <div className="min-w-0">
                    <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#9A7426] font-medium block mb-1 sm:mb-1.5">
                      {isRw ? "150+ Abashyitsi · Inama" : "150+ Guests · Summits"}
                    </span>
                    <h3 className="font-heading text-[23px] sm:text-3xl font-normal text-[#11110F] group-hover:text-[#143326] transition-colors leading-snug">
                      {isRw ? "Salle y'Inama" : "Executive Conference Hall"}
                    </h3>
                  </div>

                  {/* Mobile circular arrow, Desktop text CTA */}
                  <span className="sm:hidden w-10 h-10 rounded-full border border-[#11110F]/15 text-[#11110F] flex items-center justify-center shrink-0">
                    <ArrowUpRight size={16} />
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-medium text-[#11110F]/70 group-hover:text-[#11110F] pb-1 border-b border-transparent group-hover:border-[#11110F] transition-all shrink-0">
                    <span>{dict.conferenceSection?.explore || "Inquire"}</span>
                    <ArrowRight
                      size={14}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </span>
                </div>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. GUEST REFLECTIONS — TOUCH-SWIPEABLE EDITORIAL SLIDER
         ===================================================================== */}
      {testimonials.length > 0 && (
        <section
          aria-label="Guest Reflections"
          onTouchStart={handleReviewTouchStart}
          onTouchEnd={handleReviewTouchEnd}
          className="py-16 sm:py-28 lg:py-32 bg-[#F2EDE4] border-t border-[#11110F]/[0.06]"
        >
          <div className="max-w-4xl mx-auto px-5 sm:px-8 text-center">
            <div className="flex items-center justify-center gap-1.5 mb-6 sm:mb-8">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  size={13}
                  className="fill-[#C99B3B] text-[#C99B3B]"
                />
              ))}
            </div>

            <div className="min-h-[170px] sm:min-h-[175px] flex items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.blockquote
                  key={activeReview}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.5, ease: LUXE_EASE }}
                  className="space-y-6 sm:space-y-7"
                >
                  <p className="font-heading italic font-normal text-[21px] sm:text-3xl md:text-[34px] text-[#11110F] leading-[1.45]">
                    &ldquo;{testimonials[activeReview]?.quote}&rdquo;
                  </p>
                  <footer className="flex flex-col items-center gap-1">
                    <cite className="not-italic text-sm font-medium tracking-[0.06em] text-[#11110F]">
                      {testimonials[activeReview]?.author}
                    </cite>
                    <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#11110F]/45">
                      {testimonials[activeReview]?.role}
                    </span>
                  </footer>
                </motion.blockquote>
              </AnimatePresence>
            </div>

            {/* Minimal Controls (44px tap targets) */}
            <div className="flex items-center justify-center gap-5 mt-8 sm:mt-10">
              <button
                type="button"
                aria-label="Previous review"
                onClick={() =>
                  setActiveReview(
                    (prev) => (prev - 1 + testimonials.length) % testimonials.length
                  )
                }
                className="w-11 h-11 rounded-full border border-[#11110F]/15 hover:border-[#11110F] text-[#11110F]/70 hover:text-[#11110F] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex items-center gap-2">
                {testimonials.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Review ${i + 1}`}
                    onClick={() => setActiveReview(i)}
                    className={`h-[2.5px] rounded-full transition-all duration-500 cursor-pointer ${
                      i === activeReview
                        ? "w-8 bg-[#11110F]"
                        : "w-3 bg-[#11110F]/20 hover:bg-[#11110F]/45"
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                aria-label="Next review"
                onClick={() =>
                  setActiveReview((prev) => (prev + 1) % testimonials.length)
                }
                className="w-11 h-11 rounded-full border border-[#11110F]/15 hover:border-[#11110F] text-[#11110F]/70 hover:text-[#11110F] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          7. ARCHITECTURAL FINALE CTA — FULL-BLEED RESERVATION INVITATION
         ===================================================================== */}
      <section
        ref={finaleRef}
        aria-label="Reservations"
        className="relative py-24 sm:py-36 lg:py-44 overflow-hidden bg-[#0D0D0B]"
      >
        <motion.div
          style={{ y: finaleY }}
          className="absolute inset-0 -top-[10%] -bottom-[10%] z-0 pointer-events-none"
        >
          <Image
            src="/front.webp"
            alt="Hollywood Hotel golden hour facade on Kagitumba Road, Rwimiyaga, Nyagatare, Rwanda"
            fill
            quality={85}
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/72 via-black/58 to-black/84" />
        </motion.div>

        <div className="relative z-10 max-w-3xl mx-auto px-5 sm:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.75, ease: LUXE_EASE }}
          >
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.32em] text-[#E6BC63] font-medium block mb-4 sm:mb-5">
              {isRw ? "Kwiyandikisha" : "Reservations"}
            </span>
            <h2 className="font-heading font-normal text-4xl sm:text-6xl lg:text-[68px] text-[#FAF8F4] tracking-[-0.02em] leading-[1.06] mb-4 sm:mb-5">
              {dict.cta?.title || "Your Stay Awaits."}
            </h2>
            <p className="text-white/70 text-sm sm:text-base font-light tracking-[0.06em] mb-9 sm:mb-11">
              {dict.cta?.description || "Kagitumba Road · Rwimiyaga, Rwanda"}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4 max-w-xs sm:max-w-none mx-auto">
              <Link
                href={`/${lang}/book`}
                className="group inline-flex items-center justify-center gap-2.5 bg-[#FAF8F4] hover:bg-[#E6BC63] text-[#11110F] px-9 py-4 rounded-full text-xs uppercase tracking-[0.22em] font-semibold transition-all duration-300 w-full sm:w-auto"
              >
                <span>{dict.cta?.button || "Reserve a Suite"}</span>
                <ArrowUpRight
                  size={15}
                  className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>

              <a
                href="https://wa.me/250788876479"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/25 text-[#FAF8F4] px-8 py-4 rounded-full text-xs uppercase tracking-[0.22em] font-medium transition-all duration-300 w-full sm:w-auto"
              >
                <span>WhatsApp</span>
                <ArrowUpRight size={15} />
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          MOBILE FLOATING THUMB-FRIENDLY RESERVE DOCK (md:hidden)
         ===================================================================== */}
      <AnimatePresence>
        {showMobileDock && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.35, ease: LUXE_EASE }}
            className="md:hidden fixed bottom-4 inset-x-4 z-40 max-w-sm mx-auto print:hidden"
          >
            <div className="flex items-center justify-between gap-3 rounded-full pl-5 pr-2 py-2 bg-[#11110F]/88 backdrop-blur-xl border border-white/15 shadow-[0_18px_45px_rgba(0,0,0,0.42)]">
              <div className="leading-tight">
                {startingPrice !== null ? (
                  <>
                    <span className="text-[9px] uppercase tracking-[0.22em] text-[#E6BC63] block">
                      {isRw ? "Kuva kuri" : "From"}
                    </span>
                    <span className="text-xs font-medium text-[#FAF8F4] tracking-[0.04em]">
                      RWF {startingPrice.toLocaleString()}{" "}
                      <span className="text-white/50 font-light">
                        {isRw ? "/ ijoro" : "/ night"}
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-medium text-[#FAF8F4] tracking-[0.04em]">
                    {isRw ? "Baza kuri Reception" : "Contact Reception"}
                  </span>
                )}
              </div>

              <Link
                href={`/${lang}/book`}
                className="inline-flex items-center gap-1.5 bg-[#E6BC63] active:bg-[#FAF8F4] text-[#11110F] px-5 py-2.5 rounded-full text-[11px] uppercase tracking-[0.2em] font-semibold transition-colors shrink-0"
              >
                <span>{dict.bookSuite || "Reserve"}</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
