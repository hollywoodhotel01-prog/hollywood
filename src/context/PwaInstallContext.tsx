"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  ReactNode,
} from "react";

export type PwaPlatform = "ios" | "ios-inapp" | "android" | "desktop";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
    __pwaInstalled?: boolean;
  }
}

interface PwaInstallContextValue {
  mounted: boolean;
  isInstalled: boolean;
  platform: PwaPlatform;
  canInstallNatively: boolean;
  isModalOpen: boolean;
  bannerDismissed: boolean;
  justInstalled: boolean;
  iosProfileDownloaded: boolean;
  iosProfileUrl: string;
  openInstallModal: () => void;
  closeInstallModal: () => void;
  dismissBanner: () => void;
  downloadIosProfile: () => void;
  triggerInstall: () => Promise<void>;
}

const DISMISS_STORAGE_KEY = "hollywood_pwa_banner_dismissed_at";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

const PwaInstallContext = createContext<PwaInstallContextValue | null>(null);

const emptySubscribe = () => () => {};

function subscribeStandalone(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mediaQuery = window.matchMedia("(display-mode: standalone)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true ||
    window.__pwaInstalled === true
  );
}

function subscribeDeferredPrompt(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("pwa-prompt-ready", callback);
  window.addEventListener("beforeinstallprompt", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    window.removeEventListener("pwa-prompt-ready", callback);
    window.removeEventListener("beforeinstallprompt", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getDeferredPromptSnapshot(): BeforeInstallPromptEvent | null {
  if (typeof window === "undefined") return null;
  return window.__deferredPwaPrompt ?? null;
}

function detectPlatform(): PwaPlatform {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "desktop";
  }

  const ua = navigator.userAgent || "";
  const win = window as Window & { MSStream?: unknown };
  const isIOSDevice =
    (/iPad|iPhone|iPod/.test(ua) && !win.MSStream) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (isIOSDevice) {
    const isInApp = /FBAN|FBAV|Instagram|WhatsApp|Line|Snapchat|MicroMessenger/i.test(ua);
    return isInApp ? "ios-inapp" : "ios";
  }

  if (/Android/i.test(ua)) {
    return "android";
  }

  return "desktop";
}

function isBannerCurrentlyDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function PwaInstallProvider({
  children,
  lang = "en",
}: {
  children: ReactNode;
  lang?: string;
}) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false
  );
  const earlyDeferredPrompt = useSyncExternalStore(
    subscribeDeferredPrompt,
    getDeferredPromptSnapshot,
    () => null
  );

  const [installedEventFired, setInstalledEventFired] = useState(false);
  const [localDeferredPrompt, setLocalDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [promptCleared, setPromptCleared] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [dismissedManually, setDismissedManually] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const [iosProfileDownloaded, setIosProfileDownloaded] = useState(false);

  const locale = lang === "rw" ? "rw" : "en";
  const iosProfileUrl = `/api/pwa/ios-profile?lang=${locale}`;

  const platform: PwaPlatform = mounted ? detectPlatform() : "desktop";
  const isInstalled = isStandalone || installedEventFired;
  const bannerDismissed =
    dismissedManually || (mounted ? isBannerCurrentlyDismissed() : false);

  const deferredPrompt = promptCleared
    ? null
    : localDeferredPrompt ?? earlyDeferredPrompt;

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      window.__deferredPwaPrompt = promptEvent;
      setPromptCleared(false);
      setLocalDeferredPrompt(promptEvent);
    };

    let installedToastTimer: ReturnType<typeof setTimeout> | undefined;
    const handleAppInstalled = () => {
      window.__deferredPwaPrompt = null;
      window.__pwaInstalled = true;
      setInstalledEventFired(true);
      setLocalDeferredPrompt(null);
      setPromptCleared(true);
      setIsModalOpen(false);
      setJustInstalled(true);
      installedToastTimer = setTimeout(() => {
        setJustInstalled(false);
      }, 4500);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      if (installedToastTimer) clearTimeout(installedToastTimer);
    };
  }, []);

  const openInstallModal = useCallback(() => {
    setIsModalOpen(true);
  }, []);

  const closeInstallModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const dismissBanner = useCallback(() => {
    setDismissedManually(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors in private browsing modes
    }
  }, []);

  const downloadIosProfile = useCallback(() => {
    if (typeof document === "undefined") return;
    const link = document.createElement("a");
    link.href = iosProfileUrl;
    link.download = "Hollywood-Hotel.mobileconfig";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIosProfileDownloaded(true);
  }, [iosProfileUrl]);

  const triggerInstall = useCallback(async () => {
    const activePrompt = deferredPrompt ?? window.__deferredPwaPrompt ?? null;

    if (activePrompt) {
      try {
        await activePrompt.prompt();
        const choice = await activePrompt.userChoice;
        window.__deferredPwaPrompt = null;
        setLocalDeferredPrompt(null);
        setPromptCleared(true);
        if (choice.outcome === "accepted") {
          window.__pwaInstalled = true;
          setInstalledEventFired(true);
          setIsModalOpen(false);
        }
      } catch {
        window.__deferredPwaPrompt = null;
        setLocalDeferredPrompt(null);
        setPromptCleared(true);
        setIsModalOpen(true);
      }
      return;
    }

    if (platform === "ios" || platform === "ios-inapp") {
      downloadIosProfile();
      setIsModalOpen(true);
      return;
    }

    setIsModalOpen(true);
  }, [deferredPrompt, platform, downloadIosProfile]);

  const value = useMemo<PwaInstallContextValue>(
    () => ({
      mounted,
      isInstalled,
      platform,
      canInstallNatively: Boolean(deferredPrompt),
      isModalOpen,
      bannerDismissed,
      justInstalled,
      iosProfileDownloaded,
      iosProfileUrl,
      openInstallModal,
      closeInstallModal,
      dismissBanner,
      downloadIosProfile,
      triggerInstall,
    }),
    [
      mounted,
      isInstalled,
      platform,
      deferredPrompt,
      isModalOpen,
      bannerDismissed,
      justInstalled,
      iosProfileDownloaded,
      iosProfileUrl,
      openInstallModal,
      closeInstallModal,
      dismissBanner,
      downloadIosProfile,
      triggerInstall,
    ]
  );

  return (
    <PwaInstallContext.Provider value={value}>
      {children}
    </PwaInstallContext.Provider>
  );
}

const FALLBACK_CONTEXT: PwaInstallContextValue = {
  mounted: false,
  isInstalled: false,
  platform: "desktop",
  canInstallNatively: false,
  isModalOpen: false,
  bannerDismissed: false,
  justInstalled: false,
  iosProfileDownloaded: false,
  iosProfileUrl: "/api/pwa/ios-profile?lang=en",
  openInstallModal: () => {},
  closeInstallModal: () => {},
  dismissBanner: () => {},
  downloadIosProfile: () => {},
  triggerInstall: async () => {},
};

export function usePwaInstall(): PwaInstallContextValue {
  const ctx = useContext(PwaInstallContext);
  return ctx ?? FALLBACK_CONTEXT;
}
