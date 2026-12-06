import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getAppOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";

  if (host) {
    const proto = host.includes("localhost") || host.startsWith("127.") ? "http" : forwardedProto;
    return `${proto}://${host}`;
  }

  return request.nextUrl.origin || "https://hollywoodhotel.rw";
}

export async function GET(request: NextRequest) {
  const langParam = request.nextUrl.searchParams.get("lang");
  const lang = langParam === "rw" ? "rw" : "en";

  const origin = getAppOrigin(request);
  const targetUrl = `${origin}/${lang}`;

  let iconBase64 = "";
  try {
    const iconPath = path.join(process.cwd(), "public", "icon", "apple-touch-icon.png");
    const iconBuffer = fs.readFileSync(iconPath);
    iconBase64 = iconBuffer.toString("base64");
  } catch {
    iconBase64 = "";
  }

  const iconBlock = iconBase64
    ? `\n      <key>Icon</key>\n      <data>${iconBase64}</data>`
    : "";

  const mobileConfig = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>${iconBlock}
      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>Hollywood Hotel</string>
      <key>PayloadDescription</key>
      <string>Adds Hollywood Hotel to your iPhone or iPad Home Screen</string>
      <key>PayloadDisplayName</key>
      <string>Hollywood Hotel App</string>
      <key>PayloadIdentifier</key>
      <string>rw.hollywoodhotel.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>8D9E2C4A-4B61-4E93-9A2B-1F7C8A9D0101</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(targetUrl)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Install Hollywood Hotel on your iPhone or iPad Home Screen for fast access and offline support.</string>
  <key>PayloadDisplayName</key>
  <string>Hollywood Hotel</string>
  <key>PayloadIdentifier</key>
  <string>rw.hollywoodhotel.profile</string>
  <key>PayloadOrganization</key>
  <string>Hollywood Hotel</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>8D9E2C4A-4B61-4E93-9A2B-1F7C8A9D0100</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;

  return new NextResponse(mobileConfig, {
    status: 200,
    headers: {
      "Content-Type": "application/x-apple-aspen-config; charset=utf-8",
      "Content-Disposition": 'attachment; filename="Hollywood-Hotel.mobileconfig"',
      "Cache-Control": "no-store",
    },
  });
}
