import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const locales = ["en", "rw"];
const defaultLocale = "en";

export function proxy(request: NextRequest) {
  // Check if there is any supported locale in the pathname
  const { pathname } = request.nextUrl;

  // Skip static assets, sitemaps, robots, manifests, service workers, and offline pages
  if (
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/offline.html" ||
    /\.(png|jpg|jpeg|svg|webp|gif|ico|avif|txt|xml|webmanifest|js|html)$/i.test(pathname)
  ) {
    return;
  }

  const pathnameHasLocale = locales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  if (pathnameHasLocale) return;

  // Redirect if there is no locale
  request.nextUrl.pathname = `/${defaultLocale}${pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  matcher: [
    // Skip all internal paths (_next), api routes, sitemaps, robots, manifest, sw.js, offline.html, and static assets
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|sw.js|offline.html|.*\\.png|.*\\.jpg|.*\\.jpeg|.*\\.svg|.*\\.webp|.*\\.gif|.*\\.ico|.*\\.avif|.*\\.txt|.*\\.xml|.*\\.webmanifest|.*\\.js).*)",
  ],
};
