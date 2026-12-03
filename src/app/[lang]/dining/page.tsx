"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  UtensilsCrossed,
  Clock,
  Music,
  Coffee,
  Truck,
  Phone,
  ArrowUpRight,
  Check,
  Flame,
  Wine,
  Sparkles,
  Users,
  MessageCircle,
  Sun,
} from "lucide-react";

const LUXE_EASE = [0.22, 1, 0.36, 1] as const;

type MenuCategoryId = "breakfast" | "mains" | "grill" | "drinks";

interface MenuItem {
  name: string;
  desc: string;
  tag?: string;
}

export default function DiningPage() {
  const params = useParams();
  const lang = (params?.lang as string) || "en";
  const isRw = lang === "rw";

  const [activeTab, setActiveTab] = useState<MenuCategoryId>("mains");

  const menuTabs: { id: MenuCategoryId; label: string }[] = [
    { id: "breakfast", label: isRw ? "Ifunguro rya Mbere" : "Breakfast" },
    { id: "mains", label: isRw ? "Amafunguro Makuru" : "Main Dishes" },
    { id: "grill", label: isRw ? "Inyama n'Imipira" : "Grill & Bites" },
    { id: "drinks", label: isRw ? "Ibinyobwa & Ikawa" : "Drinks & Coffee" },
  ];

  const menuItems: Record<MenuCategoryId, MenuItem[]> = {
    breakfast: [
      {
        name: isRw ? "Ifunguro rya Mbere Ryuzuye" : "Full Hotel Breakfast",
        desc: isRw
          ? "Amagi uko uyifuza, umugati, imbuto, umutobe n'ikawa cyangwa icyayi."
          : "Fresh eggs made your way, warm bread, seasonal fruit, juice, and hot coffee or tea.",
        tag: isRw ? "Bikunzwe" : "Popular",
      },
      {
        name: isRw ? "Imbuto n'Umutobe Bivuye ku Isoko" : "Fresh Fruit & Natural Juice",
        desc: isRw
          ? "Imbuto zisaruye vuba hamwe n'umutobe w'amatunda, umwembe n'inanasi."
          : "Sliced seasonal fruits served with freshly pressed passion, mango, or pineapple juice.",
      },
      {
        name: isRw ? "Amagi n'Imigati Bishyushye" : "Eggs, Omelettes & Pastries",
        desc: isRw
          ? "Omelette z'imboga cyangwa fromage hamwe n'amandazi n'imigati."
          : "Fluffy Spanish or cheese omelettes paired with warm pastries, toast, and pancakes.",
      },
      {
        name: isRw ? "Ikawa y'u Rwanda n'Icyayi" : "Rwandan Coffee & Spiced Tea",
        desc: isRw
          ? "Ikawa nziza y'u Rwanda n'icyayi cy'amata gishyushye."
          : "Freshly brewed local Rwandan coffee, African milk tea, and soothing herbal teas.",
      },
    ],
    mains: [
      {
        name: isRw ? "Ifi ya Tilapia Yokeje" : "Whole Grilled Tilapia",
        desc: isRw
          ? "Ifi nshya yokeje neza, iherekezwa n'ifiriti, umuceri cyangwa ibitoki na salade."
          : "Fresh whole fish seasoned with herbs and lemon, served with chips, rice, or plantains and salad.",
        tag: isRw ? "Bikunzwe Cyane" : "Guest Favorite",
      },
      {
        name: isRw ? "Inkoko Yokeje Cyangwa Itetse" : "Grilled Chicken Platter",
        desc: isRw
          ? "Inkoko yoroshye kandi iryoshye, iherekezwa n'isosi n'ibirungo by'umwimerere."
          : "Tender marinated chicken grilled to perfection with house sauce and your choice of two sides.",
      },
      {
        name: isRw ? "Amafunguro ya Kinyarwanda" : "Local Rwandan Classics",
        desc: isRw
          ? "Isombe, ibitoki, ibirayi, imboga n'inyama zitetse neza nk'izo mu rugo."
          : "Warm, hearty favorites including isombe, matoke, potatoes, fresh greens, and rich beef stew.",
        tag: isRw ? "Umwimerere" : "Local Classic",
      },
      {
        name: isRw ? "Inyama y'Inka mu Isosi" : "Slow-Cooked Beef Stew",
        desc: isRw
          ? "Inyama y'inka itetse neza hamwe n'imboga, igaburwa n'umuceri cyangwa ubugali."
          : "Rich, tender beef simmered with garden vegetables, served hot with steamed rice or mashed potatoes.",
      },
    ],
    grill: [
      {
        name: isRw ? "Burusheti z'Inka n'Ihene" : "Beef & Goat Brochettes",
        desc: isRw
          ? "Burusheti zokeje ku makara ziherekezwa n'ibirayi byokeje cyangwa ifiriti."
          : "Juicy charcoal-grilled skewers served hot with roasted potatoes, plantains, or crispy chips.",
        tag: isRw ? "Bikunzwe" : "Best Seller",
      },
      {
        name: isRw ? "Isahani y'Inshuti (Grill Platter)" : "Shared Grill Platter",
        desc: isRw
          ? "Inyama zitandukanye zokeje, inkoko, ifiriti na salade byo gusangira n'inshuti."
          : "A generous mix of grilled meats, chicken, crispy chips, and dipping sauces made for sharing.",
      },
      {
        name: isRw ? "Samosa & Ifiriti" : "Crispy Samosas & Masala Chips",
        desc: isRw
          ? "Udufunguro tworoshye kandi turyoshye twiza cyane ku binyobwa."
          : "Golden handmade beef or vegetable samosas and spiced chips — perfect with a cold drink.",
      },
      {
        name: isRw ? "Sandwich ya Hollywood" : "Hollywood Club Sandwich",
        desc: isRw
          ? "Umugati w'inkoko, amagi, salade n'ifiriti byoroshye kandi bihaza."
          : "Triple-layer toasted sandwich with grilled chicken, egg, fresh lettuce, tomato, and fries.",
      },
    ],
    drinks: [
      {
        name: isRw ? "Kokiteyile za Hollywood" : "Signature House Cocktails",
        desc: isRw
          ? "Ibinyobwa bivangwa neza n'abahanga bacu — bifite uburyohe buhebuje."
          : "Refreshing cocktails and non-alcoholic mocktails mixed fresh to order at Hollywood Bar.",
        tag: isRw ? "Bishya" : "Bar Special",
      },
      {
        name: isRw ? "Inzoga Zikonje Cyane" : "Ice-Cold Local & Imported Beers",
        desc: isRw
          ? "Inzoga zose zikunzwe zikonje neza, ziboneka buri munsi."
          : "All your favorite Rwandan and international beers served chilled straight from the cooler.",
      },
      {
        name: isRw ? "Vino n'Ibinyobwa Bikomeye" : "Fine Wines & Premium Spirits",
        desc: isRw
          ? "Vino zitukura n'izera hamwe na whisky zizewe z'ubwoko bwiza."
          : "A carefully chosen selection of red and white wines, whiskies, gins, and classic spirits.",
      },
      {
        name: isRw ? "Umutobe w'Imbuto & Soda" : "Fresh Juices & Soft Drinks",
        desc: isRw
          ? "Umutobe w'imbuto z'umwimerere, amazi akonje na soda z'ubwoko bwose."
          : "100% fresh tropical juices, sparkling water, smoothies, and ice-cold sodas.",
      },
    ],
  };

  const mealHours = [
    {
      name: isRw ? "Ifunguro rya Mbere" : "Breakfast",
      time: "6:00 AM – 10:30 AM",
      note: isRw ? "Ikawa, imbuto n'amafunguro ashyushye" : "Hot plates, fruit, juice & coffee",
    },
    {
      name: isRw ? "Ifunguro rya Saa Sita" : "Lunch",
      time: "12:30 PM – 3:00 PM",
      note: isRw ? "Amafunguro ya Kinyarwanda n'ayo hanze" : "Fresh local & international dishes",
    },
    {
      name: isRw ? "Ifunguro rya Nijoro" : "Dinner",
      time: "6:30 PM – 10:30 PM",
      note: isRw ? "Inyama zokeje, ifi n'amafunguro y'ijoro" : "Grilled specials, fish & evening meals",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#11110F]">
      {/* 1. HERO SECTION */}
      <section className="relative min-h-[78vh] flex items-end pt-28 pb-14 sm:pb-20 px-5 sm:px-8 lg:px-10 overflow-hidden bg-[#11110F]">
        <Image
          src="/hollywood-bar.webp"
          alt="Hollywood Hotel outdoor dining terrace and lounge at sunset in Rwimiyaga, Nyagatare"
          fill
          preload
          quality={90}
          sizes="100vw"
          className="object-cover object-center scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0B] via-[#0D0D0B]/55 to-[#0D0D0B]/35" />

        <div className="relative z-10 max-w-7xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: LUXE_EASE }}
            className="max-w-3xl"
          >
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E6BC63]" />
              <span className="text-[11px] uppercase tracking-[0.26em] text-[#FAF8F4] font-medium">
                {isRw ? "Amafunguro n'Ibinyobwa" : "Restaurant, Bar & Catering"}
              </span>
            </div>

            <h1 className="font-heading font-normal text-4xl sm:text-6xl lg:text-[68px] text-[#FAF8F4] tracking-[-0.02em] leading-[1.05] mb-5">
              {isRw ? "Fungura, Nywa" : "Good Food,"}{" "}
              <span className="italic text-[#E6BC63]">
                {isRw ? "Wishime." : "Great Times."}
              </span>
            </h1>

            <p className="text-[#FAF8F4]/80 text-base sm:text-xl font-light max-w-xl leading-relaxed mb-8">
              {isRw
                ? "Amafunguro meza atetse buri munsi, ibinyobwa bikonje n'umuziki mwiza muri Hollywood Hotel."
                : "Fresh meals cooked every day, ice-cold drinks, and warm hospitality — whether you are staying with us or just stopping by."}
            </p>

            {/* Quick Navigation Pills */}
            <div className="flex flex-wrap items-center gap-3 mb-12">
              <a
                href="#restaurant"
                className="inline-flex items-center gap-2 bg-[#FAF8F4] hover:bg-[#E6BC63] text-[#11110F] px-6 py-3 rounded-full text-xs uppercase tracking-[0.2em] font-semibold transition-colors"
              >
                <UtensilsCrossed size={14} />
                <span>{isRw ? "Resitora" : "Restaurant"}</span>
              </a>
              <a
                href="#bar"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur-md text-[#FAF8F4] border border-white/20 px-6 py-3 rounded-full text-xs uppercase tracking-[0.2em] font-medium transition-colors"
              >
                <Wine size={14} className="text-[#E6BC63]" />
                <span>Hollywood Bar</span>
              </a>
              <a
                href="#menu"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur-md text-[#FAF8F4] border border-white/20 px-6 py-3 rounded-full text-xs uppercase tracking-[0.2em] font-medium transition-colors"
              >
                <span>{isRw ? "Ibyo Duteka" : "See Menu"}</span>
              </a>
              <a
                href="#catering"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur-md text-[#FAF8F4] border border-white/20 px-6 py-3 rounded-full text-xs uppercase tracking-[0.2em] font-medium transition-colors"
              >
                <span>{isRw ? "Ibirori" : "Catering"}</span>
              </a>
            </div>
          </motion.div>

          {/* Daily Opening Hours Strip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: LUXE_EASE }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-white/15"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <Sun size={16} className="text-[#E6BC63]" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-white/60">
                  {isRw ? "Ifunguro rya Mbere" : "Daily Breakfast"}
                </p>
                <p className="text-sm font-medium text-white">6:00 AM – 10:30 AM</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <UtensilsCrossed size={16} className="text-[#E6BC63]" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-white/60">
                  {isRw ? "Saa Sita & Nijoro" : "Lunch & Dinner"}
                </p>
                <p className="text-sm font-medium text-white">12:30 PM – 10:30 PM</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <Music size={16} className="text-[#E6BC63]" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-white/60">
                  Hollywood Bar
                </p>
                <p className="text-sm font-medium text-white">4:00 PM – 2:00 AM</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. THE RESTAURANT SECTION */}
      <section
        id="restaurant"
        className="scroll-mt-24 py-20 sm:py-28 px-5 sm:px-8 lg:px-10 bg-[#FAF8F4]"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left: Clean Restaurant Photo */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.8, ease: LUXE_EASE }}
            className="lg:col-span-6 relative"
          >
            <div className="relative aspect-[4/3] rounded-[28px] overflow-hidden shadow-[0_24px_70px_rgba(17,17,15,0.1)] bg-[#EAE4D9]">
              <Image
                src="/lunch.png"
                alt="Hollywood Hotel bright indoor restaurant dining hall with set tables"
                fill
                quality={85}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover hover:scale-[1.03] transition-transform duration-700"
              />
            </div>

            {/* Floating simple info pill */}
            <div className="mt-4 sm:mt-0 sm:absolute sm:-bottom-6 sm:right-6 bg-[#11110F] text-[#FAF8F4] px-6 py-4 rounded-2xl shadow-xl border border-white/10 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-[#D4A441]/20 flex items-center justify-center shrink-0">
                <Sparkles size={18} className="text-[#E6BC63]" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  {isRw ? "Imbere & Mu Busitani" : "Indoor & Garden Seating"}
                </p>
                <p className="text-[11px] text-white/65">
                  {isRw ? "Ikaze kuri bose — n'abashyitsi baturutse hanze" : "Open to hotel guests & walk-in visitors"}
                </p>
              </div>
            </div>
          </motion.div>

          {/* Right: Restaurant Details & Meal Times */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.8, delay: 0.1, ease: LUXE_EASE }}
            className="lg:col-span-6"
          >
            <span className="text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-semibold block mb-3">
              {isRw ? "Resitora Yacu" : "Main Restaurant"}
            </span>
            <h2 className="font-heading font-normal text-3xl sm:text-5xl text-[#11110F] tracking-[-0.02em] leading-[1.08] mb-5">
              {isRw ? "Amafunguro Meza," : "Fresh Food,"}{" "}
              <span className="italic text-[#143326]">
                {isRw ? "Atetse Buri Munsi" : "Made Daily"}
              </span>
            </h2>
            <p className="text-[#11110F]/70 text-base sm:text-lg font-light leading-relaxed mb-8">
              {isRw
                ? "Ngwino ufate ifunguro rya mu gitondo, irya saa sita cyangwa irya nijoro hamwe n'umuryango n'inshuti. Abateksi bacu bategura amafunguro ya Kinyarwanda n'ay'amahanga bakoresheje ibiribwa bishya."
                : "Sit down for a warm breakfast, an easy lunch, or a relaxed dinner with family and friends. Our chefs prepare tasty Rwandan classics and popular international dishes using fresh local ingredients."}
            </p>

            {/* Meal Schedule Card */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#11110F]/[0.08] shadow-sm space-y-4 mb-7">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-[#9A7426] font-semibold pb-2 border-b border-[#11110F]/[0.06]">
                <Clock size={14} />
                <span>{isRw ? "Amasaha yo Gufungura" : "Serving Hours"}</span>
              </div>
              {mealHours.map((meal, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3.5 last:pb-0 border-b last:border-b-0 border-[#11110F]/[0.06]"
                >
                  <div>
                    <p className="font-semibold text-[#11110F] text-sm sm:text-base">
                      {meal.name}
                    </p>
                    <p className="text-xs text-[#11110F]/55">{meal.note}</p>
                  </div>
                  <span className="text-sm font-medium text-[#143326] bg-[#F2EDE4] px-3.5 py-1 rounded-full w-fit">
                    {meal.time}
                  </span>
                </div>
              ))}
            </div>

            {/* 3 Simple Promises */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                isRw ? "Ibiribwa bishya buri munsi" : "Fresh local ingredients",
                isRw ? "Serivisi yihuse kandi nziza" : "Friendly, fast service",
                isRw ? "Kugaburirwa mu cyumba" : "Room service available",
              ].map((perk, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#11110F]/80 bg-[#F2EDE4]/70 px-3.5 py-2.5 rounded-xl"
                >
                  <Check size={14} className="text-[#143326] shrink-0" />
                  <span>{perk}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3. INTERACTIVE MENU HIGHLIGHTS */}
      <section
        id="menu"
        className="scroll-mt-24 py-20 sm:py-28 px-5 sm:px-8 lg:px-10 bg-white border-y border-[#11110F]/[0.06]"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
            <span className="text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-semibold block mb-3">
              {isRw ? "Ibyo Dutegura" : "Taste of Our Kitchen"}
            </span>
            <h2 className="font-heading font-normal text-3xl sm:text-5xl text-[#11110F] tracking-[-0.02em] leading-[1.08] mb-4">
              {isRw ? "Reba Ibyo" : "Popular"}{" "}
              <span className="italic text-[#143326]">
                {isRw ? "Dukunda Guteka" : "Menu Picks"}
              </span>
            </h2>
            <p className="text-[#11110F]/65 text-base font-light">
              {isRw
                ? "Hitamo icyiciro urebe amwe mu mafunguro n'ibinyobwa bikunzwe cyane."
                : "Browse a few of our guests' favorite meals, grilled bites, and refreshing drinks."}
            </p>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap justify-center gap-2 sm:gap-3 mb-10">
            {menuTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-5 sm:px-6 py-2.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#11110F] text-[#FAF8F4] shadow-md"
                      : "bg-[#FAF8F4] text-[#11110F]/70 hover:text-[#11110F] hover:bg-[#F2EDE4] border border-[#11110F]/[0.08]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Animated Menu Grid */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: LUXE_EASE }}
              className="grid grid-cols-1 md:grid-cols-2 gap-5"
            >
              {menuItems[activeTab].map((item, idx) => (
                <div
                  key={idx}
                  className="group p-6 sm:p-7 rounded-2xl bg-[#FAF8F4] hover:bg-[#F2EDE4]/80 border border-[#11110F]/[0.07] transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <h3 className="font-heading text-xl sm:text-2xl font-medium text-[#11110F]">
                        {item.name}
                      </h3>
                      {item.tag && (
                        <span className="text-[10px] uppercase tracking-[0.18em] font-semibold px-2.5 py-1 rounded-full bg-[#D4A441]/15 text-[#9A7426] shrink-0">
                          {item.tag}
                        </span>
                      )}
                    </div>
                    <p className="text-sm sm:text-[15px] text-[#11110F]/65 font-light leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </motion.div>
          </AnimatePresence>

          <p className="text-center text-xs sm:text-sm text-[#11110F]/55 mt-8">
            {isRw
              ? "Ufite ibyo utarya cyangwa wifuza gutekerwa mu buryo bwihariye? Bwira umukozi wacu, tuzabigutegurira."
              : "Have a special food request or vegetarian preference? Just let our staff know — we are happy to help."}
          </p>
        </div>
      </section>

      {/* 4. HOLLYWOOD BAR & LOUNGE (DARK LUXURY SHOWCASE) */}
      <section
        id="bar"
        className="scroll-mt-24 py-20 sm:py-28 px-5 sm:px-8 lg:px-10 bg-[#11110F] text-[#FAF8F4] relative overflow-hidden"
      >
        {/* Subtle ambient gold glow */}
        <div className="pointer-events-none absolute -top-40 right-0 w-[480px] h-[480px] rounded-full bg-[#D4A441]/10 blur-[120px]" />

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Copy */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.8, ease: LUXE_EASE }}
              className="lg:col-span-5"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 mb-5">
                <Music size={13} className="text-[#E6BC63]" />
                <span className="text-[11px] uppercase tracking-[0.22em] text-[#E6BC63] font-medium">
                  {isRw ? "Buri Munsi · 4:00 PM – 2:00 AM" : "Open Daily · 4:00 PM – 2:00 AM"}
                </span>
              </div>

              <h2 className="font-heading font-normal text-3xl sm:text-5xl text-white tracking-[-0.02em] leading-[1.08] mb-5">
                Hollywood{" "}
                <span className="italic text-[#E6BC63]">Bar &amp; Lounge</span>
              </h2>

              <p className="text-white/70 text-base sm:text-lg font-light leading-relaxed mb-8">
                {isRw
                  ? "Ahantu heza ho gusangira n'inshuti, gukina biliyari, kureba umupira no kumva umuziki mwiza. Muri weekend tuba dufite aba-DJ bacuranga imiziki ishishikaje."
                  : "The favorite spot in town to relax after work, meet friends, play a game of pool, and enjoy cold drinks. On weekends, live DJs keep the energy going all night."}
              </p>

              {/* 4 Clean Highlight Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-8">
                {[
                  {
                    icon: Flame,
                    title: isRw ? "Happy Hour" : "Daily Happy Hour",
                    sub: "5:00 PM – 7:00 PM",
                  },
                  {
                    icon: Music,
                    title: isRw ? "Aba-DJ & Umuziki" : "Live Weekend DJs",
                    sub: isRw ? "Umuziki mwiza buri cyumweru" : "Great music all week long",
                  },
                  {
                    icon: Wine,
                    title: isRw ? "Ibinyobwa Byose" : "Cold Drinks & Cocktails",
                    sub: isRw ? "Inzoga, vino na kokiteyile" : "Beers, wines, spirits & mocktails",
                  },
                  {
                    icon: Users,
                    title: isRw ? "Biliyari & VIP" : "Pool Table & VIP Seats",
                    sub: isRw ? "Inyama zokeje n'aho kwicara" : "Grilled bites & table service",
                  },
                ].map((feature, idx) => {
                  const Icon = feature.icon;
                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-white/[0.05] border border-white/10"
                    >
                      <Icon size={18} className="text-[#E6BC63] mb-2.5" />
                      <p className="text-sm font-semibold text-white">{feature.title}</p>
                      <p className="text-xs text-white/60 mt-0.5">{feature.sub}</p>
                    </div>
                  );
                })}
              </div>

              <a
                href="tel:+250788876479"
                className="inline-flex items-center gap-2.5 bg-[#E6BC63] hover:bg-[#d4a441] text-[#11110F] px-7 py-3.5 rounded-full text-xs uppercase tracking-[0.2em] font-semibold transition-colors"
              >
                <Phone size={14} />
                <span>{isRw ? "Fata Ameza ya VIP" : "Book a VIP Table"}</span>
              </a>
            </motion.div>

            {/* Right: Real Bar Photo Collage */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.8, delay: 0.1, ease: LUXE_EASE }}
              className="lg:col-span-7 space-y-4"
            >
              {/* Main Bar Counter Photo */}
              <div className="relative aspect-[16/10] rounded-[24px] overflow-hidden border border-white/10 shadow-2xl">
                <Image
                  src="/bar.webp"
                  alt="Hollywood Bar counter stocked with chilled beers, wines, and spirits"
                  fill
                  quality={85}
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover hover:scale-[1.03] transition-transform duration-700"
                />
              </div>

              {/* Two Supporting Real Photos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="relative aspect-[16/10] rounded-[20px] overflow-hidden border border-white/10">
                  <Image
                    src="/Sunlit-Hotel-Bar-with-Pool-Table.webp"
                    alt="Spacious Hollywood Hotel open-air lounge with pool table and seating"
                    fill
                    quality={85}
                    sizes="(max-width: 640px) 100vw, 29vw"
                    className="object-cover hover:scale-[1.04] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-4 text-xs font-medium text-white">
                    {isRw ? "Aho Gukinira Biliyari" : "Lounge & Pool Table"}
                  </span>
                </div>

                <div className="relative aspect-[16/10] rounded-[20px] overflow-hidden border border-white/10">
                  <Image
                    src="/drinks.png"
                    alt="Evening cocktail bar ambiance with warm lighting"
                    fill
                    quality={85}
                    sizes="(max-width: 640px) 100vw, 29vw"
                    className="object-cover hover:scale-[1.04] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-4 text-xs font-medium text-white">
                    {isRw ? "Ibinyobwa bya Nijoro" : "Evening Drinks & Music"}
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 5. CONFERENCE BREAKS & OUTSIDE CATERING */}
      <section
        id="catering"
        className="scroll-mt-24 py-20 sm:py-28 px-5 sm:px-8 lg:px-10 bg-[#FAF8F4]"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-[11px] uppercase tracking-[0.28em] text-[#9A7426] font-semibold block mb-3">
              {isRw ? "Inama n'Ibirori" : "Groups & Events"}
            </span>
            <h2 className="font-heading font-normal text-3xl sm:text-5xl text-[#11110F] tracking-[-0.02em] leading-[1.08] mb-4">
              {isRw ? "Amafunguro y'Inama" : "Meeting Breaks &"}{" "}
              <span className="italic text-[#143326]">
                {isRw ? "n'Ibirori" : "Outside Catering"}
              </span>
            </h2>
            <p className="text-[#11110F]/65 text-base font-light">
              {isRw
                ? "Waba ufite inama muri hoteli cyangwa ubukwe ahandi, ikipe yacu irategura kandi ikagabura amafunguro meza ku gihe."
                : "Hosting a meeting at the hotel or planning a wedding somewhere else? Our kitchen team takes care of all the food and drinks."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Card 1: Conference Coffee & Lunch Breaks */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, ease: LUXE_EASE }}
              className="bg-white rounded-[28px] overflow-hidden border border-[#11110F]/[0.08] shadow-sm flex flex-col"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAE4D9]">
                <Image
                  src="/salle.webp"
                  alt="Hollywood Hotel conference room ready for meetings and coffee breaks"
                  fill
                  quality={85}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover hover:scale-[1.03] transition-transform duration-700"
                />
                <div className="absolute top-4 left-4 inline-flex items-center gap-2 bg-[#11110F]/80 backdrop-blur-md text-white px-3.5 py-1.5 rounded-full text-xs font-medium">
                  <Coffee size={13} className="text-[#E6BC63]" />
                  <span>{isRw ? "Inama & Amahugurwa" : "Meetings & Workshops"}</span>
                </div>
              </div>

              <div className="p-7 sm:p-9 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-heading text-2xl sm:text-3xl font-normal text-[#11110F] mb-3">
                    {isRw ? "Ikawa n'Amafunguro y'Inama" : "Conference Coffee Breaks"}
                  </h3>
                  <p className="text-[#11110F]/65 text-sm sm:text-base font-light leading-relaxed mb-6">
                    {isRw
                      ? "Tuma abitabiriye inama yawe bakomeza kugira imbaraga. Dutanga ikawa, icyayi, amandazi, imbuto n'ifunguro rya saa sita ku isaha wifuza."
                      : "Keep your team fresh and focused during meetings. We serve hot coffee, tea, fresh snacks, fruit, and full buffet lunches right on your schedule."}
                  </p>
                  <ul className="space-y-2.5 mb-8">
                    {[
                      isRw ? "Ikawa y'u Rwanda n'icyayi bishyushye" : "Fresh Rwandan coffee & hot tea",
                      isRw ? "Imigati, cake, samosa n'imbuto" : "Pastries, sandwiches, samosas & fresh fruit",
                      isRw ? "Amazi yo kunywa n'umutobe" : "Bottled water & natural fruit juices",
                      isRw ? "Bitangwa ku isaha y'inama yawe" : "Served right on time for every break",
                    ].map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2.5 text-sm text-[#11110F]/80">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D4A441] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/${lang}/conference`}
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-[#11110F] hover:text-[#9A7426] transition-colors group"
                >
                  <span>{isRw ? "Reba Ibyumba by'Inama" : "Explore Conference Spaces"}</span>
                  <ArrowUpRight size={15} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </Link>
              </div>
            </motion.div>

            {/* Card 2: Outside Catering */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.1, ease: LUXE_EASE }}
              className="bg-white rounded-[28px] overflow-hidden border border-[#11110F]/[0.08] shadow-sm flex flex-col"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAE4D9]">
                <Image
                  src="/food.png"
                  alt="Hollywood Hotel buffet and outside catering spread for events and weddings"
                  fill
                  quality={85}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover hover:scale-[1.03] transition-transform duration-700"
                />
                <div className="absolute top-4 left-4 inline-flex items-center gap-2 bg-[#143326]/90 backdrop-blur-md text-white px-3.5 py-1.5 rounded-full text-xs font-medium">
                  <Truck size={13} className="text-[#E6BC63]" />
                  <span>{isRw ? "Tugera Aho Uri Hose" : "We Come to Your Venue"}</span>
                </div>
              </div>

              <div className="p-7 sm:p-9 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-heading text-2xl sm:text-3xl font-normal text-[#11110F] mb-3">
                    {isRw ? "Guteka mu Birori (Outside Catering)" : "Outside Catering"}
                  </h3>
                  <p className="text-[#11110F]/65 text-sm sm:text-base font-light leading-relaxed mb-6">
                    {isRw
                      ? "Tuzana uburyohe bwa Hollywood Hotel mu bukwe bwawe, ibirori cyangwa inama aho uri hose i Nyagatare no mu Ntara y'Iburasirazuba."
                      : "Bring Hollywood Hotel food to your wedding, party, or office event anywhere in Nyagatare and Eastern Province. Tell us your guest count and budget — we handle the rest."}
                  </p>
                  <ul className="space-y-2.5 mb-8">
                    {[
                      isRw ? "Ubukwe, iminsi mikuru n'ibirori by'umuryango" : "Weddings, birthdays & family celebrations",
                      isRw ? "Inama z'ibigo n'imiryango (NGOs & Offices)" : "Office lunches, NGOs & corporate events",
                      isRw ? "Amafunguro ategurwa ukurikije ingengo y'imari" : "Custom menus built around your budget",
                      isRw ? "Ibikoresho byose n'abakozi bo kugabura" : "Full buffet setup & friendly service staff",
                    ].map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2.5 text-sm text-[#11110F]/80">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#143326] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/${lang}/contact`}
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-[#11110F] hover:text-[#9A7426] transition-colors group"
                >
                  <span>{isRw ? "Saba Igiciro cy'Ibirori" : "Request a Catering Quote"}</span>
                  <ArrowUpRight size={15} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 6. SIMPLE BOTTOM CTA BANNER */}
      <section className="pb-20 sm:pb-28 px-5 sm:px-8 lg:px-10 bg-[#FAF8F4]">
        <div className="max-w-7xl mx-auto">
          <div className="rounded-[32px] bg-[#143326] text-[#FAF8F4] px-7 py-12 sm:px-14 sm:py-16 text-center relative overflow-hidden">
            <div className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full bg-[#E6BC63]/15 blur-[90px]" />

            <div className="relative z-10 max-w-2xl mx-auto">
              <span className="text-[11px] uppercase tracking-[0.28em] text-[#E6BC63] font-semibold block mb-3">
                {isRw ? "Ikaze Buri Munsi" : "Walk-Ins Welcome Daily"}
              </span>
              <h2 className="font-heading font-normal text-3xl sm:text-5xl text-white tracking-[-0.02em] leading-[1.08] mb-4">
                {isRw ? "Witeguye Gusangira" : "Ready to Eat"}{" "}
                <span className="italic text-[#E6BC63]">
                  {isRw ? "Natwe?" : "With Us?"}
                </span>
              </h2>
              <p className="text-white/75 text-base sm:text-lg font-light mb-8">
                {isRw
                  ? "Ngwino igihe icyo ari cyo cyose, cyangwa uduhamagare ufate ameza y'itsinda ryawe."
                  : "Stop by anytime for a meal or drink, or call us to save a table for your group."}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3.5">
                <a
                  href="tel:+250788876479"
                  className="inline-flex items-center gap-2.5 bg-[#FAF8F4] hover:bg-[#E6BC63] text-[#11110F] px-7 py-3.5 rounded-full text-xs uppercase tracking-[0.18em] font-semibold transition-colors"
                >
                  <Phone size={14} />
                  <span>+250 788 876 479</span>
                </a>
                <a
                  href="https://wa.me/250788876479"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white px-7 py-3.5 rounded-full text-xs uppercase tracking-[0.18em] font-medium transition-colors"
                >
                  <MessageCircle size={14} className="text-[#E6BC63]" />
                  <span>WhatsApp</span>
                </a>
                <Link
                  href={`/${lang}/contact`}
                  className="inline-flex items-center gap-2 text-white/80 hover:text-white px-4 py-3 text-xs uppercase tracking-[0.18em] font-medium transition-colors"
                >
                  <span>{isRw ? "Twandikire" : "Contact Us"}</span>
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
