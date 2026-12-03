import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Hollywood Hotel",
    short_name: "Hollywood",
    description:
      "Premier luxury hotel on Kagitumba Road, Rwimiyaga, Nyagatare District, Eastern Province, Rwanda. The premier destination for Hollywood in Nyagatare hotels.",
    start_url: "/en",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0B0B0B",
    theme_color: "#0B0B0B",
    categories: ["travel", "hospitality", "lifestyle"],
    launch_handler: {
      client_mode: ["focus-existing", "auto"],
    },
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
      {
        src: "/icon/favicon-16x16.png",
        sizes: "16x16",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon/favicon-32x32.png",
        sizes: "32x32",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Book a Room",
        short_name: "Book",
        description: "Reserve a suite or room at Hollywood Hotel",
        url: "/en/book",
        icons: [
          {
            src: "/icon/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Rooms & Suites",
        short_name: "Rooms",
        description: "Explore Standard, Superior, Deluxe, and Executive suites",
        url: "/en/rooms",
        icons: [
          {
            src: "/icon/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Contact Concierge",
        short_name: "Contact",
        description: "Reach Hollywood Hotel 24/7 front desk and directions",
        url: "/en/contact",
        icons: [
          {
            src: "/icon/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Staff Portal",
        short_name: "Staff",
        description: "Open Hollywood Hotel staff management portal",
        url: "/en/login",
        icons: [
          {
            src: "/icon/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
    ],
  };
}
