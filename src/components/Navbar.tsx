"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, Globe, ArrowUpRight, Phone, Smartphone, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { usePwaInstall } from "@/context/PwaInstallContext";

interface NavDict {
  home?: string;
  rooms?: string;
  tour?: string;
  conference?: string;
  dining?: string;
  facilities?: string;
  wellness?: string;
  sauna?: string;
  contact?: string;
  bookNow?: string;
}

export default function Navbar({ lang, dict }: { lang: string; dict: NavDict }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { mounted: pwaMounted, isInstalled, triggerInstall } = usePwaInstall();

  const isHome = pathname === `/${lang}` || pathname === `/${lang}/`;
  const isHeroOverlay = isHome && !scrolled && !mobileMenuOpen;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Lock background scroll while mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const navLinks = [
    { name: dict.rooms === "Rooms & Suites" ? "Rooms" : dict.rooms || "Rooms", href: `/${lang}/rooms` },
    { name: dict.tour || "Tour", href: `/${lang}/tour` },
    { name: dict.conference === "Conferences & Events" ? "Events" : dict.conference || "Events", href: `/${lang}/conference` },
    { name: dict.dining || "Dining", href: `/${lang}/dining` },
    {
      name: dict.facilities || dict.wellness || "Facilities",
      href: `/${lang}/facilities`,
      matchPaths: [`/${lang}/facilities`, `/${lang}/sauna`],
    },
    { name: dict.contact || "Contact", href: `/${lang}/contact` },
  ];

  const switchLanguage = () => {
    const newLang = lang === "en" ? "rw" : "en";
    const currentPathWithoutLang = pathname.replace(new RegExp(`^/${lang}`), "");
    router.push(`/${newLang}${currentPathWithoutLang}`);
  };

  if (pathname?.includes("/dashboard")) {
    return null;
  }

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 print:hidden ${
          isHeroOverlay
            ? "bg-gradient-to-b from-black/55 via-black/20 to-transparent border-b border-white/10"
            : "bg-[#FAF8F4]/95 backdrop-blur-xl border-b border-[#11110F]/[0.07] shadow-[0_2px_24px_rgba(17,17,15,0.04)]"
        }`}
      >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10">
        <div className="flex justify-between items-center h-16 sm:h-20">
          {/* Brand Emblem + Wordmark */}
          <Link
            href={`/${lang}`}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2.5 sm:gap-3.5 group"
          >
            <div
              className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden shrink-0 transition-all duration-500 ring-1 ${
                isHeroOverlay
                  ? "bg-[#FAF8F4]/95 ring-white/30 group-hover:scale-105"
                  : "bg-[#FAF8F4] ring-black/10 group-hover:scale-105"
              }`}
            >
              <Image
                src="/logo.png"
                alt="Hollywood Hotel Emblem"
                width={40}
                height={40}
                preload
                className="object-cover w-full h-full scale-110"
              />
            </div>
            <div className="flex flex-col leading-none">
              <span
                className={`font-heading font-medium text-lg sm:text-[22px] tracking-[-0.01em] transition-colors duration-300 ${
                  isHeroOverlay ? "text-white" : "text-[#11110F]"
                }`}
              >
                Hollywood
              </span>
              <span
                className={`text-[8px] sm:text-[9px] uppercase tracking-[0.34em] font-medium mt-0.5 transition-colors duration-300 ${
                  isHeroOverlay ? "text-[#E6BC63]" : "text-[#8A6922]"
                }`}
              >
                Hotel
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-7 xl:gap-8">
            {navLinks.map((link) => {
              const isActive = link.matchPaths
                ? link.matchPaths.includes(pathname)
                : pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative text-[13px] tracking-[0.04em] transition-colors duration-300 py-1 whitespace-nowrap ${
                    isHeroOverlay
                      ? isActive
                        ? "text-white font-medium"
                        : "text-white/80 hover:text-white font-normal"
                      : isActive
                        ? "text-[#11110F] font-medium"
                        : "text-[#11110F]/65 hover:text-[#11110F] font-normal"
                  }`}
                >
                  {link.name}
                  <span
                    className={`absolute left-0 -bottom-0.5 h-[1.5px] transition-all duration-300 ${
                      isHeroOverlay ? "bg-[#E6BC63]" : "bg-[#11110F]"
                    } ${isActive ? "w-full opacity-100" : "w-0 opacity-0"}`}
                  />
                </Link>
              );
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden lg:flex items-center gap-3.5">
            <button
              onClick={switchLanguage}
              type="button"
              aria-label="Switch language"
              className={`flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] px-3 py-1.5 rounded-full border transition-all duration-300 cursor-pointer ${
                isHeroOverlay
                  ? "text-white/85 border-white/25 hover:border-white/60 hover:text-white"
                  : "text-[#11110F]/75 border-black/15 hover:border-black/45 hover:text-[#11110F]"
              }`}
            >
              <Globe size={13} />
              <span>{lang === "en" ? "RW" : "EN"}</span>
            </button>

            <Link
              href={`/${lang}/book`}
              className={`group inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[12px] font-medium uppercase tracking-[0.16em] transition-all duration-300 whitespace-nowrap ${
                isHeroOverlay
                  ? "bg-[#FAF8F4] text-[#11110F] hover:bg-[#E6BC63]"
                  : "bg-[#11110F] text-[#FAF8F4] hover:bg-[#143326]"
              }`}
            >
              <span>{dict.bookNow}</span>
              <ArrowUpRight size={14} className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          {/* Mobile Actions */}
          <div className="lg:hidden flex items-center gap-2">
            <button
              onClick={switchLanguage}
              type="button"
              aria-label="Switch language"
              className={`flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.14em] px-2.5 py-1.5 min-h-[36px] rounded-full border transition-colors cursor-pointer ${
                isHeroOverlay
                  ? "text-white border-white/30 bg-black/20 backdrop-blur-sm"
                  : "text-[#11110F] border-black/15"
              }`}
            >
              <Globe size={12} />
              <span>{lang === "en" ? "RW" : "EN"}</span>
            </button>
            <button
              type="button"
              className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                isHeroOverlay
                  ? "text-white hover:bg-white/15"
                  : "text-[#11110F] hover:bg-black/5"
              }`}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </div>
    </header>

      {/* Full-Height Mobile Luxury Drawer (rendered outside blurred header so fixed positioning spans viewport) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden fixed inset-x-0 top-16 sm:top-20 bottom-0 z-40 bg-[#FAF8F4] border-t border-black/[0.06] overflow-y-auto print:hidden"
          >
            <div className="min-h-full flex flex-col justify-between px-6 pt-5 pb-8">
              <nav aria-label="Mobile Navigation" className="divide-y divide-black/[0.06]">
                <Link
                  href={`/${lang}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between py-4 font-heading text-2xl transition-colors ${
                    isHome ? "text-[#11110F] font-medium" : "text-[#11110F]/65"
                  }`}
                >
                  <span>{dict.home}</span>
                  {isHome && <span className="w-1.5 h-1.5 rounded-full bg-[#D4A441]" />}
                </Link>
                {navLinks.map((link) => {
                  const isActive = link.matchPaths
                    ? link.matchPaths.includes(pathname)
                    : pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between py-4 font-heading text-2xl transition-colors ${
                        isActive ? "text-[#11110F] font-medium" : "text-[#11110F]/65 active:text-[#11110F]"
                      }`}
                    >
                      <span>{link.name}</span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#D4A441]" />}
                    </Link>
                  );
                })}
                <Link
                  href={`/${lang}/login`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between py-4 font-heading text-2xl transition-colors ${
                    pathname === `/${lang}/login` ? "text-[#11110F] font-medium" : "text-[#11110F]/65 active:text-[#11110F]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck size={20} className="text-[#9A7426]" />
                    <span>{lang === "rw" ? "Abakozi (Staff)" : "Staff"}</span>
                  </span>
                  {pathname === `/${lang}/login` && <span className="w-1.5 h-1.5 rounded-full bg-[#D4A441]" />}
                </Link>
              </nav>

              <div className="pt-8 space-y-3">
                <Link
                  href={`/${lang}/book`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 w-full bg-[#11110F] active:bg-[#143326] text-[#FAF8F4] py-4 rounded-full text-xs uppercase tracking-[0.22em] font-medium transition-colors"
                >
                  <span>{dict.bookNow}</span>
                  <ArrowUpRight size={15} />
                </Link>

                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href="tel:+250788876479"
                    className="flex items-center justify-center gap-2 py-3.5 rounded-full border border-[#11110F]/15 text-[#11110F] text-[11px] uppercase tracking-[0.18em] font-medium"
                  >
                    <Phone size={13} className="text-[#9A7426]" />
                    <span>{lang === "rw" ? "Hamagara" : "Call Desk"}</span>
                  </a>
                  <a
                    href="https://wa.me/250788876479"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-3.5 rounded-full border border-[#11110F]/15 text-[#11110F] text-[11px] uppercase tracking-[0.18em] font-medium"
                  >
                    <span>WhatsApp</span>
                    <ArrowUpRight size={13} className="text-[#9A7426]" />
                  </a>
                </div>

                {pwaMounted && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void triggerInstall();
                    }}
                    className="flex items-center justify-center gap-2 w-full py-3.5 rounded-full border border-[#9A7426]/35 bg-[#D4A441]/10 active:bg-[#D4A441]/20 text-[#11110F] text-[11px] uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer"
                  >
                    <Smartphone size={14} className="text-[#9A7426]" />
                    <span>
                      {lang === "rw"
                        ? "Shyira Porogaramu muri Telefoni"
                        : "Install App (iOS & Android)"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
