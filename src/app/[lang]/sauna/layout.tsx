import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isKinyarwanda = lang === "rw";

  const title = isKinyarwanda
    ? "Sawuna, Masaje n'Ubuzima Bwiza i Rwimiyaga, Nyagatare"
    : "Sauna, Massage & Wellness Spa in Rwimiyaga, Nyagatare";
  const description = isKinyarwanda
    ? "Fata umwanya wo kuruhuka muri sawuna y'umwuka mwiza, masaje y'abanyamwuga n'ubwiyuhagiriro bugezweho muri Hollywood Hotel i Rwimiyaga, Nyagatare."
    : "Unwind with traditional dry sauna sessions, invigorating steam rooms, and professional massage therapy at Hollywood Hotel in Rwimiyaga, Nyagatare District, Rwanda.";

  return {
    title,
    description,
    alternates: {
      canonical: `/${lang}/sauna`,
      languages: {
        en: "/en/sauna",
        rw: "/rw/sauna",
        "x-default": "/en/sauna",
      },
    },
    openGraph: {
      title: `${title} | Hollywood Hotel — Eastern Province, Rwanda`,
      description,
      url: `https://hollywoodhotel.rw/${lang}/sauna`,
      images: [
        {
          url: "/sauna.webp",
          width: 1200,
          height: 800,
          alt: "Hollywood Hotel - Sauna & Wellness Spa in Rwimiyaga, Rwanda",
        },
      ],
    },
  };
}

export default function SaunaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
