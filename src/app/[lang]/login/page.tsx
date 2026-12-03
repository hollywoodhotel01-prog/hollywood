"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Eye, EyeOff, AlertCircle, WifiOff, ArrowRight } from "lucide-react";
import { useHotel } from "@/context/HotelContext";
import { useLanguage } from "@/context/LanguageContext";

const roleDashboard: Record<string, string> = {
  admin: "/dashboard",
  manager: "/dashboard",
  cashier: "/dashboard/cashier",
  receptionist: "/dashboard/receptionist",
  accountant: "/dashboard/finance",
};

export default function LoginPage() {
  const { login, currentUser } = useHotel();
  const { lang, dict } = useLanguage();
  const d = dict.login;
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOffline(!navigator.onLine);
      const handleOnline = () => setIsOffline(false);
      const handleOffline = () => setIsOffline(true);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      };
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email, password);
      router.push(`/${lang}${roleDashboard[user.role] ?? "/dashboard"}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("invalid-credential") || msg.includes("wrong-password") || msg.includes("user-not-found")) {
        setError(d.invalidCredentials);
      } else if (msg.includes("not registered as a staff account") || msg.includes("not a registered staff")) {
        setError(
          lang === "rw"
            ? "Iyi imeyili ntabwo yanditse nka konti y'umukozi."
            : "This email is not registered as a staff account."
        );
      } else {
        setError(d.invalidCredentials);
      }
      setLoading(false);
    }
  };

  return (
    <div className="pt-20 min-h-screen bg-white flex items-center justify-center px-4 relative">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none"></div>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gold/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl mb-4 shadow-[0_0_30px_rgba(251,191,36,0.2)] border border-gray-200 overflow-hidden p-1">
              <Image
                src="/logo.png"
                alt="Hollywood Hotel Logo"
                width={72}
                height={72}
                priority
                className="object-cover w-full h-full rounded-xl"
              />
            </div>
            <h1 className="text-3xl font-heading font-black text-black">{d.hotelControlSystem}</h1>
            <p className="text-gray-500 font-medium mt-2">{d.staffAccessOnly}</p>
          </div>

          <div className="bg-white rounded-3xl p-8 shadow-[0_20px_50px_rgba(0,0,0,0.08)] border-2 border-gray-100 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gold"></div>
            {currentUser && (
              <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                    {lang === "rw" ? "Urimo ukoresha konti" : "Already signed in"}
                  </p>
                  <p className="text-xs font-bold text-emerald-900 truncate">
                    {currentUser.email} ({currentUser.role})
                  </p>
                </div>
                <Link
                  href={`/${lang}${roleDashboard[currentUser.role] ?? "/dashboard"}`}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black transition-colors"
                >
                  <span>{lang === "rw" ? "Injira" : "Dashboard"}</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-6">
              {isOffline && (
                <div className="flex items-center gap-2.5 p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs font-bold">
                  <WifiOff size={16} className="text-amber-700 shrink-0" />
                  <span>
                    {lang === "rw"
                      ? "Nta murongo wa interineti: Mushobora kwinjira mukoresheje konti yanyu yabitswe. Amakuru azoherezwa igihe interineti izabonekera."
                      : "Offline Mode: You can sign in using your cached or demo credentials. Data will sync automatically when Wi-Fi connects."}
                  </span>
                </div>
              )}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">{d.emailAddress}</label>
                <input
                  required type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="staff@hollywoodhotel.rw"
                  className="w-full px-5 py-3.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-black focus:bg-white focus:ring-0 focus:border-gold outline-none transition-all font-medium"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">{d.password}</label>
                <div className="relative">
                  <input
                    required type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-5 py-3.5 pr-12 rounded-xl border-2 border-gray-200 bg-gray-50 text-black focus:bg-white focus:ring-0 focus:border-gold outline-none transition-all font-medium"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors">
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="w-full bg-black hover:bg-gray-900 text-white py-4 rounded-xl font-bold text-lg transition-all shadow-[0_10px_20px_rgba(0,0,0,0.15)] hover:shadow-[0_15px_30px_rgba(251,191,36,0.3)] disabled:opacity-70 flex justify-center items-center gap-3 group relative overflow-hidden">
                <span className="relative z-10 flex items-center justify-center">
                  {loading ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span> : d.signIn}
                </span>
                <div className="absolute inset-0 h-full w-full bg-gold/20 scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300 ease-out" />
              </button>
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
