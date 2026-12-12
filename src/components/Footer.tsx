"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Smartphone } from "lucide-react";
import { usePwaInstall } from "@/context/PwaInstallContext";

interface FooterNavDict {
  rooms?: string;
  tour?: string;
  conference?: string;
  dining?: string;
  facilities?: string;
  wellness?: string;
  sauna?: string;
}

export default function Footer({ lang, dict }: { lang: string; dict: FooterNavDict }) {
  const pathname = usePathname();
  const { mounted: pwaMounted, isInstalled, triggerInstall } = usePwaInstall();

  if (pathname?.includes("/dashboard")) {
    return null;
  }

  return (
    <footer className="bg-[#0D0D0B] text-[#FAF8F4] border-t border-white/10 print:hidden">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-14 sm:pt-20 pb-10 sm:pb-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 pb-12 sm:pb-16 border-b border-white/10">
          {/* Brand */}
          <div className="md:col-span-5">
            <Link href={`/${lang}`} className="inline-flex items-center gap-3 group mb-4 sm:mb-6">
              <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-[#FAF8F4] ring-1 ring-white/20 shrink-0">
                <Image
                  src="/logo.png"
                  alt="Hollywood Hotel Emblem"
                  width={44}
                  height={44}
                  className="object-cover w-full h-full scale-110"
                />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-heading text-xl sm:text-2xl font-medium tracking-[-0.01em] text-white">
                  Hollywood
                </span>
                <span className="text-[9px] uppercase tracking-[0.34em] text-[#D4A441] mt-0.5">
                  Hotel
                </span>
              </div>
            </Link>
            <p className="text-white/55 text-sm leading-relaxed max-w-xs font-light">
              {lang === "rw"
                ? "Ubwiza butuje, ibyumba bigezweho n'urugwiro i Rwimiyaga."
                : "Quiet luxury, timeless architecture, and warm Rwandan hospitality."}
            </p>
            {pwaMounted && !isInstalled && (
              <button
                type="button"
                onClick={() => void triggerInstall()}
                className="mt-5 inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full border border-[#D4A441]/40 bg-white/[0.04] hover:bg-[#D4A441]/15 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Smartphone size={14} className="text-[#D4A441]" />
                <span>
                  {lang === "rw" ? "Shyira App muri Telefoni" : "Install Mobile App"}
                </span>
                <span className="text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 rounded-full bg-[#D4A441]/20 text-[#E6BC63] font-semibold">
                  iOS &amp; Android
                </span>
              </button>
            )}
          </div>

          {/* Mobile 2-column compact Explore + Concierge */}
          <div className="md:col-span-7 grid grid-cols-[5fr_7fr] sm:grid-cols-2 gap-6 sm:gap-12">
            {/* Explore */}
            <div>
              <h4 className="font-sans text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[#D4A441] mb-4 sm:mb-6 font-medium">
                {lang === "rw" ? "Sura" : "Explore"}
              </h4>
              <ul className="space-y-2.5 sm:space-y-3 text-sm text-white/65">
                <li>
                  <Link href={`/${lang}/rooms`} className="hover:text-white transition-colors inline-block py-0.5">
                    {dict.rooms}
                  </Link>
                </li>
                <li>
                  <Link href={`/${lang}/tour`} className="hover:text-white transition-colors inline-block py-0.5">
                    {dict.tour || "Tour"}
                  </Link>
                </li>
                <li>
                  <Link href={`/${lang}/conference`} className="hover:text-white transition-colors inline-block py-0.5">
                    {dict.conference}
                  </Link>
                </li>
                <li>
                  <Link href={`/${lang}/dining`} className="hover:text-white transition-colors inline-block py-0.5">
                    {dict.dining}
                  </Link>
                </li>
                <li>
                  <Link href={`/${lang}/facilities`} className="hover:text-white transition-colors inline-block py-0.5">
                    {dict.facilities || dict.wellness} &amp; {dict.sauna || (lang === "rw" ? "Sawuna" : "Sauna")}
                  </Link>
                </li>
                <li>
                  <Link href={`/${lang}/contact`} className="hover:text-white transition-colors inline-block py-0.5">
                    {lang === "rw" ? "Twandikire" : "Contact"}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Direct Contact */}
            <div>
              <h4 className="font-sans text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[#D4A441] mb-4 sm:mb-6 font-medium">
                {lang === "rw" ? "Twandikire" : "Concierge"}
              </h4>
              <div className="space-y-3.5 text-sm text-white/70 font-light">
                <p className="leading-relaxed text-xs sm:text-sm">
                  Kagitumba Road, Rwimiyaga
                  <br />
                  Nyagatare, Rwanda
                </p>
                <div className="flex flex-col gap-1.5 text-xs sm:text-sm">
                  <a href="tel:+250788876479" className="hover:text-white transition-colors">
                    +250 788 876 479
                  </a>
                  <a
                    href="mailto:hollywoodhotel01@gmail.com"
                    className="hover:text-white transition-colors text-[11px] sm:text-sm whitespace-nowrap"
                  >
                    hollywoodhotel01@gmail.com
                  </a>
                </div>
                <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-4">
                  <a
                    href="https://wa.me/250788876479"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#D4A441] hover:text-[#E6BC63] transition-colors"
                  >
                    <span>WhatsApp</span>
                    <ArrowUpRight size={12} />
                  </a>
                  <a
                    href="https://maps.google.com/?q=Hollywood+Hotel+Rwimiyaga+Nyagatare+Rwanda"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-white/60 hover:text-white transition-colors"
                  >
                    <span>Maps</span>
                    <ArrowUpRight size={12} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-7 flex flex-row justify-between items-center gap-4 text-xs text-white/40">
          <p>&copy; {new Date().getFullYear()} Hollywood Hotel.</p>
          <Link
            href={`/${lang}/login`}
            className="hover:text-white/80 transition-colors uppercase tracking-[0.18em] text-[10px]"
          >
            Staff Portal
          </Link>
        </div>
      </div>
    </footer>
  );
}
