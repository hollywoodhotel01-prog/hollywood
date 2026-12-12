"use client";

import React, { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback } from "react";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { authFetch } from "@/lib/authFetch";
import { CustomerAdvance } from "@/types/finance";
import {
  STORES,
  getAllFromStore,
  replaceStoreData,
  putItemToStore,
  deleteItemFromStore,
  setMetadata,
  getMetadata,
  getPendingSyncQueue,
} from "@/lib/offlineDb";
import { syncEngine } from "@/lib/syncEngine";
import { findCategoryExact, roomMatchesCategory, getCategoryPriceStatus } from "@/lib/roomCategories";
import { sortRecentFirst } from "@/lib/sortRecent";

export type UserRole = "admin" | "manager" | "cashier" | "receptionist" | "accountant";

export interface AuthUser {
  email: string;
  role: UserRole;
  uid: string;
  displayName?: string;
}

export const STAFF_ROSTER: Record<string, { role: UserRole; displayName?: string }> = {
  "admin@hollywoodhotel.rw": { role: "admin", displayName: "Victor Adonis (Admin)" },
  "manager@hollywoodhotel.rw": { role: "manager", displayName: "Hotel Manager" },
  "cashier@hollywoodhotel.rw": { role: "cashier", displayName: "Sandra Mbeki (Cashier)" },
  "reception@hollywoodhotel.rw": { role: "receptionist", displayName: "James Osei (Receptionist)" },
  "accounts@hollywoodhotel.rw": { role: "accountant", displayName: "Grace Mutua (Accountant)" },
};

export type BookingStatus = "Confirmed" | "Pending" | "Completed" | "Cancelled";

export interface Booking {
  id: string;
  guestName: string;
  roomType: string;
  numberOfRooms?: number;
  price?: number;
  days?: number;
  discount?: number;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  amount: number;
  paymentMethod?: string;
  paymentStatus?: "Full Paid" | "Partially Paid" | "Not Yet Paid";
  email?: string;
  phone?: string;
  paymentProofName?: string;
  advancePaid?: number;
  advanceDate?: string;
  consumedAmount?: number;
  guestCount?: number;
  specialRequests?: string;
  source?: "public_booking" | "dashboard";
  createdAt?: string;
}

export const ROOM_PRICES: Record<string, number> = {
  "Standard": 50000,
  "Standard Room": 50000,
  "Superior": 80000,
  "Superior Room": 80000,
  "Deluxe": 120000,
  "Deluxe Room": 120000,
  "Executive Suite": 200000,
  "Executive Room": 200000,
  "Presidential Suite": 250000,
  "Luxury Room": 120000,
};

export interface ConferenceBooking {
  id: string;
  contactName: string;
  phone: string;
  eventType: string;
  guests: number;
  date: string;
  requirements: string;
  status: "Pending" | "Confirmed" | "Completed" | "Declined";
  amount?: number;
  paymentMethod?: string;
  paymentStatus?: "Full Paid" | "Partially Paid" | "Not Yet Paid";
  createdAt?: string;
}

export type SaunaBookingStatus = "Pending" | "Confirmed" | "Completed" | "Cancelled";

export interface SaunaBooking {
  id: string;
  guestName: string;
  phone: string;
  date: string;
  timeSlot: string;
  guests: number;
  sessionType: string;
  status: SaunaBookingStatus;
  price: number;
  amount: number;
  paymentMethod?: string;
  paymentStatus?: "Full Paid" | "Partially Paid" | "Not Yet Paid";
  notes?: string;
  roomNumber?: string;
  createdAt?: string;
}

export const DEFAULT_SAUNA_PRICE = 10000;

export interface Expense {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
}

export interface OtherRevenue {
  id: string;
  source: string;
  description: string;
  amount: number;
  date: string;
}

export interface InHouseGuest {
  id: string;
  fullName: string;
  idNumber: string;
  phone: string;
  nationality: string;
  roomAssigned: string;
  guestCount: number;
  checkIn: string;
  checkOut: string;
  checkedInAt: string;
}

export type RoomStatus = "Available" | "Occupied" | "Booked" | "Maintenance";

export interface RoomRecord {
  id: string;
  type: string;
  status: RoomStatus;
  housekeeper: string;
  price?: number;
}

export interface DailySalesReport {
  date: string;
  totalSales: number;
  totalOrders: number;
  categories: { food: number; drinks: number; roomService: number; bar: number };
  paymentMethods: { cash: number; mobileMoney: number; card: number };
  topItems: { name: string; qty: number; amount: number }[];
  vsYesterday: number;
}

function generateMockReport(): DailySalesReport {
  const food = Math.round(180 + Math.random() * 120);
  const drinks = Math.round(90 + Math.random() * 60);
  const roomService = Math.round(60 + Math.random() * 80);
  const bar = Math.round(140 + Math.random() * 100);
  const total = food + drinks + roomService + bar;
  const cash = Math.round(total * (0.25 + Math.random() * 0.15));
  const mobile = Math.round(total * (0.35 + Math.random() * 0.15));
  const card = total - cash - mobile;
  return {
    date: new Date().toISOString().split("T")[0],
    totalSales: total,
    totalOrders: Math.round(28 + Math.random() * 20),
    categories: { food, drinks, roomService, bar },
    paymentMethods: { cash, mobileMoney: mobile, card },
    topItems: [
      { name: "Grilled Tilapia Platter", qty: Math.round(8 + Math.random() * 6), amount: Math.round(120 + Math.random() * 60) },
      { name: "Hollywood Club Sandwich", qty: Math.round(12 + Math.random() * 8), amount: Math.round(96 + Math.random() * 40) },
      { name: "Signature Cocktail", qty: Math.round(15 + Math.random() * 10), amount: Math.round(135 + Math.random() * 50) },
      { name: "Breakfast Buffet", qty: Math.round(20 + Math.random() * 12), amount: Math.round(100 + Math.random() * 40) },
      { name: "Espresso / Coffee", qty: Math.round(30 + Math.random() * 15), amount: Math.round(60 + Math.random() * 30) },
    ],
    vsYesterday: Math.round(-8 + Math.random() * 24),
  };
}

export interface StaffUserItem {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt?: string;
}

interface HotelContextType {
  currentUser: AuthUser | null;
  firebaseUser: FirebaseUser | null;
  authLoading: boolean;
  dataLoading: boolean;
  refreshData: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  adminChangePassword: (targetEmail: string, newPassword: string) => Promise<void>;
  staffUsers: StaffUserItem[];
  fetchStaffUsers: () => Promise<StaffUserItem[]>;
  createStaffUser: (data: { email: string; password: string; displayName?: string; role: UserRole }) => Promise<StaffUserItem>;
  deleteStaffUser: (uid: string, email?: string) => Promise<void>;
  demoAccounts: { email: string; password: string; role: UserRole }[];
  bookings: Booking[];
  addBooking: (
    booking: Omit<Booking, "id" | "status" | "amount"> & {
      amount?: number;
      paymentMethod?: string;
      price?: number;
      days?: number;
      discount?: number;
      status?: BookingStatus;
      email?: string;
      phone?: string;
      paymentProof?: {
        filename: string;
        contentType: string;
        contentBase64: string;
      };
    }
  ) => Booking;
  updateBooking: (id: string, updates: Partial<Booking>) => void;
  deleteBooking: (id: string) => Promise<void>;
  conferenceBookings: ConferenceBooking[];
  addConferenceBooking: (booking: Omit<ConferenceBooking, "id" | "status"> & { status?: "Pending" | "Confirmed" | "Completed" | "Declined" }) => Promise<ConferenceBooking>;
  updateConferenceBooking: (id: string, updates: Partial<ConferenceBooking>) => Promise<void>;
  deleteConferenceBooking: (id: string) => Promise<void>;
  inHouseGuests: InHouseGuest[];
  addInHouseGuest: (guest: Omit<InHouseGuest, "id" | "checkedInAt">) => void;
  checkOutGuest: (id: string) => void;
  roomsData: RoomRecord[];
  roomsLoaded: boolean;
  updateRoomStatus: (roomId: string, status: RoomStatus) => void;
  addRoom: (room: Omit<RoomRecord, never>) => Promise<void>;
  editRoom: (roomId: string, updates: Partial<RoomRecord>) => Promise<void>;
  deleteRoom: (roomId: string) => Promise<void>;
  updateCategoryPrice: (categoryName: string, newPrice: number) => Promise<void>;
  dailySalesReport: DailySalesReport | null;
  dailySalesHistory: any[];
  isGeneratingReport: boolean;
  uploadAndGenerateReport: () => void;
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, "id">) => void;
  deleteExpense: (id: string) => void;
  otherRevenues: OtherRevenue[];
  addOtherRevenue: (revenue: Omit<OtherRevenue, "id">) => void;
  deleteOtherRevenue: (id: string) => void;
  saunaBookings: SaunaBooking[];
  addSaunaBooking: (booking: Omit<SaunaBooking, "id"> & { id?: string }) => Promise<SaunaBooking>;
  updateSaunaBooking: (id: string, updates: Partial<SaunaBooking>) => Promise<void>;
  deleteSaunaBooking: (id: string) => Promise<void>;
  customerAdvances: CustomerAdvance[];
  addCustomerAdvance: (advance: Omit<CustomerAdvance, "id" | "createdAt">) => Promise<CustomerAdvance>;
  recordAdvanceConsumption: (id: string, amountToConsume: number, note?: string) => Promise<void>;
  deleteCustomerAdvance: (id: string) => Promise<void>;
}

const HotelContext = createContext<HotelContextType | undefined>(undefined);

export const DEMO_ACCOUNTS = [
  { email: "admin@hollywoodhotel.rw", password: "Admin@2050", role: "admin" as UserRole },
  { email: "manager@hollywoodhotel.rw", password: "Manager@2050", role: "manager" as UserRole },
  { email: "cashier@hollywoodhotel.rw", password: "Cashier@2050", role: "cashier" as UserRole },
  { email: "reception@hollywoodhotel.rw", password: "Recept@2050", role: "receptionist" as UserRole },
  { email: "accounts@hollywoodhotel.rw", password: "Account@2050", role: "accountant" as UserRole },
];

function ensureUniqueIds<T extends { id: string }>(items: T[]): T[] {
  const seen = new Map<string, number>();
  return items
    .filter((item) => Boolean(item && item.id))
    .map((item) => {
      const baseId = String(item.id);
      const count = seen.get(baseId) || 0;
      seen.set(baseId, count + 1);
      if (count === 0) return item;
      return { ...item, id: `${baseId}-dup${count + 1}` };
    });
}

export function HotelProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [conferenceBookings, setConferenceBookings] = useState<ConferenceBooking[]>([]);
  const [inHouseGuests, setInHouseGuests] = useState<InHouseGuest[]>([]);
  const [roomsData, setRoomsData] = useState<RoomRecord[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [dailySalesReport, setDailySalesReport] = useState<DailySalesReport | null>(null);
  const [dailySalesHistory, setDailySalesHistory] = useState<any[]>([]);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [otherRevenues, setOtherRevenues] = useState<OtherRevenue[]>([]);
  const [saunaBookings, setSaunaBookings] = useState<SaunaBooking[]>([]);
  const [customerAdvances, setCustomerAdvances] = useState<CustomerAdvance[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUserItem[]>([]);

  // 1. Initial Local Cache Hydration (IndexedDB)
  useEffect(() => {
    async function loadLocalDatabase() {
      try {
        const [
          cachedRooms,
          cachedSauna,
          cachedBookings,
          cachedGuests,
          cachedEvents,
          cachedExpenses,
          cachedRevenues,
          cachedHistory,
          cachedAdvances,
          cachedStaff,
          cachedAuth,
        ] = await Promise.all([
          getAllFromStore<RoomRecord>(STORES.ROOMS),
          getAllFromStore<SaunaBooking>(STORES.SAUNA),
          getAllFromStore<Booking>(STORES.BOOKINGS),
          getAllFromStore<InHouseGuest>(STORES.GUESTS),
          getAllFromStore<ConferenceBooking>(STORES.EVENTS),
          getAllFromStore<Expense>(STORES.EXPENSES),
          getAllFromStore<OtherRevenue>(STORES.OTHER_REVENUES),
          getAllFromStore<any>(STORES.SALES_HISTORY),
          getAllFromStore<CustomerAdvance>(STORES.ADVANCES),
          getAllFromStore<StaffUserItem>(STORES.STAFF),
          getMetadata<AuthUser>("cachedAuthUser"),
        ]);

        if (cachedRooms.length > 0) {
          setRoomsData(ensureUniqueIds(cachedRooms));
          setRoomsLoaded(true);
        }
        if (cachedSauna.length > 0) setSaunaBookings(sortRecentFirst(ensureUniqueIds(cachedSauna), true));
        if (cachedBookings.length > 0) setBookings(sortRecentFirst(ensureUniqueIds(cachedBookings), true));
        if (cachedGuests.length > 0) setInHouseGuests(ensureUniqueIds(cachedGuests));
        if (cachedEvents.length > 0) setConferenceBookings(sortRecentFirst(ensureUniqueIds(cachedEvents), true));
        if (cachedExpenses.length > 0) setExpenses(ensureUniqueIds(cachedExpenses));
        if (cachedRevenues.length > 0) setOtherRevenues(ensureUniqueIds(cachedRevenues));
        if (cachedHistory.length > 0) setDailySalesHistory(cachedHistory);
        if (cachedAdvances.length > 0) setCustomerAdvances(ensureUniqueIds(cachedAdvances));
        if (cachedStaff.length > 0) setStaffUsers(cachedStaff);

        // Restore cached offline session if available
        if (cachedAuth && !currentUser) {
          setCurrentUser(cachedAuth);
        }
      } catch (err) {
        console.warn("Could not hydrate from IndexedDB:", err);
      }
    }
    loadLocalDatabase();
  }, []);

  const fetchStaffUsers = async (): Promise<StaffUserItem[]> => {
    if (!auth.currentUser) return [];
    try {
      const res = await authFetch("/api/admin/users");
      const data = await res.json();
      if (data.success && Array.isArray(data.users)) {
        setStaffUsers(data.users);
        replaceStoreData(STORES.STAFF, data.users).catch(console.error);
        return data.users;
      }
    } catch (e) {
      console.warn("Failed to load live staff users (offline fallback active):", e);
    }
    return [];
  };

  const staffUsersRef = useRef<StaffUserItem[]>([]);
  useEffect(() => {
    staffUsersRef.current = staffUsers;
  }, [staffUsers]);

  // Listen to Firebase auth state & handle offline fallback session
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser && fbUser.email) {
        const lowerEmail = fbUser.email.toLowerCase();
        let userToSet: AuthUser | null = null;

        const found = staffUsersRef.current.find((u) => u.email.toLowerCase() === lowerEmail);
        if (found) {
          userToSet = {
            email: fbUser.email,
            role: found.role,
            uid: fbUser.uid,
            displayName: found.displayName,
          };
        } else {
          try {
            const tokenRes = await fbUser.getIdTokenResult();
            const claimRole = tokenRes.claims?.role as UserRole | undefined;
            if (claimRole) {
              userToSet = {
                email: fbUser.email,
                role: claimRole,
                uid: fbUser.uid,
                displayName: fbUser.displayName || undefined,
              };
            }
          } catch {}

          if (!userToSet) {
            const roster = STAFF_ROSTER[lowerEmail];
            if (roster) {
              userToSet = {
                email: fbUser.email,
                role: roster.role,
                uid: fbUser.uid,
                displayName: roster.displayName,
              };
            } else {
              try {
                const freshList = await fetchStaffUsers();
                const freshFound = freshList.find((u) => u.email.toLowerCase() === lowerEmail);
                if (freshFound) {
                  userToSet = {
                    email: fbUser.email,
                    role: freshFound.role,
                    uid: fbUser.uid,
                    displayName: freshFound.displayName,
                  };
                }
              } catch {}
            }
          }
        }

        if (userToSet) {
          setCurrentUser(userToSet);
          setMetadata("cachedAuthUser", userToSet).catch(console.error);
        }
        fetchStaffUsers().catch(() => {});
      } else {
        // If not logged in on Firebase, only use cached offline session when offline
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          getMetadata<AuthUser>("cachedAuthUser").then((cached) => {
            setCurrentUser(cached || null);
          }).catch(() => setCurrentUser(null));
        } else {
          setCurrentUser(null);
          setMetadata("cachedAuthUser", null).catch(() => {});
        }
      }
      setAuthLoading(false);
    });

    return unsubscribe;
  }, []);

  // Load baseline public rooms catalog
  useEffect(() => {
    fetch("/api/rooms", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(async (data) => {
        if (data.success && Array.isArray(data.rooms)) {
          const pending = await getPendingSyncQueue().catch(() => []);
          const hasPendingRooms = pending.some((item) => item.endpoint.startsWith("/api/rooms"));
          if (hasPendingRooms) {
            return;
          }
          const valid = data.rooms.filter((r: RoomRecord) => r.id);
          setRoomsData(valid);
          replaceStoreData(STORES.ROOMS, valid).catch(console.error);
        }
      })
      .catch((e) => console.warn("Rooms live load failed, using local cache:", e))
      .finally(() => setRoomsLoaded(true));
  }, []);

  const loadInFlightRef = useRef(false);
  const lastLoadAtRef = useRef(0);

  // Comprehensive data loader from backend (authenticated staff)
  const loadAllFromServer = useCallback(async (force = false) => {
    if (!auth.currentUser) return;
    if (loadInFlightRef.current) return;
    if (!force && Date.now() - lastLoadAtRef.current < 4000) return;
    loadInFlightRef.current = true;
    setDataLoading(true);
    try {
      const safeJson = async (res: Response): Promise<any> => {
        try {
          return await res.json();
        } catch {
          return {};
        }
      };

      const [
        roomsRes,
        bookingsRes,
        guestsRes,
        eventsRes,
        expensesRes,
        otherRevRes,
        historyRes,
        saunaRes,
        advancesRes,
      ] = await Promise.all([
        authFetch("/api/rooms"),
        authFetch("/api/bookings"),
        authFetch("/api/guests"),
        authFetch("/api/events"),
        authFetch("/api/expenses"),
        authFetch("/api/otherRevenues"),
        authFetch("/api/reports/history"),
        authFetch("/api/sauna"),
        authFetch("/api/advances"),
      ]);

      const [
        roomsJson,
        bookingsJson,
        guestsJson,
        eventsJson,
        expensesJson,
        otherRevJson,
        historyJson,
        saunaJson,
        advancesJson,
      ] = await Promise.all([
        safeJson(roomsRes),
        safeJson(bookingsRes),
        safeJson(guestsRes),
        safeJson(eventsRes),
        safeJson(expensesRes),
        safeJson(otherRevRes),
        safeJson(historyRes),
        safeJson(saunaRes),
        safeJson(advancesRes),
      ]);

      const pendingQueue = await getPendingSyncQueue().catch(() => []);
      const hasPendingFor = (prefix: string) =>
        pendingQueue.some((item) => item.endpoint.startsWith(prefix));

      if (!hasPendingFor("/api/rooms") && roomsJson.success && Array.isArray(roomsJson.rooms)) {
        const valid = ensureUniqueIds<RoomRecord>(roomsJson.rooms);
        setRoomsData(valid);
        replaceStoreData(STORES.ROOMS, valid).catch(console.error);
      }
      if (!hasPendingFor("/api/bookings") && bookingsJson.success && Array.isArray(bookingsJson.bookings)) {
        const valid = sortRecentFirst(ensureUniqueIds<Booking>(bookingsJson.bookings));
        setBookings(valid);
        replaceStoreData(STORES.BOOKINGS, valid).catch(console.error);
      }
      if (!hasPendingFor("/api/guests") && guestsJson.success && Array.isArray(guestsJson.guests)) {
        const valid = ensureUniqueIds<InHouseGuest>(guestsJson.guests);
        setInHouseGuests(valid);
        replaceStoreData(STORES.GUESTS, valid).catch(console.error);
      }
      if (!hasPendingFor("/api/events") && eventsJson.success && Array.isArray(eventsJson.events)) {
        const valid = sortRecentFirst(ensureUniqueIds<ConferenceBooking>(eventsJson.events));
        setConferenceBookings(valid);
        replaceStoreData(STORES.EVENTS, valid).catch(console.error);
      }
      if (!hasPendingFor("/api/expenses") && expensesJson.success && Array.isArray(expensesJson.expenses)) {
        const valid = ensureUniqueIds<Expense>(expensesJson.expenses);
        setExpenses(valid);
        replaceStoreData(STORES.EXPENSES, valid).catch(console.error);
      }
      if (!hasPendingFor("/api/otherRevenues") && otherRevJson.success && Array.isArray(otherRevJson.otherRevenues)) {
        const valid = ensureUniqueIds<OtherRevenue>(otherRevJson.otherRevenues);
        setOtherRevenues(valid);
        replaceStoreData(STORES.OTHER_REVENUES, valid).catch(console.error);
      }
      if (historyJson.success && Array.isArray(historyJson.entries)) {
        setDailySalesHistory(historyJson.entries);
        replaceStoreData(STORES.SALES_HISTORY, historyJson.entries).catch(console.error);
      }
      if (!hasPendingFor("/api/sauna") && saunaJson.success && Array.isArray(saunaJson.bookings)) {
        const valid = sortRecentFirst(ensureUniqueIds<SaunaBooking>(saunaJson.bookings));
        setSaunaBookings(valid);
        replaceStoreData(STORES.SAUNA, valid).catch(console.error);
      }
      if (!hasPendingFor("/api/advances") && advancesJson.success && Array.isArray(advancesJson.advances)) {
        const valid = ensureUniqueIds<CustomerAdvance>(advancesJson.advances);
        setCustomerAdvances(valid);
        replaceStoreData(STORES.ADVANCES, valid).catch(console.error);
      }
    } catch (e) {
      console.warn("Could not fetch server data (offline fallback active):", e);
    } finally {
      lastLoadAtRef.current = Date.now();
      loadInFlightRef.current = false;
      setDataLoading(false);
    }
  }, []);

  // Drain pending outbox mutations first, then fetch latest data once user is ready
  useEffect(() => {
    if (currentUser && firebaseUser) {
      let cancelled = false;
      (async () => {
        try {
          await syncEngine.processSyncQueue();
        } catch {
          // Non-fatal: loadAllFromServer will skip overwriting pending endpoints
        }
        if (!cancelled) {
          await loadAllFromServer(true);
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [currentUser, firebaseUser, loadAllFromServer]);

  // Hook syncEngine onSyncComplete to reload server data whenever Wi-Fi reconnects and syncs
  useEffect(() => {
    const unsub = syncEngine.onSyncComplete(async () => {
      console.log("[Sync] Wi-Fi synchronization completed. Refreshing server data...");
      await loadAllFromServer(true);
    });
    return unsub;
  }, [loadAllFromServer]);

  // Offline-capable Login
  const login = async (email: string, password: string): Promise<AuthUser> => {
    const lowerEmail = email.toLowerCase().trim();

    // Try online Firebase authentication
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const fbUser = cred.user;

      let role: UserRole | undefined = staffUsers.find((u) => u.email.toLowerCase() === lowerEmail)?.role;
      let displayName: string | undefined = staffUsers.find((u) => u.email.toLowerCase() === lowerEmail)?.displayName;

      if (!role) {
        try {
          const tokenRes = await fbUser.getIdTokenResult();
          const claimRole = tokenRes.claims?.role as UserRole | undefined;
          if (claimRole) {
            role = claimRole;
            displayName = displayName || fbUser.displayName || undefined;
          }
        } catch {}
      }

      if (!role) {
        const roster = STAFF_ROSTER[lowerEmail];
        if (roster) {
          role = roster.role;
          displayName = roster.displayName;
        } else {
          const freshList = await fetchStaffUsers();
          const freshFound = freshList.find((u) => u.email.toLowerCase() === lowerEmail);
          if (freshFound) {
            role = freshFound.role;
            displayName = freshFound.displayName;
          }
        }
      }

      if (!role) {
        await signOut(auth);
        throw new Error("This email is not registered as a staff account.");
      }

      const user: AuthUser = { email: fbUser.email!, role, uid: fbUser.uid, displayName };
      setCurrentUser(user);
      await setMetadata("cachedAuthUser", user);
      return user;
    } catch (err: any) {
      const isOfflineErr =
        err?.code === "auth/network-request-failed" ||
        !navigator.onLine ||
        err?.message?.includes("network");

      if (isOfflineErr) {
        // Offline Authentication Fallback: verify demo password or match already-cached session
        const matchedDemo = DEMO_ACCOUNTS.find(
          (d) => d.email.toLowerCase() === lowerEmail && d.password === password
        );

        if (matchedDemo) {
          const fallbackUser: AuthUser = {
            email: matchedDemo.email,
            role: matchedDemo.role,
            uid: `offline-${Date.now()}`,
            displayName: STAFF_ROSTER[lowerEmail]?.displayName || "Staff (Offline)",
          };
          setCurrentUser(fallbackUser);
          await setMetadata("cachedAuthUser", fallbackUser);
          return fallbackUser;
        }

        const cachedAuth = await getMetadata<AuthUser>("cachedAuthUser").catch(() => null);
        if (cachedAuth && cachedAuth.email.toLowerCase() === lowerEmail) {
          setCurrentUser(cachedAuth);
          return cachedAuth;
        }
      }

      throw err;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch {}
    setCurrentUser(null);
    setFirebaseUser(null);
    await setMetadata("cachedAuthUser", null);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!currentUser?.email) throw new Error("Not authenticated.");
    const res = await authFetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: currentUser.email,
        currentPassword,
        newPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Failed to change password");
    }
  };

  const adminChangePassword = async (targetEmail: string, newPassword: string) => {
    if (currentUser?.role !== "admin" && currentUser?.role !== "manager") {
      throw new Error("Only Admin or Manager can perform password reset overrides.");
    }
    const res = await authFetch("/api/admin/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetEmail, newPassword }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Failed to change password");
    }
  };

  const createStaffUserHandler = async (data: {
    email: string;
    password: string;
    displayName?: string;
    role: UserRole;
  }): Promise<StaffUserItem> => {
    if (currentUser?.role !== "admin") {
      throw new Error("Only Administrators can register new staff accounts.");
    }
    const res = await authFetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const resData = await res.json();
    if (!res.ok || !resData.success) {
      throw new Error(resData.error || "Failed to create staff account");
    }
    await fetchStaffUsers();
    return resData.user;
  };

  const deleteStaffUserHandler = async (uid: string, email?: string): Promise<void> => {
    if (currentUser?.role !== "admin") {
      throw new Error("Only Administrators can delete staff accounts.");
    }
    const params = new URLSearchParams();
    if (uid) params.set("uid", uid);
    if (email) params.set("email", email);
    const res = await authFetch(`/api/admin/users?${params.toString()}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Failed to delete staff user");
    }
    await fetchStaffUsers();
  };

  // ───────────────────────────────────────────────────────────────────────────
  // OFFLINE-SAFE MUTATIONS WITH OUTBOX SYNC QUEUE
  // ───────────────────────────────────────────────────────────────────────────

  const addBooking = (
    bookingData: Omit<Booking, "id" | "status" | "amount"> & {
      amount?: number;
      paymentMethod?: string;
      price?: number;
      days?: number;
      discount?: number;
      status?: BookingStatus;
      email?: string;
      phone?: string;
      advancePaid?: number;
      advanceDate?: string;
      consumedAmount?: number;
      paymentProof?: {
        filename: string;
        contentType: string;
        contentBase64: string;
      };
    }
  ): Booking => {
    const d1 = new Date(bookingData.checkIn);
    const d2 = new Date(bookingData.checkOut);
    const diffTime = d2.getTime() - d1.getTime();
    const days = bookingData.days || Math.max(1, Math.round(diffTime / (1000 * 3600 * 24)) || 1);
    const registeredRoom = roomsData.find(
      (r) =>
        r.type === bookingData.roomType ||
        r.id === (bookingData as any).roomId ||
        r.id === (bookingData as any).roomAssigned
    );
    const categoryPrice = getCategoryPriceStatus(bookingData.roomType, roomsData).price;
    const pricePerNight =
      bookingData.price !== undefined && bookingData.price > 0
        ? bookingData.price
        : registeredRoom?.price && registeredRoom.price > 0
        ? registeredRoom.price
        : categoryPrice ?? 0;
    const roomsCount = bookingData.numberOfRooms || 1;
    const discount = bookingData.discount || 0;
    const calculatedRevenue = Math.max(0, days * pricePerNight * roomsCount - discount);
    const amount = bookingData.amount !== undefined ? bookingData.amount : calculatedRevenue;
    const advancePaid =
      bookingData.advancePaid !== undefined
        ? bookingData.advancePaid
        : bookingData.paymentStatus === "Full Paid"
        ? amount
        : 0;
    const advanceDate = bookingData.advanceDate || bookingData.checkIn || new Date().toISOString().split("T")[0];

    const existingIds = new Set(bookings.map((b) => b.id));
    let generatedId = `HH-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 100).toString().padStart(2, "0")}`;
    while (existingIds.has(generatedId)) {
      generatedId = `HH-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;
    }

    const { paymentProof, ...bookingFields } = bookingData;

    const newBooking: Booking = {
      ...bookingFields,
      numberOfRooms: roomsCount,
      price: pricePerNight,
      days,
      discount,
      id: generatedId,
      status: bookingData.status || "Pending",
      amount,
      advancePaid,
      advanceDate,
      consumedAmount: bookingData.consumedAmount || 0,
      paymentProofName: paymentProof?.filename || bookingData.paymentProofName,
      createdAt: new Date().toISOString(),
    };

    // 1. Update React State
    setBookings((prev) => [newBooking, ...prev]);

    // 2. Persist locally to IndexedDB (without heavy base64 attachment)
    putItemToStore(STORES.BOOKINGS, newBooking).catch(console.error);

    // 3. Queue into Sync Engine (syncs immediately if Wi-Fi connected, or when online)
    const apiPayload = paymentProof ? { ...newBooking, paymentProof } : newBooking;
    syncEngine.queueMutation(
      "/api/bookings",
      "POST",
      apiPayload,
      `Add booking for ${newBooking.guestName} (${newBooking.roomType})`
    ).catch(console.error);

    return newBooking;
  };

  const updateBooking = (id: string, updates: Partial<Booking>) => {
    const existing = bookings.find((b) => b.id === id);
    if (!existing) return;
    const updatedBooking: Booking = { ...existing, ...updates };
    setBookings((prev) => prev.map((b) => (b.id === id ? updatedBooking : b)));

    putItemToStore(STORES.BOOKINGS, updatedBooking).catch(console.error);
    syncEngine.queueMutation(
      "/api/bookings",
      "PUT",
      { id, ...updates },
      `Update booking ${id}`
    ).catch(console.error);
  };

  const deleteBooking = async (id: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== id));
    await deleteItemFromStore(STORES.BOOKINGS, id);
    syncEngine.queueMutation(
      `/api/bookings?id=${encodeURIComponent(id)}`,
      "DELETE",
      null,
      `Delete booking ${id}`
    ).catch(console.error);
  };

  const addConferenceBooking = async (
    booking: Omit<ConferenceBooking, "id" | "status"> & { status?: "Pending" | "Confirmed" | "Completed" | "Declined" }
  ): Promise<ConferenceBooking> => {
    const savedBooking: ConferenceBooking = {
      ...booking,
      id: `CB-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      status: booking.status || "Pending",
      amount: booking.amount || 0,
      createdAt: new Date().toISOString(),
    };

    setConferenceBookings((prev) => [savedBooking, ...prev]);
    await putItemToStore(STORES.EVENTS, savedBooking);

    syncEngine.queueMutation(
      "/api/events",
      "POST",
      savedBooking,
      `Add conference reservation for ${savedBooking.contactName}`
    ).catch(console.error);

    return savedBooking;
  };

  const updateConferenceBooking = async (id: string, updates: Partial<ConferenceBooking>) => {
    const existing = conferenceBookings.find((c) => c.id === id);
    if (!existing) return;
    const updated: ConferenceBooking = { ...existing, ...updates };
    setConferenceBookings((prev) => prev.map((c) => (c.id === id ? updated : c)));

    await putItemToStore(STORES.EVENTS, updated);
    syncEngine.queueMutation(
      "/api/events",
      "PUT",
      { id, ...updates },
      `Update conference ${id}`
    ).catch(console.error);
  };

  const deleteConferenceBooking = async (id: string) => {
    setConferenceBookings((prev) => prev.filter((c) => c.id !== id));
    await deleteItemFromStore(STORES.EVENTS, id);
    syncEngine.queueMutation(
      `/api/events?id=${encodeURIComponent(id)}`,
      "DELETE",
      null,
      `Delete conference ${id}`
    ).catch(console.error);
  };

  const addExpense = (expense: Omit<Expense, "id">) => {
    const newExpense: Expense = {
      ...expense,
      id: `EXP-${Date.now()}`,
    };
    setExpenses((prev) => [newExpense, ...prev]);
    putItemToStore(STORES.EXPENSES, newExpense).catch(console.error);
    syncEngine.queueMutation(
      "/api/expenses",
      "POST",
      newExpense,
      `Record expense: ${newExpense.category} (RWF ${newExpense.amount})`
    ).catch(console.error);
  };

  const deleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    deleteItemFromStore(STORES.EXPENSES, id).catch(console.error);
    syncEngine.queueMutation(
      `/api/expenses?id=${id}`,
      "DELETE",
      null,
      `Delete expense ${id}`
    ).catch(console.error);
  };

  const addOtherRevenue = (revenue: Omit<OtherRevenue, "id">) => {
    const newRevenue: OtherRevenue = {
      ...revenue,
      id: `OREV-${Date.now()}`,
    };
    setOtherRevenues((prev) => [newRevenue, ...prev]);
    putItemToStore(STORES.OTHER_REVENUES, newRevenue).catch(console.error);
    syncEngine.queueMutation(
      "/api/otherRevenues",
      "POST",
      newRevenue,
      `Record other revenue: ${newRevenue.source} (RWF ${newRevenue.amount})`
    ).catch(console.error);
  };

  const deleteOtherRevenue = (id: string) => {
    setOtherRevenues((prev) => prev.filter((r) => r.id !== id));
    deleteItemFromStore(STORES.OTHER_REVENUES, id).catch(console.error);
    syncEngine.queueMutation(
      `/api/otherRevenues?id=${id}`,
      "DELETE",
      null,
      `Delete other revenue ${id}`
    ).catch(console.error);
  };

  const addInHouseGuest = (guest: Omit<InHouseGuest, "id" | "checkedInAt">) => {
    const newGuest: InHouseGuest = {
      ...guest,
      id: `IG-${Date.now()}`,
      checkedInAt: new Date().toISOString(),
    };
    const existingRoom = roomsData.find((r) => r.id === guest.roomAssigned);
    setInHouseGuests((prev) => [newGuest, ...prev]);
    setRoomsData((prev) =>
      prev.map((r) => (r.id === guest.roomAssigned ? { ...r, status: "Occupied" } : r))
    );

    putItemToStore(STORES.GUESTS, newGuest).catch(console.error);
    if (existingRoom) {
      putItemToStore(STORES.ROOMS, { ...existingRoom, status: "Occupied" }).catch(console.error);
    }

    // POST /api/guests updates both InHouseGuests and Room status to Occupied server-side
    syncEngine.queueMutation(
      "/api/guests",
      "POST",
      newGuest,
      `Check-in guest ${newGuest.fullName} into Room ${newGuest.roomAssigned}`
    ).catch(console.error);
  };

  const checkOutGuest = (id: string) => {
    const guest = inHouseGuests.find((g) => g.id === id);
    setInHouseGuests((prev) => prev.filter((g) => g.id !== id));
    deleteItemFromStore(STORES.GUESTS, id).catch(console.error);

    if (guest) {
      const guestNameLower = guest.fullName.toLowerCase().trim();
      const matchedBooking =
        bookings.find(
          (b) =>
            b.status === "Confirmed" &&
            b.guestName.toLowerCase().trim() === guestNameLower &&
            b.checkIn === guest.checkIn
        ) ||
        bookings.find(
          (b) =>
            b.status === "Confirmed" &&
            b.guestName.toLowerCase().trim() === guestNameLower
        );
      if (matchedBooking) {
        updateBooking(matchedBooking.id, { status: "Completed" });
      }

      const existingRoom = roomsData.find((r) => r.id === guest.roomAssigned);
      setRoomsData((prev) =>
        prev.map((r) => (r.id === guest.roomAssigned ? { ...r, status: "Available" } : r))
      );
      if (existingRoom) {
        putItemToStore(STORES.ROOMS, { ...existingRoom, status: "Available" }).catch(console.error);
      }
      // DELETE /api/guests/[id] also resets Room status to Available server-side
      syncEngine.queueMutation(
        `/api/guests/${encodeURIComponent(id)}`,
        "DELETE",
        null,
        `Check out guest ${guest.fullName}`
      ).catch(console.error);
    }
  };

  const updateRoomStatus = (roomId: string, status: RoomStatus) => {
    const existing = roomsData.find((r) => r.id === roomId);
    setRoomsData((prev) => prev.map((r) => (r.id === roomId ? { ...r, status } : r)));
    if (existing) {
      putItemToStore(STORES.ROOMS, { ...existing, status }).catch(console.error);
    }
    syncEngine.queueMutation(
      `/api/rooms/${encodeURIComponent(roomId)}`,
      "PUT",
      { status },
      `Set Room ${roomId} status to ${status}`
    ).catch(console.error);
  };

  const addRoom = async (room: RoomRecord) => {
    setRoomsData((prev) => [...prev, room]);
    await putItemToStore(STORES.ROOMS, room);
    syncEngine.queueMutation(
      "/api/rooms",
      "POST",
      room,
      `Add Room ${room.id} (${room.type})`
    ).catch(console.error);
  };

  const editRoom = async (roomId: string, updates: Partial<RoomRecord>) => {
    const existing = roomsData.find((r) => r.id === roomId);
    if (!existing) return;
    const updated: RoomRecord = { ...existing, ...updates };
    setRoomsData((prev) => prev.map((r) => (r.id === roomId ? updated : r)));
    await putItemToStore(STORES.ROOMS, updated);
    syncEngine.queueMutation(
      `/api/rooms/${encodeURIComponent(roomId)}`,
      "PUT",
      updates,
      `Edit Room ${roomId}`
    ).catch(console.error);
  };

  const deleteRoom = async (roomId: string) => {
    setRoomsData((prev) => prev.filter((r) => r.id !== roomId));
    await deleteItemFromStore(STORES.ROOMS, roomId);
    syncEngine.queueMutation(
      `/api/rooms/${encodeURIComponent(roomId)}`,
      "DELETE",
      null,
      `Delete Room ${roomId}`
    ).catch(console.error);
  };

  const updateCategoryPrice = async (categoryName: string, newPrice: number) => {
    const targetPrice = Math.max(0, Number(newPrice) || 0);
    const cat = findCategoryExact(categoryName);
    const catLower = categoryName.toLowerCase().trim();
    const matchingRooms = roomsData.filter((r) => {
      if (cat) return roomMatchesCategory(r.type, cat);
      const rLower = (r.type || "").toLowerCase().trim();
      return rLower === catLower;
    });

    for (const room of matchingRooms) {
      await editRoom(room.id, { price: targetPrice });
    }
  };

  const uploadAndGenerateReport = () => {
    setIsGeneratingReport(true);
    setDailySalesReport(null);
    setTimeout(() => {
      setDailySalesReport(generateMockReport());
      setIsGeneratingReport(false);
    }, 1500);
  };

  const addSaunaBooking = async (
    booking: Omit<SaunaBooking, "id"> & { id?: string }
  ): Promise<SaunaBooking> => {
    const savedBooking: SaunaBooking = {
      ...booking,
      id: booking.id || `SAUNA-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      status: booking.status || "Pending",
      createdAt: new Date().toISOString(),
    };

    setSaunaBookings((prev) => [savedBooking, ...prev.filter((b) => b.id !== savedBooking.id)]);
    await putItemToStore(STORES.SAUNA, savedBooking);

    syncEngine.queueMutation(
      "/api/sauna",
      "POST",
      savedBooking,
      `Book sauna session for ${savedBooking.guestName}`
    ).catch(console.error);

    return savedBooking;
  };

  const updateSaunaBooking = async (id: string, updates: Partial<SaunaBooking>) => {
    const existing = saunaBookings.find((s) => s.id === id);
    if (!existing) return;
    const updated: SaunaBooking = { ...existing, ...updates };
    setSaunaBookings((prev) => prev.map((s) => (s.id === id ? updated : s)));

    await putItemToStore(STORES.SAUNA, updated);
    syncEngine.queueMutation(
      "/api/sauna",
      "PUT",
      { id, ...updates },
      `Update sauna booking ${id}`
    ).catch(console.error);
  };

  const deleteSaunaBooking = async (id: string) => {
    setSaunaBookings((prev) => prev.filter((s) => s.id !== id));
    await deleteItemFromStore(STORES.SAUNA, id);
    syncEngine.queueMutation(
      `/api/sauna?id=${encodeURIComponent(id)}`,
      "DELETE",
      null,
      `Delete sauna booking ${id}`
    ).catch(console.error);
  };

  const addCustomerAdvance = async (
    advanceData: Omit<CustomerAdvance, "id" | "createdAt">
  ): Promise<CustomerAdvance> => {
    const saved: CustomerAdvance = {
      ...advanceData,
      id: `ADV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      createdAt: new Date().toISOString(),
      balanceRemaining: (advanceData.totalAmount || 0) - (advanceData.consumedAmount || 0),
    };

    setCustomerAdvances((prev) => [saved, ...prev]);
    await putItemToStore(STORES.ADVANCES, saved);

    syncEngine.queueMutation(
      "/api/advances",
      "POST",
      saved,
      `Add customer advance deposit for ${saved.guestName}`
    ).catch(console.error);

    return saved;
  };

  const recordAdvanceConsumption = async (id: string, amountToConsume: number, note?: string) => {
    setCustomerAdvances((prev) =>
      prev.map((a) => {
        if (a.id === id) {
          const newConsumed = (a.consumedAmount || 0) + amountToConsume;
          const newBalance = Math.max(0, (a.totalAmount || 0) - newConsumed);
          const updated = {
            ...a,
            consumedAmount: newConsumed,
            balanceRemaining: newBalance,
            notes: note ? `${a.notes || ""}; ${note}` : a.notes,
          };
          putItemToStore(STORES.ADVANCES, updated).catch(console.error);
          return updated;
        }
        return a;
      })
    );

    syncEngine.queueMutation(
      "/api/advances",
      "PUT",
      { id, addConsumption: amountToConsume, notes: note, appendNote: true },
      `Record advance consumption RWF ${amountToConsume} for ${id}`
    ).catch(console.error);
  };

  const deleteCustomerAdvance = async (id: string) => {
    setCustomerAdvances((prev) => prev.filter((a) => a.id !== id));
    await deleteItemFromStore(STORES.ADVANCES, id);
    syncEngine.queueMutation(
      `/api/advances?id=${encodeURIComponent(id)}`,
      "DELETE",
      null,
      `Delete customer advance ${id}`
    ).catch(console.error);
  };

  return (
    <HotelContext.Provider
      value={{
        currentUser,
        firebaseUser,
        authLoading,
        dataLoading,
        refreshData: () => loadAllFromServer(true),
        login,
        logout,
        changePassword,
        adminChangePassword,
        staffUsers,
        fetchStaffUsers,
        createStaffUser: createStaffUserHandler,
        deleteStaffUser: deleteStaffUserHandler,
        demoAccounts: DEMO_ACCOUNTS,
        bookings,
        addBooking,
        updateBooking,
        deleteBooking,
        conferenceBookings,
        addConferenceBooking,
        updateConferenceBooking,
        deleteConferenceBooking,
        inHouseGuests,
        addInHouseGuest,
        checkOutGuest,
        roomsData,
        roomsLoaded,
        updateRoomStatus,
        addRoom,
        editRoom,
        deleteRoom,
        updateCategoryPrice,
        dailySalesReport,
        dailySalesHistory,
        isGeneratingReport,
        uploadAndGenerateReport,
        expenses,
        addExpense,
        deleteExpense,
        otherRevenues,
        addOtherRevenue,
        deleteOtherRevenue,
        saunaBookings,
        addSaunaBooking,
        updateSaunaBooking,
        deleteSaunaBooking,
        customerAdvances,
        addCustomerAdvance,
        recordAdvanceConsumption,
        deleteCustomerAdvance,
      }}
    >
      {children}
    </HotelContext.Provider>
  );
}

export function useHotel() {
  const context = useContext(HotelContext);
  if (context === undefined) throw new Error("useHotel must be used within a HotelProvider");
  return context;
}

export function useBookings() {
  const { bookings, addBooking } = useHotel();
  return { bookings, addBooking };
}

export { HotelProvider as BookingProvider };
