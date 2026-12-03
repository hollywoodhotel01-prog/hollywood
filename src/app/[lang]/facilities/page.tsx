"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Flame,
  Wifi,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  Clock,
} from "lucide-react";
import SaunaBookingWidget from "@/components/SaunaBookingWidget";

const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

export default function FacilitiesPage() {
  const params = useParams();
  const lang = (params?.lang as string) || "en";
  const isRw = lang === "rw";

  const facilities = [
    {
      eyebrow: isRw ? "Imyitozo · Buri Munsi" : "Open Daily · Modern Equipment",
      title: isRw ? "Siporo & Gym" : "Wellness Studio",
      subtitle: isRw
        ? "Imashini zigezweho n'intebe za massage mu mutuzo."
        : "Cardio, strength training, and zero-gravity massage recovery.",
      image: "/gym.webp",
      alt: "Hollywood Hotel modern fitness studio and massage chairs in Rwimiyaga, Nyagatare",
    },
    {
      eyebrow: isRw ? "Ubusitani · Hanze" : "Outdoor Sanctuary · Sunlit Lawns",
      title: isRw ? "Ubusitani" : "Botanical Gardens",
      subtitle: isRw
        ? "Inzuri zitoshye n'ibicucu byo kuruhukiramo."
        : "Shaded garden swings, manicured pathways, and fresh air.",
      image: "/garden.webp",
      alt: "Hollywood Hotel landscaped botanical gardens in Eastern Province, Rwanda",
    },
    {
      eyebrow: isRw ? "24/7 · Ubuntu" : "24/7 · Complimentary & Monitored",
      title: isRw ? "Parikingi Yizewe" : "Private Parking",
      subtitle: isRw
        ? "Parikingi nini irinzwe amasaha 24 ku bashyitsi bose."
        : "Spacious, paved on-site bays with round-the-clock security.",
      image: "/parking.webp",
      alt: "Hollywood Hotel secure 24/7 private parking in Rwimiyaga, Rwanda",
    },
  ];

  return (
    <div className="pt-20 min-h-screen bg-[#FAF8F4] text-[#11110F]">
      {/* Minimal Editorial Header */}
      <section className="py-16 sm:py-24 px-5 sm:px-8 border-b border-[#11110F]/[0.06]">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: LUXE_EASE }}
          >
            <span className="text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-medium block mb-4">
              {isRw ? "Kuruhuka & Ibikorwaremezo" : "Wellness & Amenities"}
            </span>
            <h1 className="font-heading font-normal text-4xl sm:text-6xl lg:text-[64px] text-[#11110F] tracking-[-0.02em] leading-[1.06] mb-5">
              {isRw ? "Ibikorwaremezo" : "Facilities"}{" "}
              <span className="italic text-[#143326]">&amp; Sauna</span>
            </h1>
            <p className="text-[#11110F]/60 text-base sm:text-lg font-light max-w-lg mx-auto mb-8">
              {isRw
                ? "Cedar sauna, gym igezweho, ubusitani n'umutekano wuzuye."
                : "Cedar heat, quiet movement, sunlit gardens, and effortless care."}
            </p>

            <a
              href="#sauna"
              className="inline-flex items-center gap-2.5 bg-[#11110F] hover:bg-[#143326] text-[#FAF8F4] px-7 py-3.5 rounded-full text-xs uppercase tracking-[0.22em] font-medium transition-colors"
            >
              <Flame size={14} className="text-[#E6BC63]" />
              <span>{isRw ? "Fata Umwanya wa Sawuna" : "Book Sauna Session"}</span>
            </a>
          </motion.div>
        </div>
      </section>

      {/* Featured Sauna & Integrated Direct Booking Section */}
      <section
        id="sauna"
        className="scroll-mt-24 py-20 sm:py-28 px-5 sm:px-8 lg:px-10 bg-white border-b border-[#11110F]/[0.06]"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Pure Sauna Photography + Minimalist Spec Strip */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.85, ease: LUXE_EASE }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="relative aspect-[4/3] w-full rounded-[28px] overflow-hidden bg-[#141311] shadow-[0_24px_70px_rgba(17,17,15,0.12)]">
              <Image
                src="/sauna.webp"
                alt="Hollywood Hotel Finnish Cedar Sauna in Rwimiyaga, Nyagatare, Eastern Province, Rwanda"
                fill
                preload
                quality={85}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.24em] text-[#E6BC63] font-medium block mb-1">
                    {isRw ? "Buri Munsi · 08:00 – 23:00" : "Open Daily · 08:00 – 23:00"}
                  </span>
                  <h2 className="font-heading text-2xl sm:text-3xl font-normal text-white">
                    {isRw ? "Sawuna y'Ibiti" : "The Cedar Sauna"}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-[11px] text-white font-medium shrink-0">
                  <Clock size={12} className="text-[#E6BC63]" />
                  <span>45–90 min</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-2">
              {[
                {
                  label: isRw ? "Ubwoko" : "Heat",
                  value: isRw ? "Ibiti & Umwuka" : "Dry & Steam",
                },
                {
                  label: isRw ? "Harimo" : "Included",
                  value: isRw ? "Isume & Icyayi" : "Robes & Tea",
                },
                {
                  label: isRw ? "Kwemeza" : "Booking",
                  value: isRw ? "Ako kanya" : "Instant Desk",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-4 rounded-2xl bg-[#FAF8F4] border border-[#11110F]/[0.06]"
                >
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#9A7426] font-medium block mb-1">
                    {stat.label}
                  </span>
                  <span className="font-heading text-base sm:text-lg text-[#11110F]">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right: Direct Interactive Sauna Booking Widget */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.85, delay: 0.1, ease: LUXE_EASE }}
            className="lg:col-span-6"
          >
            <SaunaBookingWidget lang={lang} />
          </motion.div>
        </div>
      </section>

      {/* Curated Amenities Gallery */}
      <section className="py-20 sm:py-28 px-5 sm:px-8 lg:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8">
            {facilities.map((item, idx) => (
              <motion.article
                key={item.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.85, delay: idx * 0.08, ease: LUXE_EASE }}
                className="group"
              >
                <div className="relative aspect-[4/3] rounded-[24px] overflow-hidden bg-[#EAE5DB] mb-5 shadow-[0_14px_40px_rgba(17,17,15,0.07)]">
                  <Image
                    src={item.image}
                    alt={item.alt}
                    fill
                    quality={85}
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                  />
                </div>
                <span className="text-[10px] uppercase tracking-[0.24em] text-[#9A7426] font-medium block mb-1.5">
                  {item.eyebrow}
                </span>
                <h3 className="font-heading text-2xl font-normal text-[#11110F] mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-[#11110F]/60 font-light leading-relaxed">
                  {item.subtitle}
                </p>
              </motion.article>
            ))}
          </div>

          {/* Massage Concierge Obsidian Strip */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.85, ease: LUXE_EASE }}
            className="mt-16 rounded-[28px] bg-[#11110F] text-[#FAF8F4] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8 border border-white/10"
          >
            <div className="max-w-xl">
              <span className="text-[11px] uppercase tracking-[0.26em] text-[#E6BC63] font-medium block mb-2.5">
                {isRw ? "Massage · Ku Gahunda" : "Massage & Bodywork · By Appointment"}
              </span>
              <h3 className="font-heading text-3xl sm:text-4xl font-normal text-white mb-2">
                {isRw ? "Massage yo Kuruhuka" : "Private Massage Therapy"}
              </h3>
              <p className="text-white/60 text-sm sm:text-base font-light">
                {isRw
                  ? "Deep tissue, hot stone n'aromatherapy bikorwa n'inzobere."
                  : "Deep tissue, hot stone, and aromatherapy arranged via concierge."}
              </p>
            </div>

            <a
              href="https://wa.me/250788876479"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center justify-center gap-2.5 bg-[#FAF8F4] hover:bg-[#E6BC63] text-[#11110F] px-7 py-4 rounded-full text-xs uppercase tracking-[0.22em] font-semibold transition-colors shrink-0"
            >
              <span>{isRw ? "Saba kuri WhatsApp" : "Book via Concierge"}</span>
              <ArrowUpRight
                size={15}
                className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
          </motion.div>

          {/* Quiet Essentials Row */}
          <div className="mt-16 pt-12 border-t border-[#11110F]/10 grid grid-cols-1 sm:grid-cols-3 gap-8">
            {[
              {
                icon: Wifi,
                title: isRw ? "Fiber Wi-Fi Yihuta" : "High-Speed Fiber Wi-Fi",
                desc: isRw ? "Ku butaka bwose bwa hoteli." : "Seamless coverage across suites and gardens.",
              },
              {
                icon: ShieldCheck,
                title: isRw ? "Umutekano 24/7" : "24/7 Reception & Security",
                desc: isRw ? "Ubufasha buhoraho ijoro n'amanywa." : "Round-the-clock concierge and monitored grounds.",
              },
              {
                icon: Sparkles,
                title: isRw ? "Isuku & Room Service" : "Laundry & Room Service",
                desc: isRw ? "Kumesa n'amafunguro mu cyumba." : "Same-day garment care and in-suite dining.",
              },
            ].map((ess) => (
              <div key={ess.title} className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full border border-[#11110F]/12 bg-white flex items-center justify-center shrink-0 text-[#9A7426]">
                  <ess.icon size={17} />
                </div>
                <div>
                  <h4 className="font-heading text-lg font-normal text-[#11110F] mb-1">
                    {ess.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#11110F]/55 font-light">
                    {ess.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
