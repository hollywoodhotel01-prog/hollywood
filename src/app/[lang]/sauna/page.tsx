"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import SaunaBookingWidget from "@/components/SaunaBookingWidget";

const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

export default function SaunaBookingPage() {
  const params = useParams();
  const lang = (params?.lang as string) || "en";
  const isRw = lang === "rw";

  return (
    <div className="pt-28 pb-24 min-h-screen bg-[#FAF8F4] text-[#11110F] px-5 sm:px-8 lg:px-10">
      <div className="max-w-6xl mx-auto">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: LUXE_EASE }}
          >
            <span className="text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-medium block mb-3">
              {isRw ? "Hollywood Wellness" : "Hollywood Wellness"}
            </span>
            <h1 className="font-heading font-normal text-4xl sm:text-5xl text-[#11110F] tracking-[-0.02em]">
              {isRw ? "Sawuna y'Ibiti" : "Cedar Sauna"}
            </h1>
          </motion.div>

          <Link
            href={`/${lang}/facilities`}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] font-medium text-[#11110F]/65 hover:text-[#11110F] transition-colors"
          >
            <ArrowLeft size={14} />
            <span>{isRw ? "Subira ku Bikorwaremezo" : "All Facilities"}</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: LUXE_EASE }}
            className="lg:col-span-5"
          >
            <div className="relative aspect-[4/3] lg:aspect-[4/5] rounded-[26px] overflow-hidden bg-[#141311] shadow-[0_24px_65px_rgba(17,17,15,0.12)]">
              <Image
                src="/sauna.webp"
                alt="Hollywood Hotel Finnish Cedar Sauna in Nyagatare, Rwanda"
                fill
                preload
                quality={85}
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <span className="text-[10px] uppercase tracking-[0.24em] text-[#E6BC63] block mb-1">
                  08:00 – 23:00
                </span>
                <p className="font-heading text-xl font-normal">
                  {isRw
                    ? "Ubushyuhe buruhura umubiri n'umutima."
                    : "Dry cedar heat & eucalyptus steam therapy."}
                </p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.08, ease: LUXE_EASE }}
            className="lg:col-span-7"
          >
            <SaunaBookingWidget lang={lang} />
          </motion.div>
        </div>
      </div>
    </div>
  );
}
