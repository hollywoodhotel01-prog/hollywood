"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "next/navigation";
import {
  Wifi,
  Tv,
  Mic,
  CheckCircle2,
  Sparkles,
  Wind,
  AlertCircle,
  Heart,
  PartyPopper,
  Users,
  Music,
  Utensils,
  Calendar,
  Tent,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  Building2,
  Check,
  ChevronDown,
  MapPin,
  Clock,
  Coffee,
  GlassWater,
  BedDouble,
  Phone,
  Layers,
} from "lucide-react";
import { useHotel, ConferenceBooking } from "@/context/HotelContext";

const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

const VENUE_TENT = "Big Wedding & Party Tent (Outdoor Marquee)";
const VENUE_HALL = "Indoor Executive Conference Hall";
const VENUE_BOTH = "Combined Venue (Hall + Garden Tent)";

const INITIAL_FORM = {
  contactName: "",
  phone: "",
  venue: VENUE_TENT,
  eventType: "Wedding Reception & Ceremony",
  guests: "",
  date: "",
  paymentMethod: "Mobile Money",
  requirements: "",
};

const HERO_SCENES = [
  {
    id: "marquee",
    src: "/weed.webp",
    labelEn: "Garden Marquee",
    labelRw: "Ihema ry'Ubusitani",
    capacityEn: "500+ Guests",
    capacityRw: "Abashyitsi 500+",
    alt: "Hollywood Hotel Grand Outdoor Wedding & Celebration Marquee Tent in Rwimiyaga, Nyagatare",
  },
  {
    id: "hall",
    src: "/salle.webp",
    labelEn: "Conference Hall",
    labelRw: "Salle y'Inama",
    capacityEn: "150+ Delegates",
    capacityRw: "Abantu 150+",
    alt: "Hollywood Hotel Executive Indoor Conference Hall in Eastern Province, Rwanda",
  },
];

export default function ConferencePage() {
  const params = useParams();
  const lang = (params?.lang as string) || "en";
  const isRw = lang === "rw";

  const { addConferenceBooking } = useHotel();
  const [formStatus, setFormStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState<ConferenceBooking | null>(null);
  const [confirmedVenue, setConfirmedVenue] = useState<string>("");
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [heroScene, setHeroScene] = useState(0);

  const formRef = useRef<HTMLDivElement>(null);
  const venuesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroScene((prev) => (prev + 1) % HERO_SCENES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  const today = new Date().toISOString().split("T")[0];

  const handleSelectVenue = (venueName: string, eventTypeHint?: string) => {
    setFormData((prev) => ({
      ...prev,
      venue: venueName,
      eventType: eventTypeHint || prev.eventType,
    }));
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollToVenues = () => {
    if (venuesRef.current) {
      venuesRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleAddRequirementTag = (tag: string) => {
    setFormData((prev) => {
      const current = prev.requirements.trim();
      if (current.toLowerCase().includes(tag.toLowerCase())) return prev;
      return {
        ...prev,
        requirements: current ? `${current}, ${tag}` : tag,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormStatus("submitting");
    setErrorMessage("");
    try {
      const guests = parseInt(formData.guests, 10) || 0;
      const venuePrefix = formData.venue ? `[Venue: ${formData.venue}]` : "";
      const fullRequirements = [venuePrefix, formData.requirements.trim()]
        .filter(Boolean)
        .join(" ");

      const saved = await addConferenceBooking({
        contactName: formData.contactName.trim(),
        phone: formData.phone.trim(),
        eventType: `${formData.eventType} · ${formData.venue.split(" (")[0]}`,
        guests,
        date: formData.date,
        paymentMethod: formData.paymentMethod || "Mobile Money",
        paymentStatus: "Not Yet Paid",
        requirements: fullRequirements,
      });

      setConfirmedVenue(formData.venue);
      setConfirmedBooking(saved);
      setFormData(INITIAL_FORM);
      setFormStatus("success");
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not submit your booking request. Please try again.";
      setErrorMessage(message);
      setFormStatus("error");
    }
  };

  const inputClass =
    "w-full px-4 py-3.5 rounded-xl border border-[#11110F]/15 bg-[#FAF8F4] text-[#11110F] placeholder:text-[#11110F]/35 focus:bg-white focus:border-[#D4A441] focus:ring-2 focus:ring-[#D4A441]/15 outline-none transition-all text-sm font-medium";

  const tentFeatures = [
    {
      icon: Heart,
      label: isRw ? "Ubukwe & Kwiyakira k'Abageni" : "Weddings, Receptions & Bridal Suites",
    },
    {
      icon: PartyPopper,
      label: isRw ? "Isabukuru & Ibirori by'Umuryango" : "Milestone Galas & Private Parties",
    },
    {
      icon: Sparkles,
      label: isRw ? "Umutako & Amatara ya Fairy Lights" : "Canopy Draping & Ambient Lighting",
    },
    {
      icon: Users,
      label: isRw ? "Ubushobozi bw'Abashyitsi 500+" : "Expansive 500+ Guest Capacity",
    },
    {
      icon: Music,
      label: isRw ? "Urubyiniro, DJ & Ibyuma by'Amajwi" : "Concert Sound, DJ Booth & Staging",
    },
    {
      icon: Utensils,
      label: isRw ? "Amafunguro y'Akarusho & Catering" : "Bespoke Banqueting & Full Catering",
    },
  ];

  const hallFeatures = [
    {
      icon: Tv,
      label: isRw ? "Smart Screens 4K & Porojegiteri" : "4K Smart Displays & Projection",
    },
    {
      icon: Wifi,
      label: isRw ? "Interineti Yihuta ya Fiber Wi-Fi" : "Dedicated Enterprise Fiber Wi-Fi",
    },
    {
      icon: Mic,
      label: isRw ? "Amajwi Akeye & Mikoro za Wireless" : "Studio Acoustics & Wireless Mics",
    },
    {
      icon: Wind,
      label: isRw ? "A/C yo Gukonjesha & Intebe Nziza" : "Full Climate Control & Ergonomics",
    },
    {
      icon: Building2,
      label: isRw ? "Inama z'Ubucuruzi & Amahugurwa" : "Executive Summits & Workshops",
    },
    {
      icon: ShieldCheck,
      label: isRw ? "Umutekano 24/7 & Parikingi Nini" : "24/7 Security & Private Parking",
    },
  ];

  const seatingLayouts = [
    {
      name: isRw ? "Banquet (Ameza y'Ubukwe)" : "Banquet Rounds",
      capacity: "500+",
      venue: isRw ? "Ihema ry'Ubusitani" : "Garden Marquee",
      desc: isRw ? "Ibirori by'ubukwe & amafunguro" : "Weddings, galas & formal dining",
    },
    {
      name: isRw ? "Theater (Inama Rusange)" : "Theater Style",
      capacity: "150+",
      venue: isRw ? "Salle y'Inama" : "Conference Hall",
      desc: isRw ? "Ibiganiro & inama z'ubuyobozi" : "Keynotes, summits & launches",
    },
    {
      name: isRw ? "U-Shape (Inama z'Ubuyobozi)" : "Executive U-Shape",
      capacity: "60",
      venue: isRw ? "Salle y'Inama" : "Conference Hall",
      desc: isRw ? "Inama z'abayobozi & ibiganiro" : "Board retreats & roundtables",
    },
    {
      name: isRw ? "Classroom (Amahugurwa)" : "Classroom Setup",
      capacity: "100",
      venue: isRw ? "Salle y'Inama" : "Conference Hall",
      desc: isRw ? "Amahugurwa & semineri" : "Training workshops & seminars",
    },
  ];

  const hospitalityPillars = [
    {
      image: "/coffee.webp",
      eyebrow: isRw ? "Amafunguro & Ibinyobwa" : "Culinary & Catering",
      title: isRw ? "Amafunguro y'Ibirori & Coffee Breaks" : "Bespoke Banquets & Breaks",
      desc: isRw
        ? "Amasahani y'ubukwe, buffet zihariye, n'ibyo kunywa by'inama biteguwe n'abatetsi b'inzobere."
        : "Tailored multi-course wedding buffets, artisanal tea & coffee breaks, and plated VIP dinners crafted in-house.",
      icon: Coffee,
    },
    {
      image: "/bar.webp",
      eyebrow: isRw ? "Kwiyakira & Umuziki" : "Cocktails & Entertainment",
      title: isRw ? "Hollywood Bar & Urubyiniro" : "After-Party & Lounge",
      desc: isRw
        ? "Ibinyobwa byiza, cocktail ziteguye neza, n'umuziki wa live cyangwa DJ mu ijoro ry'ibirori."
        : "Seamless transition from ceremony or summit to handcrafted cocktails, curated playlists, and private VIP lounge service.",
      icon: GlassWater,
    },
    {
      image: "/lux.webp",
      eyebrow: isRw ? "Icumbi ry'Abashyitsi" : "Guest Accommodations",
      title: isRw ? "Ibyumba by'Abageni & Abashyitsi" : "Preferential Room Blocks",
      desc: isRw
        ? "Ibyumba byiza byo kuraramo by'abageni, imiryango, n'abitabiriye inama hamwe na parikingi irinzwe."
        : "Dedicated bridal suites and preferential group rates for wedding guests and visiting corporate delegations.",
      icon: BedDouble,
    },
  ];

  const quickTags = isRw
    ? [
        "Umutako & Fairy Lights",
        "Amafunguro (Buffet)",
        "DJ & Ibyuma by'Amajwi",
        "Porojegiteri & Mikoro",
        "Coffee Break",
        "Ibyumba by'Abashyitsi",
      ]
    : [
        "Fairy Lights & Décor",
        "Full Buffet Catering",
        "DJ & Sound System",
        "4K Projector & Mics",
        "Executive Coffee Breaks",
        "Guest Room Block",
      ];

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#11110F] selection:bg-[#D4A441] selection:text-[#11110F]">
      {/* =====================================================================
          1. CINEMATIC EDITORIAL HERO
         ===================================================================== */}
      <section className="relative pt-16 sm:pt-20 min-h-[82vh] sm:min-h-[88vh] flex flex-col justify-between bg-[#11110F] text-[#FAF8F4] overflow-hidden">
        {/* Background Scene Photography */}
        <div className="absolute inset-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={HERO_SCENES[heroScene].id}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.2, ease: LUXE_EASE }}
              className="absolute inset-0"
            >
              <Image
                src={HERO_SCENES[heroScene].src}
                alt={HERO_SCENES[heroScene].alt}
                fill
                quality={88}
                sizes="100vw"
                className="object-cover object-center"
                priority
              />
            </motion.div>
          </AnimatePresence>
          {/* Editorial Vignette & Readability Scrim */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#11110F]/75 via-[#11110F]/50 to-[#11110F]/95" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#11110F]/70 via-transparent to-[#11110F]/45" />
        </div>

        {/* Hero Main Content */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 lg:px-10 pt-14 sm:pt-20 pb-10 my-auto">
          <div className="max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, ease: LUXE_EASE }}
              className="inline-flex items-center gap-3 mb-5 sm:mb-6"
            >
              <span className="w-7 h-[1px] bg-[#E6BC63]" />
              <span className="text-[10px] sm:text-xs uppercase tracking-[0.28em] text-[#E6BC63] font-medium">
                {isRw
                  ? "Hollywood Hotel Rwimiyaga · Ibirori n'Inama"
                  : "Hollywood Hotel Rwimiyaga · Events & Venues"}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.08, ease: LUXE_EASE }}
              className="font-heading font-normal text-[40px] sm:text-6xl lg:text-[72px] text-[#FAF8F4] tracking-[-0.025em] leading-[1.04] mb-5 sm:mb-6"
            >
              {isRw ? (
                <>
                  Inama, Ubukwe n&apos;Ibirori{" "}
                  <span className="italic text-[#F2D58B]">By&apos;Akataraboneka</span>
                </>
              ) : (
                <>
                  Weddings, Summits &amp;{" "}
                  <span className="italic text-[#F2D58B]">Grand</span> Gatherings
                </>
              )}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.16, ease: LUXE_EASE }}
              className="text-white/75 text-[15px] sm:text-lg lg:text-[19px] font-light max-w-2xl leading-relaxed mb-8 sm:mb-10"
            >
              {isRw
                ? "Uhereye ku bukwe bw'inzozi mu ihema rinini ry'ubusitani kugera ku nama zikomeye z'ubuyobozi muri salle igezweho — duhuza ubwiza, ikoranabuhanga n'ubwakirizi bwo ku rwego rwo hejuru."
                : "From candlelit garden weddings beneath our 500-guest high-peak marquee to distraction-free executive summits in our climate-controlled conference hall — crafted with Eastern Rwanda's finest hospitality."}
            </motion.p>

            {/* Hero Actions */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.24, ease: LUXE_EASE }}
              className="flex flex-wrap items-center gap-3.5 sm:gap-4"
            >
              <button
                type="button"
                onClick={() => handleSelectVenue(VENUE_TENT, "Wedding Reception & Ceremony")}
                className="inline-flex items-center gap-2.5 bg-[#E6BC63] hover:bg-[#F2D58B] text-[#11110F] px-7 py-4 rounded-full text-xs uppercase tracking-[0.2em] font-semibold transition-all duration-300 shadow-[0_12px_32px_rgba(212,164,65,0.3)] cursor-pointer group"
              >
                <span>{isRw ? "Fata Umwanya W'Ibirori" : "Reserve a Venue"}</span>
                <ArrowRight
                  size={15}
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </button>

              <button
                type="button"
                onClick={scrollToVenues}
                className="inline-flex items-center gap-2.5 bg-white/10 hover:bg-white/18 backdrop-blur-md border border-white/25 text-[#FAF8F4] px-7 py-4 rounded-full text-xs uppercase tracking-[0.2em] font-medium transition-all duration-300 cursor-pointer"
              >
                <span>{isRw ? "Reba Ahantu Hacu" : "Explore Venues"}</span>
              </button>
            </motion.div>
          </div>
        </div>

        {/* Bottom Hero Bar: Specs Strip + Scene Switcher */}
        <div className="relative z-10 border-t border-white/10 bg-[#11110F]/65 backdrop-blur-xl">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            {/* Key Venue Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8">
              <div>
                <span className="font-heading text-xl sm:text-2xl text-[#F2D58B] block leading-none mb-1">
                  500+
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-white/60">
                  {isRw ? "Ihema ry'Ubusitani" : "Garden Marquee"}
                </span>
              </div>
              <div className="sm:border-l sm:border-white/10 sm:pl-6">
                <span className="font-heading text-xl sm:text-2xl text-[#F2D58B] block leading-none mb-1">
                  150+
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-white/60">
                  {isRw ? "Salle y'Inama" : "Conference Hall"}
                </span>
              </div>
              <div className="sm:border-l sm:border-white/10 sm:pl-6">
                <span className="font-heading text-xl sm:text-2xl text-[#F2D58B] block leading-none mb-1">
                  4K &amp; Fiber
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-white/60">
                  {isRw ? "Ikoranabuhanga" : "A/V & Connectivity"}
                </span>
              </div>
              <div className="sm:border-l sm:border-white/10 sm:pl-6">
                <span className="font-heading text-xl sm:text-2xl text-[#F2D58B] block leading-none mb-1">
                  Full-Service
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-white/60">
                  {isRw ? "Catering & Umutako" : "Catering & Décor"}
                </span>
              </div>
            </div>

            {/* Interactive Scene Switcher */}
            <div className="flex items-center gap-2 self-start lg:self-auto">
              {HERO_SCENES.map((scene, idx) => (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => setHeroScene(idx)}
                  className={`px-3.5 py-2 rounded-full text-[11px] uppercase tracking-[0.16em] font-medium transition-all duration-300 cursor-pointer flex items-center gap-2 ${
                    heroScene === idx
                      ? "bg-[#FAF8F4] text-[#11110F]"
                      : "bg-white/8 text-white/70 hover:bg-white/15 hover:text-white border border-white/12"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      heroScene === idx ? "bg-[#D4A441]" : "bg-white/40"
                    }`}
                  />
                  <span>{isRw ? scene.labelRw : scene.labelEn}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. SIGNATURE VENUES SHOWCASE
         ===================================================================== */}
      <section
        ref={venuesRef}
        id="venues"
        className="py-16 sm:py-24 lg:py-32 bg-[#FAF8F4] scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14 sm:mb-20">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.7, ease: LUXE_EASE }}
              className="max-w-2xl"
            >
              <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-medium block mb-3">
                {isRw ? "Ahantu Hacu H'Ibirori" : "Signature Venues"}
              </span>
              <h2 className="font-heading font-normal text-[34px] sm:text-5xl lg:text-[54px] text-[#11110F] tracking-[-0.02em] leading-[1.06]">
                {isRw
                  ? "Ahantu Habiri Hahambaye, Ibirori Bitibagirana."
                  : "Two Iconic Spaces, Tailored to Every Occasion."}
              </h2>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.7, delay: 0.08, ease: LUXE_EASE }}
              className="text-[#11110F]/60 text-sm sm:text-base font-light max-w-sm leading-relaxed"
            >
              {isRw
                ? "Hitamo ihema rinini ry'ubusitani, salle y'inama igezweho, cyangwa ubuhuze byombi ku birori bikomeye."
                : "Choose our sunlit garden marquee, our acoustic executive hall, or reserve both spaces together for seamless multi-part events."}
            </motion.p>
          </div>

          <div className="space-y-12 sm:space-y-16 lg:space-y-24">
            {/* ===================== VENUE 01: GARDEN MARQUEE ===================== */}
            <motion.article
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.08 }}
              transition={{ duration: 0.75, ease: LUXE_EASE }}
              className="bg-white rounded-[26px] sm:rounded-[34px] p-5 sm:p-8 lg:p-12 border border-[#11110F]/[0.08] shadow-[0_20px_60px_rgba(17,17,15,0.05)]"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                {/* Clean Photography Column */}
                <div className="lg:col-span-6">
                  <div className="relative aspect-[16/11] sm:aspect-[4/3] w-full rounded-[20px] sm:rounded-[26px] overflow-hidden bg-[#EAE5DB] group">
                    <Image
                      src="/weed.webp"
                      alt="Hollywood Hotel Big Wedding & Party Marquee Tent"
                      fill
                      quality={88}
                      sizes="(max-width: 1024px) 100vw, 48vw"
                      className="object-cover object-center transition-transform duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                    />
                  </div>
                </div>

                {/* Details Column */}
                <div className="lg:col-span-6 flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-3.5">
                    <span className="text-[11px] uppercase tracking-[0.24em] text-[#9A7426] font-semibold">
                      01 · {isRw ? "Ihema ry'Ubusitani" : "Outdoor Garden Marquee"}
                    </span>
                  </div>

                  <h3 className="font-heading font-normal text-3xl sm:text-4xl lg:text-[42px] text-[#11110F] tracking-[-0.02em] leading-[1.1] mb-4">
                    {isRw
                      ? "Ihema Rinini ry'Ubukwe n'Ibirori"
                      : "The Grand Wedding & Party Marquee"}
                  </h3>

                  {/* Editorial Specs Strip */}
                  <div className="grid grid-cols-3 gap-3 py-4 mb-5 border-y border-[#11110F]/10">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                        {isRw ? "Ubushobozi" : "Capacity"}
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-[#11110F]">
                        500+ {isRw ? "Abashyitsi" : "Guests"}
                      </span>
                    </div>
                    <div className="border-l border-[#11110F]/10 pl-3">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                        {isRw ? "Aho Riherereye" : "Setting"}
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-[#11110F]">
                        {isRw ? "Ubusitani Bwiza" : "Manicured Lawn"}
                      </span>
                    </div>
                    <div className="border-l border-[#11110F]/10 pl-3">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                        {isRw ? "Bikwiye" : "Best For"}
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-[#11110F]">
                        {isRw ? "Ubukwe & Galas" : "Weddings & Galas"}
                      </span>
                    </div>
                  </div>

                  <p className="text-[#11110F]/65 text-sm sm:text-base leading-relaxed font-light mb-6">
                    {isRw
                      ? "Iri hema rinini riri mu busitani bwiza bwa Hollywood Hotel ryubatswe by'umwihariko ku bukwe bw'akataraboneka, kwiyakira k'abageni, isabukuru y'amavuko, n'ibirori by'imiryango. Rifite umutako mwiza w'imyenda, amatara ya fairy lights, inzira y'abageni irabagirana, n'umwanya uhagije wo kubyina no gufata amafunguro."
                      : "Set upon our manicured green lawns, our high-peak garden marquee is crafted for fairytale weddings, joyful receptions, milestone birthdays, and evening galas. Complete with an illuminated ceremonial aisle, draped ceiling canopy, warm fairy lights, and generous room for dining and dancing."}
                  </p>

                  {/* Feature Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-7">
                    {tentFeatures.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF8F4] border border-[#11110F]/[0.06]"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#F2EDE4] text-[#9A7426] flex items-center justify-center shrink-0">
                          <item.icon size={15} strokeWidth={1.8} />
                        </div>
                        <span className="text-xs sm:text-[13px] font-medium text-[#11110F]/85 leading-snug">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => handleSelectVenue(VENUE_TENT, "Wedding Reception & Ceremony")}
                      className="inline-flex items-center gap-2.5 bg-[#11110F] hover:bg-[#143326] text-[#FAF8F4] px-7 py-3.5 rounded-full text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-300 shadow-sm cursor-pointer group"
                    >
                      <span>{isRw ? "Fata Iri Hema" : "Reserve the Marquee"}</span>
                      <ArrowRight
                        size={14}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </button>
                    <span className="text-xs text-[#11110F]/55 flex items-center gap-1.5 font-medium">
                      <Check size={14} className="text-[#143326]" />
                      {isRw ? "Inzira y'abageni & amatara birimo" : "Draped aisle & lighting available"}
                    </span>
                  </div>
                </div>
              </div>
            </motion.article>

            {/* ===================== VENUE 02: CONFERENCE HALL ===================== */}
            <motion.article
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.08 }}
              transition={{ duration: 0.75, ease: LUXE_EASE }}
              className="bg-white rounded-[26px] sm:rounded-[34px] p-5 sm:p-8 lg:p-12 border border-[#11110F]/[0.08] shadow-[0_20px_60px_rgba(17,17,15,0.05)]"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                {/* Details Column */}
                <div className="lg:col-span-6 order-2 lg:order-1 flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-3.5">
                    <span className="text-[11px] uppercase tracking-[0.24em] text-[#9A7426] font-semibold">
                      02 · {isRw ? "Salle y'Inama Igezweho" : "Indoor Executive Hall"}
                    </span>
                  </div>

                  <h3 className="font-heading font-normal text-3xl sm:text-4xl lg:text-[42px] text-[#11110F] tracking-[-0.02em] leading-[1.1] mb-4">
                    {isRw
                      ? "Salle y'Inama n'Amahugurwa"
                      : "Executive Conference & Summit Hall"}
                  </h3>

                  {/* Editorial Specs Strip */}
                  <div className="grid grid-cols-3 gap-3 py-4 mb-5 border-y border-[#11110F]/10">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                        {isRw ? "Ubushobozi" : "Capacity"}
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-[#11110F]">
                        150+ {isRw ? "Abantu" : "Delegates"}
                      </span>
                    </div>
                    <div className="border-l border-[#11110F]/10 pl-3">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                        {isRw ? "Interineti" : "Connectivity"}
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-[#11110F]">
                        {isRw ? "Fiber Yihuta" : "Enterprise Fiber"}
                      </span>
                    </div>
                    <div className="border-l border-[#11110F]/10 pl-3">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#11110F]/45 block mb-0.5">
                        {isRw ? "Imiterere" : "Layouts"}
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-[#11110F]">
                        {isRw ? "U-Shape / Theater" : "Flexible Modular"}
                      </span>
                    </div>
                  </div>

                  <p className="text-[#11110F]/65 text-sm sm:text-base leading-relaxed font-light mb-6">
                    {isRw
                      ? "Icyumba kigezweho cy'inama zikomeye z'ubucuruzi, amahugurwa, inama z'ubuyobozi, n'ibiganiro by'ubumenyi. Cyateguwe mu buryo butuma abitabira bakora mu ituze, gifite A/C, interineti ya fiber yihuta, ibyuma bifata amajwi n'amashusho, n'intebe ziteguye neza."
                      : "A quiet, climate-controlled corporate sanctuary engineered for high-focus conferences, government summits, NGO retreats, board meetings, and training workshops. Outfitted with 4K presentation displays, crisp wireless audio, high-speed fiber internet, and adaptable seating."}
                  </p>

                  {/* Feature Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-7">
                    {hallFeatures.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF8F4] border border-[#11110F]/[0.06]"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#F2EDE4] text-[#11110F] flex items-center justify-center shrink-0">
                          <item.icon size={15} strokeWidth={1.8} />
                        </div>
                        <span className="text-xs sm:text-[13px] font-medium text-[#11110F]/85 leading-snug">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => handleSelectVenue(VENUE_HALL, "Corporate Conference / Meeting")}
                      className="inline-flex items-center gap-2.5 bg-[#11110F] hover:bg-[#143326] text-[#FAF8F4] px-7 py-3.5 rounded-full text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-300 shadow-sm cursor-pointer group"
                    >
                      <span>{isRw ? "Fata Salle y'Inama" : "Reserve Conference Hall"}</span>
                      <ArrowRight
                        size={14}
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      />
                    </button>
                    <span className="text-xs text-[#11110F]/55 flex items-center gap-1.5 font-medium">
                      <Check size={14} className="text-[#143326]" />
                      {isRw ? "Porojegiteri & Fiber Wi-Fi birimo" : "4K displays & Fiber Wi-Fi included"}
                    </span>
                  </div>
                </div>

                {/* Clean Photography Column */}
                <div className="lg:col-span-6 order-1 lg:order-2">
                  <div className="relative aspect-[16/11] sm:aspect-[4/3] w-full rounded-[20px] sm:rounded-[26px] overflow-hidden bg-[#EAE5DB] group">
                    <Image
                      src="/salle.webp"
                      alt="Hollywood Hotel Modern Conference Hall"
                      fill
                      quality={88}
                      sizes="(max-width: 1024px) 100vw, 48vw"
                      className="object-cover object-center transition-transform duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                    />
                  </div>
                </div>
              </div>
            </motion.article>

            {/* ===================== COMBINED ESTATE BUYOUT BANNER ===================== */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.7, ease: LUXE_EASE }}
              className="relative rounded-[26px] sm:rounded-[32px] bg-[#11110F] text-[#FAF8F4] p-7 sm:p-10 lg:p-12 overflow-hidden border border-white/10"
            >
              <div className="absolute -top-20 right-0 w-96 h-96 bg-[#D4A441]/12 blur-[120px] rounded-full pointer-events-none" />
              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[#E6BC63] font-medium mb-3">
                    <Sparkles size={13} />
                    <span>{isRw ? "Ibirori Bihambaye · 650+ Abashyitsi" : "Combined Venue Buyout · 650+ Guests"}</span>
                  </div>
                  <h3 className="font-heading font-normal text-2xl sm:text-3xl lg:text-[36px] text-[#FAF8F4] tracking-[-0.015em] leading-snug mb-2.5">
                    {isRw
                      ? "Huza Salle y'Inama n'Ihema ry'Ubusitani"
                      : "Reserve Both the Conference Hall & Garden Marquee"}
                  </h3>
                  <p className="text-white/65 text-sm sm:text-base font-light leading-relaxed">
                    {isRw
                      ? "Bikwiye cyane ku bukwe bukomeye (gusaba no kwiyakira), inama z'igihugu zikurikirwa n'igitaramo, cyangwa iminsi mikuru y'ibigo."
                      : "Ideal for multi-stage weddings, national conferences with evening banquet receptions, or corporate retreats requiring breakout and celebration spaces."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectVenue(VENUE_BOTH, "Banquet & Dinner Reception")}
                  className="inline-flex items-center justify-center gap-2.5 bg-[#E6BC63] hover:bg-[#F2D58B] text-[#11110F] px-7 py-4 rounded-full text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-300 shrink-0 cursor-pointer group self-start lg:self-center"
                >
                  <span>{isRw ? "Saba Ahantu Hombi" : "Inquire for Both Spaces"}</span>
                  <ArrowUpRight
                    size={15}
                    className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. SEATING CONFIGURATIONS & FULL-SERVICE HOSPITALITY (OBSIDIAN)
         ===================================================================== */}
      <section className="py-16 sm:py-24 lg:py-32 bg-[#11110F] text-[#FAF8F4] relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[54rem] h-[20rem] bg-[#D4A441]/[0.07] blur-[140px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 relative z-10">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-16">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.7, ease: LUXE_EASE }}
            >
              <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#E6BC63] font-medium block mb-3">
                {isRw ? "Serivisi Zuzuye z'Ibirori" : "End-to-End Event Hospitality"}
              </span>
              <h2 className="font-heading font-normal text-[34px] sm:text-5xl lg:text-[52px] text-[#FAF8F4] tracking-[-0.02em] leading-[1.06]">
                {isRw ? "Buri Kantu Gateguwe Neza." : "Every Detail, Seamlessly Orchestrated."}
              </h2>
            </motion.div>
            <p className="text-white/55 text-sm sm:text-base font-light max-w-sm leading-relaxed">
              {isRw
                ? "Kuva ku mafunguro n'ibinyobwa kugera ku macumbi y'abashyitsi n'uburyo bwo kwicara, ikipe yacu ibikurikirana byose."
                : "Our culinary, technical, and hospitality teams work as one so you can host effortlessly."}
            </p>
          </div>

          {/* 3 Editorial Hospitality Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mb-16 sm:mb-20">
            {hospitalityPillars.map((pillar, idx) => (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.65, delay: idx * 0.08, ease: LUXE_EASE }}
                className="group rounded-[24px] bg-[#1A1916] border border-white/[0.08] overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#24221E]">
                  <Image
                    src={pillar.image}
                    alt={pillar.title}
                    fill
                    quality={84}
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1A1916] via-transparent to-transparent opacity-70" />
                </div>
                <div className="p-6 sm:p-7 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[#E6BC63] font-medium mb-2.5">
                    <pillar.icon size={13} />
                    <span>{pillar.eyebrow}</span>
                  </div>
                  <h3 className="font-heading font-normal text-2xl text-[#FAF8F4] mb-2.5 leading-snug">
                    {pillar.title}
                  </h3>
                  <p className="text-white/60 text-sm font-light leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Seating & Floorplan Configurations Strip */}
          <div className="rounded-[24px] bg-white/[0.03] border border-white/[0.08] p-6 sm:p-8 lg:p-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7 pb-5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Layers size={16} className="text-[#E6BC63]" />
                <span className="text-xs uppercase tracking-[0.24em] text-[#E6BC63] font-medium">
                  {isRw ? "Uburyo bwo Gutegura Intebe n'Ameza" : "Flexible Seating & Floorplan Configurations"}
                </span>
              </div>
              <span className="text-xs text-white/45">
                {isRw ? "Bitegurwa ukurikije umubare w'abashyitsi" : "Custom configured to your guest count"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {seatingLayouts.map((layout) => (
                <div
                  key={layout.name}
                  className="p-5 rounded-2xl bg-white/[0.03] border border-white/[0.06] hover:border-[#E6BC63]/35 transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <span className="font-heading text-2xl text-[#F2D58B]">{layout.capacity}</span>
                    <span className="text-[10px] uppercase tracking-[0.16em] text-white/45">
                      {layout.venue}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-[#FAF8F4] mb-1">{layout.name}</h4>
                  <p className="text-xs text-white/55 font-light">{layout.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. EVENT CONCIERGE & RESERVATION FORM
         ===================================================================== */}
      <section
        ref={formRef}
        id="booking-form"
        className="py-16 sm:py-24 lg:py-32 bg-[#FAF8F4] scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Sidebar: Concierge Guidance */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.7, ease: LUXE_EASE }}
              className="lg:col-span-4 lg:sticky lg:top-28 space-y-8"
            >
              <div>
                <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-medium block mb-3">
                  {isRw ? "Saba Umwanya W'Ibirori" : "Event Concierge"}
                </span>
                <h2 className="font-heading font-normal text-3xl sm:text-4xl lg:text-[42px] text-[#11110F] tracking-[-0.02em] leading-[1.08] mb-4">
                  {isRw
                    ? "Tangira Gutegura Igikorwa Cyawe"
                    : "Begin Planning Your Gathering"}
                </h2>
                <p className="text-[#11110F]/65 text-sm sm:text-base font-light leading-relaxed">
                  {isRw
                    ? "Uzuza iyi fomu maze umuhuzabikorwa wacu w'ibirori aguhamagare vuba agufashe guhitamo ibikoresho, amafunguro n'igiciro cyiza."
                    : "Share your preferred date, space, and vision. Our dedicated event coordinators will respond promptly with a tailored proposal."}
                </p>
              </div>

              {/* 3-Step Process */}
              <div className="rounded-2xl bg-[#F2EDE4]/80 border border-[#11110F]/[0.07] p-6 space-y-5">
                <span className="text-[10px] uppercase tracking-[0.24em] text-[#9A7426] font-semibold block">
                  {isRw ? "Uko Bigenda" : "How It Works"}
                </span>
                {[
                  {
                    step: "01",
                    title: isRw ? "Ohereza Ubusabe" : "Submit Your Request",
                    text: isRw
                      ? "Hitamo ahantu, itariki, n'umubare w'abashyitsi."
                      : "Choose your venue, preferred date, and guest count.",
                  },
                  {
                    step: "02",
                    title: isRw ? "Ibiganiro n'Igiciro" : "Tailored Consultation",
                    text: isRw
                      ? "Ikipe yacu iraguhamagara mukemeranya kuri catering na décor."
                      : "We confirm availability and customize menus, seating, and A/V.",
                  },
                  {
                    step: "03",
                    title: isRw ? "Ibirori Binoze" : "Flawless Execution",
                    text: isRw
                      ? "Tugutegurira byose ku munsi w'ibirori nta mpungenge."
                      : "Arrive to a perfectly styled venue ready for your guests.",
                  },
                ].map((item) => (
                  <div key={item.step} className="flex items-start gap-3.5">
                    <span className="font-heading text-lg text-[#9A7426] leading-none mt-0.5 shrink-0">
                      {item.step}
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-[#11110F] mb-0.5">{item.title}</h4>
                      <p className="text-xs text-[#11110F]/60 font-light leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Direct Info Card */}
              <div className="rounded-2xl bg-white border border-[#11110F]/[0.08] p-6 space-y-3.5 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin size={16} className="text-[#9A7426] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#11110F] block">
                      Hollywood Hotel · Rwimiyaga
                    </span>
                    <span className="text-xs text-[#11110F]/60">
                      Kagitumba Road, Nyagatare District, Eastern Province
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 pt-2 border-t border-[#11110F]/[0.06]">
                  <Clock size={16} className="text-[#9A7426] shrink-0" />
                  <span className="text-xs text-[#11110F]/70">
                    {isRw
                      ? "Gusura ahantu biremewe buri munsi: 8:00 AM – 6:00 PM"
                      : "Site tours available daily: 8:00 AM – 6:00 PM"}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#11110F]/[0.06]">
                  <Link
                    href={`/${lang}/contact`}
                    className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] font-semibold text-[#11110F] hover:text-[#9A7426] transition-colors"
                  >
                    <Phone size={13} />
                    <span>{isRw ? "Vugana n'Ubuyobozi" : "Speak with our team"}</span>
                    <ArrowUpRight size={13} />
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Right Main Card: Interactive Reservation Form */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.08 }}
              transition={{ duration: 0.75, ease: LUXE_EASE }}
              className="lg:col-span-8"
            >
              <div className="bg-white rounded-[26px] sm:rounded-[34px] p-6 sm:p-10 lg:p-12 shadow-[0_24px_70px_rgba(17,17,15,0.06)] border border-[#11110F]/[0.08] relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#11110F] via-[#D4A441] to-[#143326]" />

                {formStatus === "success" ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.45, ease: LUXE_EASE }}
                    className="py-4 text-center"
                  >
                    <div className="w-16 h-16 rounded-full bg-[#143326]/10 text-[#143326] flex items-center justify-center mx-auto mb-5">
                      <CheckCircle2 size={34} strokeWidth={1.8} />
                    </div>
                    <span className="text-[10px] uppercase tracking-[0.26em] text-[#9A7426] font-semibold block mb-2">
                      {isRw ? "Byanditswe Neza" : "Inquiry Confirmed"}
                    </span>
                    <h3 className="font-heading font-normal text-3xl sm:text-4xl text-[#11110F] mb-3">
                      {isRw ? "Ubusabe Bwakiriwe Neza!" : "Reservation Request Received"}
                    </h3>
                    <p className="text-[#11110F]/65 text-sm sm:text-base font-light max-w-lg mx-auto mb-8">
                      {isRw
                        ? "Ubusabe bwanyu bwo gufata umwanya bwanditswe neza muri sisitemu. Ikipe yacu irabahamagara vuba cyane ngo musoze gahunda."
                        : "Your event inquiry has been logged with our hospitality desk. An event coordinator will contact you shortly to finalize details."}
                    </p>

                    {confirmedBooking && (
                      <div className="bg-[#FAF8F4] rounded-2xl p-6 sm:p-7 mb-8 text-left border border-[#11110F]/10 space-y-3.5 text-sm">
                        <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[#11110F]/10 pb-3.5">
                          <span className="text-[11px] uppercase tracking-[0.2em] text-[#11110F]/50 font-semibold">
                            Reference ID
                          </span>
                          <span className="font-mono font-semibold text-[#11110F] bg-[#E6BC63]/30 px-3 py-1 rounded-full text-xs">
                            {confirmedBooking.id}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 py-0.5">
                          <span className="text-[#11110F]/55">Selected Venue</span>
                          <span className="font-semibold text-[#11110F] text-right">
                            {confirmedVenue || confirmedBooking.eventType}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 py-0.5">
                          <span className="text-[#11110F]/55">Contact Person</span>
                          <span className="font-semibold text-[#11110F]">
                            {confirmedBooking.contactName}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 py-0.5">
                          <span className="text-[#11110F]/55">Phone Number</span>
                          <span className="font-semibold text-[#11110F]">
                            {confirmedBooking.phone}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 py-0.5">
                          <span className="text-[#11110F]/55">Event Details</span>
                          <span className="font-semibold text-[#11110F] text-right">
                            {confirmedBooking.eventType}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 py-0.5">
                          <span className="text-[#11110F]/55">Date &amp; Guests</span>
                          <span className="font-semibold text-[#11110F]">
                            {confirmedBooking.date} · {confirmedBooking.guests} guests
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 py-0.5">
                          <span className="text-[#11110F]/55">Payment Preference</span>
                          <span className="font-semibold text-[#11110F]">
                            {confirmedBooking.paymentMethod || "Mobile Money"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center pt-3 border-t border-[#11110F]/10">
                          <span className="text-[#11110F]/55">Status</span>
                          <span className="text-[11px] uppercase tracking-[0.16em] font-semibold px-3 py-1 rounded-full bg-[#E6BC63]/25 text-[#8A6922]">
                            {confirmedBooking.status || "Pending"}
                          </span>
                        </div>
                        {confirmedBooking.requirements && (
                          <div className="pt-3 border-t border-[#11110F]/10 text-xs text-[#11110F]/70">
                            <span className="font-semibold text-[#11110F] block mb-1.5">
                              Requirements &amp; Setup Notes:
                            </span>
                            <p className="italic bg-white p-3 rounded-xl border border-[#11110F]/[0.06]">
                              {confirmedBooking.requirements}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setConfirmedBooking(null);
                        setFormStatus("idle");
                      }}
                      className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#11110F] hover:bg-[#143326] text-[#FAF8F4] rounded-full text-xs uppercase tracking-[0.2em] font-semibold transition-all cursor-pointer"
                    >
                      {isRw ? "Tegura Ikindi Gikorwa" : "Submit Another Request"}
                    </button>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-7">
                    <div className="pb-5 border-b border-[#11110F]/[0.08]">
                      <h3 className="font-heading font-normal text-2xl sm:text-3xl text-[#11110F]">
                        {isRw ? "Fomu yo Gusaba Umwanya" : "Venue Reservation Inquiry"}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#11110F]/55 font-light mt-1">
                        {isRw
                          ? "Uzuza amakuru y'ingenzi y'igikorwa cyawe hepfo."
                          : "Fields marked with * are required to prepare your quotation."}
                      </p>
                    </div>

                    {formStatus === "error" && (
                      <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center gap-2.5">
                        <AlertCircle size={18} className="shrink-0" />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    {/* Step 1: Venue Selector Cards */}
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.2em] font-semibold text-[#11110F]/70 mb-3">
                        {isRw ? "Hitamo Ahantu Wifuza *" : "Select Preferred Venue *"}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          {
                            id: VENUE_TENT,
                            title: isRw ? "Ihema ry'Ubukwe" : "Garden Marquee",
                            sub: isRw ? "Abashyitsi 500+" : "Up to 500+ Guests",
                            icon: Tent,
                          },
                          {
                            id: VENUE_HALL,
                            title: isRw ? "Salle y'Inama" : "Conference Hall",
                            sub: isRw ? "Abantu 150+" : "Up to 150+ Delegates",
                            icon: Building2,
                          },
                          {
                            id: VENUE_BOTH,
                            title: isRw ? "Ahantu Hombi" : "Combined Spaces",
                            sub: isRw ? "Hall + Garden Tent" : "650+ Mega Events",
                            icon: Sparkles,
                          },
                        ].map((item) => {
                          const isSelected = formData.venue === item.id;
                          const Icon = item.icon;
                          return (
                            <button
                              type="button"
                              key={item.id}
                              onClick={() => setFormData({ ...formData, venue: item.id })}
                              className={`p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer relative ${
                                isSelected
                                  ? "border-[#11110F] bg-[#11110F] text-[#FAF8F4] shadow-[0_12px_28px_rgba(17,17,15,0.14)]"
                                  : "border-[#11110F]/12 bg-[#FAF8F4] text-[#11110F] hover:border-[#D4A441]/60 hover:bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between mb-3">
                                <div
                                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                                    isSelected
                                      ? "bg-[#E6BC63] text-[#11110F]"
                                      : "bg-white text-[#11110F]/75 border border-[#11110F]/10"
                                  }`}
                                >
                                  <Icon size={17} strokeWidth={1.8} />
                                </div>
                                {isSelected && (
                                  <span className="w-5 h-5 rounded-full bg-[#E6BC63]/20 text-[#E6BC63] flex items-center justify-center">
                                    <Check size={12} strokeWidth={2.5} />
                                  </span>
                                )}
                              </div>
                              <span className="font-semibold text-sm block leading-snug">
                                {item.title}
                              </span>
                              <span
                                className={`text-[11px] block mt-0.5 ${
                                  isSelected ? "text-white/65" : "text-[#11110F]/50"
                                }`}
                              >
                                {item.sub}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Step 2: Contact Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-[#11110F]/70 mb-2">
                          {isRw ? "Amazina Yombi *" : "Full Name *"}
                        </label>
                        <input
                          required
                          type="text"
                          placeholder="e.g. Jean-Paul Habimana"
                          value={formData.contactName}
                          onChange={(e) =>
                            setFormData({ ...formData, contactName: e.target.value })
                          }
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-[#11110F]/70 mb-2">
                          {isRw ? "Nimero ya Telefone *" : "Phone Number *"}
                        </label>
                        <input
                          required
                          type="tel"
                          placeholder="+250 78... / +250 72..."
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {/* Step 3: Event Type & Guest Count */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-[#11110F]/70 mb-2">
                          {isRw ? "Ubwoko bw'Ibirori *" : "Event Type *"}
                        </label>
                        <div className="relative">
                          <select
                            required
                            value={formData.eventType}
                            onChange={(e) =>
                              setFormData({ ...formData, eventType: e.target.value })
                            }
                            className={`${inputClass} appearance-none pr-10 cursor-pointer`}
                          >
                            <option value="Wedding Reception & Ceremony">
                              Wedding Reception &amp; Ceremony
                            </option>
                            <option value="Birthday & Celebration Party">
                              Birthday &amp; Celebration Party
                            </option>
                            <option value="Anniversary / Family Gala">
                              Anniversary / Family Gala
                            </option>
                            <option value="Corporate Conference / Meeting">
                              Corporate Conference / Meeting
                            </option>
                            <option value="Training / Workshop Seminar">
                              Training / Workshop Seminar
                            </option>
                            <option value="Banquet & Dinner Reception">
                              Banquet &amp; Dinner Reception
                            </option>
                            <option value="Other Social Event">Other Social Event</option>
                          </select>
                          <ChevronDown
                            size={16}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#11110F]/45 pointer-events-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-[#11110F]/70 mb-2">
                          {isRw ? "Umubare w'Abashyitsi *" : "Estimated Guests *"}
                        </label>
                        <input
                          required
                          type="number"
                          min="1"
                          max="800"
                          placeholder="e.g. 200 (up to 650+)"
                          value={formData.guests}
                          onChange={(e) => setFormData({ ...formData, guests: e.target.value })}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {/* Step 4: Date & Payment Method */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-[#11110F]/70 mb-2">
                          {isRw ? "Itariki y'Ibirori *" : "Preferred Event Date *"}
                        </label>
                        <div className="relative">
                          <input
                            required
                            type="date"
                            min={today}
                            value={formData.date}
                            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-[#11110F]/70 mb-2">
                          {isRw ? "Uburyo bwo Kwishyura" : "Preferred Payment Method"}
                        </label>
                        <div className="relative">
                          <select
                            value={formData.paymentMethod}
                            onChange={(e) =>
                              setFormData({ ...formData, paymentMethod: e.target.value })
                            }
                            className={`${inputClass} appearance-none pr-10 cursor-pointer`}
                          >
                            <option value="Mobile Money">Mobile Money (MTN MoMo / Airtel)</option>
                            <option value="Cash">Cash on Arrival</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="Credit / Debit Card">Credit / Debit Card</option>
                          </select>
                          <ChevronDown
                            size={16}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#11110F]/45 pointer-events-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Step 5: Requirements + Quick Add Chips */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-[11px] uppercase tracking-[0.18em] font-semibold text-[#11110F]/70">
                          {isRw
                            ? "Ibyo Wifuza By'Umwihariko"
                            : "Special Requirements & Setup Notes"}
                        </label>
                        <span className="text-[11px] text-[#11110F]/40">
                          {isRw ? "Biteganywa" : "Optional"}
                        </span>
                      </div>

                      {/* Quick-add requirement tags */}
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {quickTags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleAddRequirementTag(tag)}
                            className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#F2EDE4] hover:bg-[#E6BC63]/35 text-[#11110F]/75 hover:text-[#11110F] transition-colors cursor-pointer"
                          >
                            + {tag}
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={3}
                        placeholder={
                          isRw
                            ? "Umutako w'abageni, amatara ya fairy lights, urubyiniro na DJ, porojegiteri, mikoro, amafunguro n'ibinyobwa..."
                            : "Tell us about your ceremony aisle, seating layout, catering preferences, A/V setup, or guest accommodation needs..."
                        }
                        value={formData.requirements}
                        onChange={(e) =>
                          setFormData({ ...formData, requirements: e.target.value })
                        }
                        className={`${inputClass} resize-none`}
                      />
                    </div>

                    {/* Submit */}
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={formStatus === "submitting"}
                        className="w-full bg-[#11110F] hover:bg-[#143326] text-[#FAF8F4] py-4 px-8 rounded-full text-xs uppercase tracking-[0.22em] font-semibold transition-all duration-300 shadow-[0_14px_34px_rgba(17,17,15,0.18)] disabled:opacity-60 flex justify-center items-center gap-2.5 group cursor-pointer"
                      >
                        {formStatus === "submitting" ? (
                          <span className="w-5 h-5 border-2 border-[#FAF8F4] border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <Calendar size={15} className="text-[#E6BC63]" />
                            <span>
                              {isRw
                                ? "Ohereza Ubusabe bwo Gufata Umwanya"
                                : "Submit Venue Reservation Request"}
                            </span>
                            <ArrowRight
                              size={15}
                              className="transition-transform duration-300 group-hover:translate-x-1"
                            />
                          </>
                        )}
                      </button>
                      <p className="text-center text-[11px] text-[#11110F]/45 mt-3">
                        {isRw
                          ? "Nta mafaranga asabwa ubu — ikipe yacu izabanza kwemeza umwanya n'ibiciro."
                          : "No immediate payment required — our team confirms availability & custom pricing first."}
                      </p>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}
