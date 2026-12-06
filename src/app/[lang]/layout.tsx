import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "../globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B0B0B",
  colorScheme: "dark light",
};
import { BookingProvider } from "@/context/BookingContext";
import { FinanceProvider } from "@/context/FinanceContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { PwaInstallProvider } from "@/context/PwaInstallContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";
import { getDictionary, Locale } from "@/dictionaries";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isKinyarwanda = lang === "rw";

  const title = isKinyarwanda
    ? "Hollywood Hotel | Hoteli ya Mbere i Nyagatare & Mu Ntara y'Iburasirazuba, Rwanda"
    : "Hollywood Hotel | Best Hotel in Nyagatare & Hotels in Eastern Province, Rwanda";

  const description = isKinyarwanda
    ? "Hitamo Hollywood Hotel — hoteli ya mbere i Nyagatare (best hotel in Nyagatare, Hollywood in Nyagatare hotels) no mu Ntara y'Iburasirazuba (hotels in Eastern Province, Rwanda) ku Muhanda wa Kagitumba, Rwimiyaga hafi ya Pariki y'Akagera."
    : "Rated the best hotel in Nyagatare & premier choice among hotels in Eastern Province, Rwanda. Located on Kagitumba Road, Rwimiyaga, Nyagatare District — Hollywood in Nyagatare hotels leader offering luxury suites, conference halls, wedding marquee, Hollywood Bar, pool & spa.";

  return {
    metadataBase: new URL("https://hollywoodhotel.rw"),
    title: {
      default: title,
      template: "%s | Hollywood Hotel — Best Hotel in Nyagatare & Eastern Province",
    },
    description,
    applicationName: "Hollywood Hotel",
    authors: [{ name: "Hollywood Hotel", url: "https://hollywoodhotel.rw" }],
    creator: "Hollywood Hotel",
    publisher: "Hollywood Hotel",
    category: "travel",
    keywords: [
      "hotels in eastern province",
      "hotels in eastern province rwanda",
      "best hotels in eastern province rwanda",
      "eastern province rwanda hotels",
      "luxury hotel eastern province rwanda",
      "hoteli mu ntara y'iburasirazuba",
      "hotels near akagera national park",
      "gatsibo kayonza nyagatare hotels",
      "rwamagana kayonza nyagatare hotel",
      "hollywood in nyagatare hotels",
      "hollywood hotel nyagatare",
      "hollywood in nyagatare",
      "Hollywood Hotel",
      "Hollywood Hotel Eastern Province",
      "Hollywood Hotel Rwanda",
      "Hollywood Hotel Rwimiyaga",
      "Rwimiyaga hotel",
      "Hotel in Rwimiyaga",
      "Nyagatare hotel Rwanda",
      "Nyagatare hotels",
      "hotels in nyagatare rwanda",
      "best hotel in nyagatare",
      "Kagitumba Road hotel",
      "Kagitumba Road Rwimiyaga Nyagatare District Eastern Province Rwanda",
      "Eastern Province Rwanda hotel",
      "Luxury hotel Rwanda",
      "Rwanda hotel booking",
      "Rwimiyaga accommodation",
      "Hollywood Bar",
      "Hollywood Hotel conference hall",
      "Rwanda luxury suites",
      "Best hotel in Rwimiyaga Nyagatare",
      "Hollywood suites Rwanda",
    ],
    alternates: {
      canonical: `/${lang}`,
      languages: {
        en: "/en",
        rw: "/rw",
        "x-default": "/en",
      },
    },
    openGraph: {
      type: "website",
      locale: isKinyarwanda ? "rw_RW" : "en_US",
      alternateLocale: [isKinyarwanda ? "en_US" : "rw_RW"],
      url: `https://hollywoodhotel.rw/${lang}`,
      siteName: "Hollywood Hotel",
      title,
      description,
      images: [
        {
          url: "/hero.webp",
          width: 1200,
          height: 630,
          alt: "Hollywood Hotel - Premier Luxury Accommodation in Rwimiyaga, Rwanda",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/hero.webp"],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    icons: {
      icon: [
        { url: "/icon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/icon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/icon/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
        { url: "/favicon.ico", sizes: "any" },
      ],
      shortcut: ["/icon/favicon.ico"],
      apple: [
        { url: "/icon/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
      other: [
        {
          rel: "apple-touch-icon-precomposed",
          url: "/icon/apple-touch-icon.png",
        },
      ],
    },
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      title: "Hollywood Hotel",
      statusBarStyle: "black",
    },
    other: {
      "apple-mobile-web-app-capable": "yes",
      "mobile-web-app-capable": "yes",
      "geo.region": "RW-02",
      "geo.placename": "Rwimiyaga, Nyagatare District, Eastern Province, Rwanda",
      "geo.position": "-1.45;30.43",
      ICBM: "-1.45, 30.43",
    },
  };
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}>) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Hotel",
        "@id": "https://hollywoodhotel.rw/#hotel",
        "name": "Hollywood Hotel",
        "alternateName": [
          "Hollywood Hotel Nyagatare",
          "Hollywood Hotel Rwimiyaga"
        ],
        "url": "https://hollywoodhotel.rw",
        "logo": "https://hollywoodhotel.rw/logo.png",
        "hasMap": "https://www.google.com/maps?q=Hollywood+Hotel+Rwimiyaga+Nyagatare+Eastern+Province+Rwanda",
        "image": [
          "https://hollywoodhotel.rw/hero.webp",
          "https://hollywoodhotel.rw/night.webp",
          "https://hollywoodhotel.rw/evening.webp",
          "https://hollywoodhotel.rw/front.webp",
          "https://hollywoodhotel.rw/hollywood-bar.webp",
          "https://hollywoodhotel.rw/spring.webp",
          "https://hollywoodhotel.rw/vip.webp",
          "https://hollywoodhotel.rw/bed.webp",
          "https://hollywoodhotel.rw/lux.webp",
          "https://hollywoodhotel.rw/sta.webp",
          "https://hollywoodhotel.rw/balcony.webp",
          "https://hollywoodhotel.rw/garden.webp",
          "https://hollywoodhotel.rw/weed.webp",
          "https://hollywoodhotel.rw/salle.webp",
          "https://hollywoodhotel.rw/sauna.webp",
          "https://hollywoodhotel.rw/gym.webp",
          "https://hollywoodhotel.rw/bar.webp"
        ],
        "description":
          "Flagship luxury hotel among hotels in Eastern Province, Rwanda, located on Kagitumba Road, Rwimiyaga, Nyagatare District. Offering 100+ luxury rooms & suites, conference & event halls, wedding marquee, Hollywood Bar, wellness spa, sauna, swimming pool, and seamless access to Akagera National Park, Gatsibo, Kayonza, and Kagitumba Border.",
        "telephone": "+250788876479",
        "email": "hollywoodhotel01@gmail.com",
        "priceRange": "$$",
        "currenciesAccepted": "RWF, USD",
        "paymentAccepted": "Cash, Credit Card, Mobile Money",
        "address": {
          "@type": "PostalAddress",
          "streetAddress": "Kagitumba Road, Rwimiyaga",
          "addressLocality": "Nyagatare District",
          "addressRegion": "Eastern Province",
          "postalCode": "00000",
          "addressCountry": "RW"
        },
        "containedInPlace": {
          "@type": "AdministrativeArea",
          "name": "Eastern Province, Rwanda"
        },
        "areaServed": [
          { "@type": "AdministrativeArea", "name": "Eastern Province, Rwanda" },
          { "@type": "AdministrativeArea", "name": "Nyagatare District" },
          { "@type": "Place", "name": "Rwimiyaga" },
          { "@type": "AdministrativeArea", "name": "Gatsibo District" },
          { "@type": "AdministrativeArea", "name": "Kayonza District" },
          { "@type": "AdministrativeArea", "name": "Rwamagana District" },
          { "@type": "Place", "name": "Akagera National Park Northern Corridor" },
          { "@type": "Place", "name": "Kagitumba Border Post" }
        ],
        "keywords": "best hotel in nyagatare, hotels in nyagatare rwanda, best hotel in rwimiyaga nyagatare, hotels in eastern province, hotels in eastern province rwanda, best hotels in eastern province rwanda, eastern province rwanda hotels, hollywood in nyagatare hotels, hollywood hotel nyagatare, nyagatare hotels, kagitumba road hotel, hotels near akagera national park",
        "geo": {
          "@type": "GeoCoordinates",
          "latitude": -1.45,
          "longitude": 30.43,
        },
        "aggregateRating": {
          "@type": "AggregateRating",
          "ratingValue": "4.9",
          "bestRating": "5",
          "worstRating": "1",
          "ratingCount": "148",
          "reviewCount": "148"
        },
        "containsPlace": [
          {
            "@type": "HotelRoom",
            "name": "Standard Room",
            "description": "Offered with high-speed Wi-Fi, clean modern bathroom, and spacious wardrobe.",
            "occupancy": { "@type": "QuantitativeValue", "maxValue": 2 }
          },
          {
            "@type": "HotelRoom",
            "name": "Superior Room",
            "description": "Features panoramic sky view, high-speed Wi-Fi, modern bathroom, and elegant wardrobe.",
            "occupancy": { "@type": "QuantitativeValue", "maxValue": 2 }
          },
          {
            "@type": "HotelRoom",
            "name": "Deluxe Room",
            "description": "Modern room with private balcony, high-speed Wi-Fi, sky-view working office, smart TV, and modern bathroom.",
            "occupancy": { "@type": "QuantitativeValue", "maxValue": 3 }
          },
          {
            "@type": "HotelRoom",
            "name": "Executive Suite",
            "description": "Big balcony, spacious wardrobe, luxury bathroom, 360 sky view, and VIP saloon lounge.",
            "occupancy": { "@type": "QuantitativeValue", "maxValue": 4 }
          }
        ],
        "makesOffer": [
          {
            "@type": "Offer",
            "name": "Standard Room Stay",
            "priceCurrency": "RWF",
            "availability": "https://schema.org/InStock",
            "url": "https://hollywoodhotel.rw/en/book?room=Standard"
          },
          {
            "@type": "Offer",
            "name": "Superior Room Stay",
            "priceCurrency": "RWF",
            "availability": "https://schema.org/InStock",
            "url": "https://hollywoodhotel.rw/en/book?room=Superior"
          },
          {
            "@type": "Offer",
            "name": "Deluxe Room Stay",
            "priceCurrency": "RWF",
            "availability": "https://schema.org/InStock",
            "url": "https://hollywoodhotel.rw/en/book?room=Deluxe"
          },
          {
            "@type": "Offer",
            "name": "Executive Suite Stay",
            "priceCurrency": "RWF",
            "availability": "https://schema.org/InStock",
            "url": "https://hollywoodhotel.rw/en/book?room=Executive%20Suite"
          }
        ],
        "openingHoursSpecification": [
          {
            "@type": "OpeningHoursSpecification",
            "dayOfWeek": [
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
              "Sunday",
            ],
            "opens": "00:00",
            "closes": "23:59",
          },
        ],
        "amenityFeature": [
          {
            "@type": "LocationFeatureSpecification",
            "name": "Free High-Speed Wi-Fi",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Hollywood Bar",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Fine Dining Restaurant",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Swimming Pool",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Full-Service Spa & Sauna",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Modern Fitness Gym",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Conference & Event Halls",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Complimentary Secure Parking",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "24/7 Front Desk Concierge",
            "value": true,
          },
          {
            "@type": "LocationFeatureSpecification",
            "name": "Airport & Bus Park Shuttle Service",
            "value": true,
          },
        ],
        "checkinTime": "14:00",
        "checkoutTime": "11:00",
        "starRating": {
          "@type": "Rating",
          "ratingValue": "4.9",
          "bestRating": "5",
        },
        "review": [
          {
            "@type": "Review",
            "author": { "@type": "Person", "name": "Jean-Paul R." },
            "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5" },
            "reviewBody": "Simply breathtaking. Hollywood Hotel redefines luxury — from the grand architecture to the twilight lounge, every detail is perfection."
          },
          {
            "@type": "Review",
            "author": { "@type": "Person", "name": "Marie Claire U." },
            "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5" },
            "reviewBody": "We hosted our annual gala in the Grand Venue. The team was exceptional and the catering was world-class."
          },
          {
            "@type": "Review",
            "author": { "@type": "Person", "name": "David K." },
            "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5" },
            "reviewBody": "The Executive Suite was unlike anything I have experienced in Eastern Province. The cedar sauna and morning serenity made it unforgettable."
          }
        ],
      },
      {
        "@type": "EventVenue",
        "@id": "https://hollywoodhotel.rw/#wedding-marquee",
        "name": "Hollywood Hotel Grand Garden Wedding & Celebration Marquee",
        "description": "500+ guest outdoor garden marquee venue on landscaped lawns in Rwimiyaga, Nyagatare, Eastern Province, Rwanda for weddings, galas, and milestone celebrations.",
        "maximumAttendeeCapacity": 500,
        "image": "https://hollywoodhotel.rw/weed.webp",
        "url": "https://hollywoodhotel.rw/en/conference",
        "isPartOf": { "@id": "https://hollywoodhotel.rw/#hotel" },
        "address": {
          "@type": "PostalAddress",
          "streetAddress": "Kagitumba Road, Rwimiyaga",
          "addressLocality": "Nyagatare District",
          "addressRegion": "Eastern Province",
          "addressCountry": "RW"
        }
      },
      {
        "@type": "EventVenue",
        "@id": "https://hollywoodhotel.rw/#conference-hall",
        "name": "Hollywood Hotel Executive Conference Hall",
        "description": "150+ guest indoor corporate summit and seminar hall equipped with 4K screens, acoustic audio, and high-speed fiber Wi-Fi in Eastern Province, Rwanda.",
        "maximumAttendeeCapacity": 150,
        "image": "https://hollywoodhotel.rw/salle.webp",
        "url": "https://hollywoodhotel.rw/en/conference",
        "isPartOf": { "@id": "https://hollywoodhotel.rw/#hotel" },
        "address": {
          "@type": "PostalAddress",
          "streetAddress": "Kagitumba Road, Rwimiyaga",
          "addressLocality": "Nyagatare District",
          "addressRegion": "Eastern Province",
          "addressCountry": "RW"
        }
      },
      {
        "@type": "BarOrPub",
        "@id": "https://hollywoodhotel.rw/#hollywood-bar",
        "name": "Hollywood Bar & Fine Dining",
        "description": "Curated spirits, twilight garden lounge, and gourmet Rwandan and international cuisine at Hollywood Hotel, Nyagatare.",
        "image": [
          "https://hollywoodhotel.rw/bar.webp",
          "https://hollywoodhotel.rw/hollywood-bar.webp"
        ],
        "url": "https://hollywoodhotel.rw/en/dining",
        "telephone": "+250788876479",
        "servesCuisine": ["Rwandan", "Continental", "Grill", "Cocktails"],
        "isPartOf": { "@id": "https://hollywoodhotel.rw/#hotel" }
      },
      {
        "@type": "HealthClub",
        "@id": "https://hollywoodhotel.rw/#wellness",
        "name": "Hollywood Hotel Wellness Studio & Cedar Sauna",
        "description": "Modern cardiovascular and strength gymnasium, massage chairs, and rich cedar-wood Finnish sauna in Rwimiyaga, Nyagatare.",
        "image": [
          "https://hollywoodhotel.rw/gym.webp",
          "https://hollywoodhotel.rw/sauna.webp"
        ],
        "url": "https://hollywoodhotel.rw/en/sauna",
        "isPartOf": { "@id": "https://hollywoodhotel.rw/#hotel" }
      },
      {
        "@type": "WebSite",
        "@id": "https://hollywoodhotel.rw/#website",
        "url": "https://hollywoodhotel.rw",
        "name": "Hollywood Hotel",
        "description": "Official website of Hollywood Hotel in Rwimiyaga, Rwanda",
        "publisher": {
          "@id": "https://hollywoodhotel.rw/#hotel",
        },
        "inLanguage": ["en-US", "rw-RW"],
      },
    ],
  };

  return (
    <html
      lang={lang}
      className={`${inter.variable} ${playfair.variable} h-full antialiased scroll-smooth`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.__deferredPwaPrompt=window.__deferredPwaPrompt||null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__deferredPwaPrompt=e;window.dispatchEvent(new Event('pwa-prompt-ready'));});window.addEventListener('appinstalled',function(){window.__deferredPwaPrompt=null;window.__pwaInstalled=true;});",
          }}
        />
        <LanguageProvider lang={lang as Locale} dict={dict}>
          <PwaInstallProvider lang={lang}>
            <BookingProvider>
              <FinanceProvider>
                <ServiceWorkerRegister />
                <Navbar lang={lang} dict={dict.navigation} />
                <main className="flex-1">{children}</main>
                <Footer lang={lang} dict={dict.navigation} />
                <PwaInstallPrompt lang={lang} />
              </FinanceProvider>
            </BookingProvider>
          </PwaInstallProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
