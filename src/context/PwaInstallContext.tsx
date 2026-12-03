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

interface PwaInstallContextValue {
  mounted: boolean;
  isInstalled: boolean;
  platform: PwaPlatform;
  canInstallNatively: boolean;
  isModalOpen: boolean;
  bannerDismissed: boolean;
  justInstalled: boolean;
  openInstallModal: () => void;
  closeInstallModal: () => void;
  dismissBanner: () => void;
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
    nav.standalone === true
  );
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

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false
  );

  const [installedEventFired, setInstalledEventFired] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [dismissedManually, setDismissedManually] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  const platform: PwaPlatform = mounted ? detectPlatform() : "desktop";
  const isInstalled = isStandalone || installedEventFired;
  const bannerDismissed =
    dismissedManually || (mounted ? isBannerCurrentlyDismissed() : false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    let installedToastTimer: ReturnType<typeof setTimeout> | undefined;
    const handleAppInstalled = () => {
      setInstalledEventFired(true);
      setDeferredPrompt(null);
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

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        if (choice.outcome === "accepted") {
          setInstalledEventFired(true);
          setIsModalOpen(false);
        }
      } catch {
        setDeferredPrompt(null);
        setIsModalOpen(true);
      }
      return;
    }

    setIsModalOpen(true);
  }, [deferredPrompt]);

  const value = useMemo<PwaInstallContextValue>(
    () => ({
      mounted,
      isInstalled,
      platform,
      canInstallNatively: Boolean(deferredPrompt),
      isModalOpen,
      bannerDismissed,
      justInstalled,
      openInstallModal,
      closeInstallModal,
      dismissBanner,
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
      openInstallModal,
      closeInstallModal,
      dismissBanner,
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
  openInstallModal: () => {},
  closeInstallModal: () => {},
  dismissBanner: () => {},
  triggerInstall: async () => {},
};

export function usePwaInstall(): PwaInstallContextValue {
  const ctx = useContext(PwaInstallContext);
  return ctx ?? FALLBACK_CONTEXT;
}
