"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Compass,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { usePwaInstall } from "@/context/PwaInstallContext";

interface PwaInstallPromptProps {
  lang: string;
}

export default function PwaInstallPrompt({ lang }: PwaInstallPromptProps) {
  const isRw = lang === "rw";
  const pathname = usePathname();
  const isStaffPortal = Boolean(pathname?.includes("/dashboard"));

  const {
    mounted,
    isInstalled,
    platform,
    canInstallNatively,
    isModalOpen,
    bannerDismissed,
    justInstalled,
    iosProfileDownloaded,
    closeInstallModal,
    dismissBanner,
    downloadIosProfile,
    triggerInstall,
  } = usePwaInstall();

  const [delayElapsed, setDelayElapsed] = useState(false);
  const [selectedTab, setSelectedTab] = useState<"ios" | "android" | null>(null);
  const guideTab = selectedTab ?? (platform === "android" ? "android" : "ios");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDelayElapsed(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeInstallModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen, closeInstallModal]);

  const copy = isRw
    ? {
        bannerTitle: "Shyira Hollywood Hotel muri Telefoni",
        bannerSubtitle: "Bona serivisi vuba, na nta internet ihari",
        installBtn: "Kurura",
        dismissAria: "Funga ubutumwa bwo gushyiraho app",
        installedToast: "Porogaramu ya Hollywood Hotel yashyizweho neza!",
        modalTitle: "Hollywood Hotel App",
        modalSubtitle: "Shyira porogaramu kuri iPhone cyangwa Android",
        oneTapInstall: "Kurura & Shyiramo Ubu",
        iosDownloadBtn: "Kurura App ya iPhone / iPad",
        iosDownloadAgainBtn: "Ongera Ukurure App ya iOS",
        iosDownloadedTitle: "Dosiye ya App Yakuruwe!",
        iosDownloadedBody:
          "Kanda \"Allow\" nibiramuka bisabwe, hanyuma ufungure Settings -> Profile Downloaded -> Install kugira ngo ikirango cyijye ku kirahure.",
        iosOrShare: "Cyangwa ukoreshe Safari:",
        iosTab: "iPhone / iPad (iOS)",
        androidTab: "Android",
        inAppWarningTitle: "Fungura muri Safari mbere",
        inAppWarningBody:
          "Uri gukoresha porogaramu nka WhatsApp cyangwa Instagram. Kanda akamenyetso ko gufungura, uhitemo \"Open in Safari\" kugira ngo ukurure neza porogaramu.",
        iosStep1Title: "Kanda akamenyetso ka Share",
        iosStep1Body:
          "Hasi muri Safari (cyangwa hejuru kuri iPad), kanda akamenyetso k'isangiza (Share).",
        iosStep2Title: "Hitamo \"Add to Home Screen\"",
        iosStep2Body:
          "Manuka hasi mu rutonde ukande kuri \"Add to Home Screen\".",
        iosStep3Title: "Kanda \"Add\" hejuru iburyo",
        iosStep3Body:
          "Porogaramu ya Hollywood Hotel izahita ijya ku kirahure cyawe nk'izindi apps.",
        androidStep1Title: "Kanda akamenyetso ka Menu (⋮)",
        androidStep1Body:
          "Hejuru iburyo muri Chrome cyangwa browser yawe, kanda utudomo dutatu (⋮).",
        androidStep2Title: "Hitamo \"Install app\" cyangwa \"Add to Home screen\"",
        androidStep2Body:
          "Kanda kuri \"Install app\" cyangwa \"Add to Home screen\".",
        androidStep3Title: "Emeza ukande \"Install\"",
        androidStep3Body:
          "Ikirango cya Hollywood Hotel kizahita kigaragara kuri telefoni yawe.",
        desktopNote:
          "Kuri mudasobwa (Chrome/Edge), ushobora no gukanda akamenyetso ko gushyiraho app kari mu murongo w'aderesi hejuru.",
        benefitFast: "Ifunguka vuba",
        benefitOffline: "Ikora na offline",
        benefitHome: "Nk'iy'ukuri",
        doneBtn: "Nabyumvise",
      }
    : {
        bannerTitle: "Download Hollywood Hotel App",
        bannerSubtitle: "Fast access, offline support & instant booking",
        installBtn: "Download",
        dismissAria: "Dismiss install banner",
        installedToast: "Hollywood Hotel app installed!",
        modalTitle: "Hollywood Hotel App",
        modalSubtitle: "Download for iPhone & Android",
        oneTapInstall: "Download & Install App",
        iosDownloadBtn: "Download App for iPhone / iPad",
        iosDownloadAgainBtn: "Download iOS App Profile Again",
        iosDownloadedTitle: "App Profile Downloaded",
        iosDownloadedBody:
          "Tap \"Allow\" if prompted by Safari, then open Settings -> Profile Downloaded -> Install to place Hollywood Hotel on your Home Screen.",
        iosOrShare: "Or add directly in Safari:",
        iosTab: "iPhone / iPad (iOS)",
        androidTab: "Android",
        inAppWarningTitle: "Open in Safari first",
        inAppWarningBody:
          "You appear to be viewing this inside an in-app browser. Tap the browser menu and select \"Open in Safari\" to download the app smoothly.",
        iosStep1Title: "Tap the Share button",
        iosStep1Body:
          "In Safari's bottom bar (or top bar on iPad), tap the Share icon.",
        iosStep2Title: "Tap \"Add to Home Screen\"",
        iosStep2Body:
          "Scroll down the share sheet and select \"Add to Home Screen\".",
        iosStep3Title: "Tap \"Add\" in the top right",
        iosStep3Body:
          "Hollywood Hotel will appear on your Home Screen and launch full-screen.",
        androidStep1Title: "Tap the browser menu (⋮)",
        androidStep1Body:
          "Open Chrome or your Android browser menu in the top-right corner.",
        androidStep2Title: "Select \"Install app\" or \"Add to Home screen\"",
        androidStep2Body:
          "Tap \"Install app\" (or \"Add to Home screen\") from the menu.",
        androidStep3Title: "Confirm by tapping \"Install\"",
        androidStep3Body:
          "The Hollywood Hotel icon will be added directly to your Android home screen and app drawer.",
        desktopNote:
          "On desktop Chrome or Edge, you can also click the install icon on the right side of the address bar.",
        benefitFast: "Instant Launch",
        benefitOffline: "Works Offline",
        benefitHome: "Home Screen Icon",
        doneBtn: "Got it",
      };

  const shouldShowBanner =
    mounted &&
    delayElapsed &&
    !isInstalled &&
    !bannerDismissed &&
    !isModalOpen &&
    (platform === "ios" ||
      platform === "ios-inapp" ||
      platform === "android" ||
      canInstallNatively);

  return (
    <>
      {/* Installed Confirmation Toast */}
      <AnimatePresence>
        {mounted && justInstalled && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 max-w-sm bg-[#11110F] text-[#FAF8F4] border border-emerald-500/40 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-semibold print:hidden"
          >
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <span>{copy.installedToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Install Banner */}
      <AnimatePresence>
        {shouldShowBanner && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed inset-x-3 sm:inset-x-auto sm:left-4 z-40 max-w-sm print:hidden mb-[env(safe-area-inset-bottom)] ${
              isStaffPortal ? "bottom-20 sm:bottom-4" : "bottom-3 sm:bottom-4"
            }`}
          >
            <div className="bg-[#11110F]/95 backdrop-blur-xl text-[#FAF8F4] border border-[#D4A441]/35 rounded-2xl p-3.5 shadow-[0_18px_45px_rgba(0,0,0,0.45)] flex items-center gap-3">
              <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-[#FAF8F4] ring-1 ring-[#D4A441]/40 shrink-0">
                <Image
                  src="/icon/android-chrome-192x192.png"
                  alt="Hollywood Hotel App"
                  width={44}
                  height={44}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-heading text-sm font-semibold text-white truncate">
                  {copy.bannerTitle}
                </p>
                <p className="text-[11px] text-white/65 truncate mt-0.5">
                  {copy.bannerSubtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void triggerInstall()}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4A441] hover:bg-[#E6BC63] text-[#11110F] font-bold text-xs transition-colors cursor-pointer"
              >
                <Download size={13} />
                <span>{copy.installBtn}</span>
              </button>

              <button
                type="button"
                onClick={dismissBanner}
                aria-label={copy.dismissAria}
                className="shrink-0 p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Platform-Guided Install Modal (iOS + Android + Desktop) */}
      <AnimatePresence>
        {mounted && isModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-modal-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm print:hidden"
            onClick={closeInstallModal}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#11110F] text-[#FAF8F4] border border-[#D4A441]/30 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-[#FAF8F4] ring-1 ring-[#D4A441]/50 shrink-0 shadow-md">
                    <Image
                      src="/icon/android-chrome-192x192.png"
                      alt="Hollywood Hotel Icon"
                      width={48}
                      height={48}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3
                      id="pwa-install-modal-title"
                      className="font-heading text-lg font-semibold text-white leading-tight"
                    >
                      {copy.modalTitle}
                    </h3>
                    <p className="text-xs text-white/60 mt-0.5">
                      {copy.modalSubtitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeInstallModal}
                  aria-label="Close"
                  className="p-2 rounded-full text-white/55 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Quick Benefits Strip */}
              <div className="grid grid-cols-3 gap-2 my-4">
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2 text-center">
                  <Zap size={14} className="text-[#D4A441] mx-auto mb-1" />
                  <span className="text-[10px] font-medium text-white/80 block">
                    {copy.benefitFast}
                  </span>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2 text-center">
                  <WifiOff size={14} className="text-[#D4A441] mx-auto mb-1" />
                  <span className="text-[10px] font-medium text-white/80 block">
                    {copy.benefitOffline}
                  </span>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2 text-center">
                  <Smartphone size={14} className="text-[#D4A441] mx-auto mb-1" />
                  <span className="text-[10px] font-medium text-white/80 block">
                    {copy.benefitHome}
                  </span>
                </div>
              </div>

              {/* Native One-Tap Install CTA (Android Chrome / Edge / Desktop Chromium) */}
              {canInstallNatively && (
                <div className="mb-4">
                  <button
                    type="button"
                    onClick={() => void triggerInstall()}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#D4A441] hover:bg-[#E6BC63] text-[#11110F] font-bold text-sm transition-colors shadow-lg cursor-pointer"
                  >
                    <Download size={16} />
                    <span>{copy.oneTapInstall}</span>
                  </button>
                </div>
              )}

              {/* Platform Switcher Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.05] border border-white/10 mb-4">
                <button
                  type="button"
                  onClick={() => setSelectedTab("ios")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    guideTab === "ios"
                      ? "bg-[#D4A441] text-[#11110F] shadow-sm"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  {copy.iosTab}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTab("android")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    guideTab === "android"
                      ? "bg-[#D4A441] text-[#11110F] shadow-sm"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  {copy.androidTab}
                </button>
              </div>

              {/* iOS Download + Instructions */}
              {guideTab === "ios" ? (
                <div className="space-y-3">
                  {platform === "ios-inapp" && (
                    <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-start gap-2.5 text-xs text-amber-100">
                      <Compass size={16} className="text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-amber-300">
                          {copy.inAppWarningTitle}
                        </p>
                        <p className="text-amber-100/85 mt-0.5 leading-relaxed">
                          {copy.inAppWarningBody}
                        </p>
                      </div>
                    </div>
                  )}

                  {iosProfileDownloaded && (
                    <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-start gap-2.5 text-xs text-emerald-100">
                      <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-emerald-300">
                          {copy.iosDownloadedTitle}
                        </p>
                        <p className="text-emerald-100/85 mt-0.5 leading-relaxed">
                          {copy.iosDownloadedBody}
                        </p>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={downloadIosProfile}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#D4A441] hover:bg-[#E6BC63] text-[#11110F] font-bold text-sm transition-colors shadow-lg cursor-pointer"
                  >
                    <Download size={16} />
                    <span>
                      {iosProfileDownloaded
                        ? copy.iosDownloadAgainBtn
                        : copy.iosDownloadBtn}
                    </span>
                  </button>

                  <p className="text-[11px] uppercase tracking-[0.14em] text-white/50 pt-1">
                    {copy.iosOrShare}
                  </p>

                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#D4A441]/15 border border-[#D4A441]/30 text-[#E6BC63] flex items-center justify-center shrink-0">
                      <Share size={15} />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-white">
                        1. {copy.iosStep1Title}
                      </p>
                      <p className="text-white/65 mt-0.5 leading-relaxed">
                        {copy.iosStep1Body}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#D4A441]/15 border border-[#D4A441]/30 text-[#E6BC63] flex items-center justify-center shrink-0">
                      <PlusSquare size={15} />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-white">
                        2. {copy.iosStep2Title}
                      </p>
                      <p className="text-white/65 mt-0.5 leading-relaxed">
                        {copy.iosStep2Body}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#D4A441]/15 border border-[#D4A441]/30 text-[#E6BC63] flex items-center justify-center shrink-0">
                      <CheckCircle2 size={15} />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-white">
                        3. {copy.iosStep3Title}
                      </p>
                      <p className="text-white/65 mt-0.5 leading-relaxed">
                        {copy.iosStep3Body}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* Android Instructions */
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#D4A441]/15 border border-[#D4A441]/30 text-[#E6BC63] flex items-center justify-center shrink-0">
                      <MoreVertical size={15} />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-white">
                        1. {copy.androidStep1Title}
                      </p>
                      <p className="text-white/65 mt-0.5 leading-relaxed">
                        {copy.androidStep1Body}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#D4A441]/15 border border-[#D4A441]/30 text-[#E6BC63] flex items-center justify-center shrink-0">
                      <Download size={15} />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-white">
                        2. {copy.androidStep2Title}
                      </p>
                      <p className="text-white/65 mt-0.5 leading-relaxed">
                        {copy.androidStep2Body}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#D4A441]/15 border border-[#D4A441]/30 text-[#E6BC63] flex items-center justify-center shrink-0">
                      <CheckCircle2 size={15} />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-white">
                        3. {copy.androidStep3Title}
                      </p>
                      <p className="text-white/65 mt-0.5 leading-relaxed">
                        {copy.androidStep3Body}
                      </p>
                    </div>
                  </div>

                  {platform === "desktop" && !canInstallNatively && (
                    <p className="text-[11px] text-white/55 px-1 leading-relaxed">
                      {copy.desktopNote}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={closeInstallModal}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  {copy.doneBtn}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
