import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://hollywoodhotel.rw";
  const now = new Date();

  const routes = [
    {
      path: "",
      changeFrequency: "daily" as const,
      priority: 1.0,
      images: [
        `${baseUrl}/hero.webp`,
        `${baseUrl}/night.webp`,
        `${baseUrl}/evening.webp`,
        `${baseUrl}/front.webp`,
        `${baseUrl}/hollywood-bar.webp`,
        `${baseUrl}/spring.webp`,
        `${baseUrl}/vip.webp`,
      ],
    },
    {
      path: "/rooms",
      changeFrequency: "weekly" as const,
      priority: 0.9,
      images: [
        `${baseUrl}/sta.webp`,
        `${baseUrl}/lux.webp`,
        `${baseUrl}/bed.webp`,
        `${baseUrl}/vip.webp`,
        `${baseUrl}/balcony.webp`,
      ],
    },
    {
      path: "/book",
      changeFrequency: "daily" as const,
      priority: 0.9,
      images: [`${baseUrl}/bed.webp`],
    },
    {
      path: "/dining",
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: [
        `${baseUrl}/bar.webp`,
        `${baseUrl}/food.png`,
        `${baseUrl}/drinks.png`,
      ],
    },
    {
      path: "/conference",
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: [`${baseUrl}/salle.webp`, `${baseUrl}/weed.webp`],
    },
    {
      path: "/facilities",
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: [
        `${baseUrl}/garden.webp`,
        `${baseUrl}/gym.webp`,
        `${baseUrl}/sauna.webp`,
        `${baseUrl}/hollywood-bar.webp`,
      ],
    },
    {
      path: "/sauna",
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: [`${baseUrl}/sauna.webp`, `${baseUrl}/massage.webp`],
    },
    {
      path: "/tour",
      changeFrequency: "weekly" as const,
      priority: 0.7,
      images: [`${baseUrl}/hero.webp`, `${baseUrl}/reception.webp`],
    },
    {
      path: "/contact",
      changeFrequency: "monthly" as const,
      priority: 0.7,
      images: [`${baseUrl}/front.webp`],
    },
  ];

  const entries: MetadataRoute.Sitemap = [];

  for (const route of routes) {
    // English localized route (primary canonical)
    entries.push({
      url: `${baseUrl}/en${route.path}`,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
      alternates: {
        languages: {
          en: `${baseUrl}/en${route.path}`,
          rw: `${baseUrl}/rw${route.path}`,
          "x-default": `${baseUrl}/en${route.path}`,
        },
      },
      images: route.images,
    });

    // Kinyarwanda localized route
    entries.push({
      url: `${baseUrl}/rw${route.path}`,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: Number((route.priority * 0.95).toFixed(2)),
      alternates: {
        languages: {
          en: `${baseUrl}/en${route.path}`,
          rw: `${baseUrl}/rw${route.path}`,
          "x-default": `${baseUrl}/en${route.path}`,
        },
      },
      images: route.images,
    });
  }

  return entries;
}
