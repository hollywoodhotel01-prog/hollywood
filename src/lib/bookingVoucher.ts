export const HOTEL_PAYMENT_ACCOUNTS = {
  bkAccount: "100029492241",
  bkBankName: "Bank of Kigali (BK)",
  momoCode: "250257",
  momoLabel: "MTN MoMo Pay",
  accountName: "Hollywood Hotel",
  hotelPhone: "+250 788 876 479",
  hotelEmail: "hollywoodhotel01@gmail.com",
  hotelAddress: "Kagitumba Road, Rwimiyaga, Nyagatare · Eastern Province, Rwanda",
} as const;

export interface VoucherDownloadData {
  id: string;
  guestName: string;
  email?: string;
  phone?: string;
  roomType: string;
  roomSpecs: string;
  numberOfRooms: number;
  guestCount: number;
  checkInLabel: string;
  checkOutLabel: string;
  days: number;
  pricePerNight: number;
  amount: number;
  paymentMethod: string;
  paymentProofName?: string;
  specialRequests?: string;
  issuedAtLabel: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadBookingVoucherPng(data: VoucherDownloadData): Promise<void> {
  const width = 1200;
  const height = 1560;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background
  ctx.fillStyle = "#FAF8F4";
  ctx.fillRect(0, 0, width, height);

  // Main white card
  const pad = 64;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;
  drawRoundedRect(ctx, pad, pad, cardW, cardH, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(17, 17, 15, 0.1)";
  ctx.stroke();

  // Top dark letterhead bar
  ctx.save();
  drawRoundedRect(ctx, pad, pad, cardW, 230, 32);
  ctx.clip();
  ctx.fillStyle = "#11110F";
  ctx.fillRect(pad, pad, cardW, 230);
  // Gold accent line at bottom of header
  ctx.fillStyle = "#D4A441";
  ctx.fillRect(pad, pad + 222, cardW, 8);
  ctx.restore();

  // Logo circle
  const logoImg = await loadImage("/logo.png");
  const logoX = pad + 56;
  const logoY = pad + 62;
  const logoSize = 96;
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = "#FAF8F4";
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
  }
  ctx.restore();

  // Hotel title in letterhead
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "600 40px Georgia, serif";
  ctx.fillText("Hollywood Hotel", logoX + logoSize + 28, pad + 106);

  ctx.fillStyle = "#D4A441";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("BOOKING CONFIRMATION VOUCHER", logoX + logoSize + 28, pad + 140);

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.font = "400 16px system-ui, -apple-system, sans-serif";
  ctx.fillText(HOTEL_PAYMENT_ACCOUNTS.hotelAddress, logoX + logoSize + 28, pad + 172);

  // Reference & Issued Date strip
  let y = pad + 276;
  const innerX = pad + 56;
  const innerW = cardW - 112;

  drawRoundedRect(ctx, innerX, y, innerW, 110, 20);
  ctx.fillStyle = "#FAF8F4";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(17, 17, 15, 0.08)";
  ctx.stroke();

  ctx.fillStyle = "rgba(17, 17, 15, 0.52)";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("BOOKING REFERENCE", innerX + 28, y + 40);

  ctx.fillStyle = "#11110F";
  ctx.font = "700 30px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(data.id, innerX + 28, y + 82);

  // Status pill on right of reference strip
  const statusText = data.paymentProofName
    ? "PAYMENT PROOF ATTACHED"
    : "PENDING FRONT DESK CONFIRMATION";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  const statusW = ctx.measureText(statusText).width + 44;
  const statusX = innerX + innerW - statusW - 24;
  drawRoundedRect(ctx, statusX, y + 32, statusW, 46, 23);
  ctx.fillStyle = data.paymentProofName ? "#ECFDF5" : "#FEF3C7";
  ctx.fill();
  ctx.fillStyle = data.paymentProofName ? "#065F46" : "#92400E";
  ctx.fillText(statusText, statusX + 22, y + 61);

  // Details Table
  y += 150;
  ctx.fillStyle = "#11110F";
  ctx.font = "600 22px Georgia, serif";
  ctx.fillText("Reservation Details", innerX, y);

  ctx.fillStyle = "rgba(17, 17, 15, 0.48)";
  ctx.font = "400 16px system-ui, -apple-system, sans-serif";
  const issuedText = `Issued: ${data.issuedAtLabel}`;
  const issuedW = ctx.measureText(issuedText).width;
  ctx.fillText(issuedText, innerX + innerW - issuedW, y);

  y += 26;
  const rows: Array<[string, string]> = [
    ["Guest Name", data.guestName],
    ["Email", data.email || "Not provided"],
    ["Phone / WhatsApp", data.phone || "Not provided"],
    [
      "Room Category",
      `${data.roomType} · ${data.numberOfRooms} ${data.numberOfRooms === 1 ? "room" : "rooms"} (${data.guestCount} ${data.guestCount === 1 ? "guest" : "guests"})`,
    ],
    ["Room Highlights", data.roomSpecs],
    ["Check-in Date", data.checkInLabel],
    [
      "Check-out Date",
      `${data.checkOutLabel} (${data.days} ${data.days === 1 ? "night" : "nights"})`,
    ],
    ["Payment Method", data.paymentMethod],
  ];

  if (data.paymentProofName) {
    rows.push(["Payment Proof", `Attached (${data.paymentProofName})`]);
  }
  if (data.specialRequests) {
    rows.push(["Special Request", data.specialRequests.slice(0, 72)]);
  }

  for (const [label, value] of rows) {
    ctx.strokeStyle = "rgba(17, 17, 15, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, y);
    ctx.lineTo(innerX + innerW, y);
    ctx.stroke();

    ctx.fillStyle = "rgba(17, 17, 15, 0.56)";
    ctx.font = "500 19px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, innerX, y + 40);

    ctx.fillStyle = "#11110F";
    ctx.font = "600 19px system-ui, -apple-system, sans-serif";
    const valW = ctx.measureText(value).width;
    ctx.fillText(value, innerX + innerW - valW, y + 40);

    y += 62;
  }

  // Total Box
  y += 24;
  drawRoundedRect(ctx, innerX, y, innerW, 118, 22);
  ctx.fillStyle = "#11110F";
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
  ctx.font = "500 17px system-ui, -apple-system, sans-serif";
  ctx.fillText("ESTIMATED TOTAL", innerX + 32, y + 44);

  const breakdown =
    data.amount > 0
      ? `RWF ${data.pricePerNight.toLocaleString()} × ${data.days} ${
          data.days === 1 ? "night" : "nights"
        }${data.numberOfRooms > 1 ? ` × ${data.numberOfRooms} rooms` : ""}`
      : "Final rate confirmed by Front Desk";
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.font = "400 16px system-ui, -apple-system, sans-serif";
  ctx.fillText(breakdown, innerX + 32, y + 82);

  const totalText =
    data.amount > 0 ? `RWF ${data.amount.toLocaleString()}` : "Confirmed by Desk";
  ctx.fillStyle = "#E6BC63";
  ctx.font = "700 36px Georgia, serif";
  const totalW = ctx.measureText(totalText).width;
  ctx.fillText(totalText, innerX + innerW - totalW - 32, y + 72);

  // Payment Accounts Footer Box
  y += 148;
  drawRoundedRect(ctx, innerX, y, innerW, 116, 20);
  ctx.fillStyle = "#FAF8F4";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(212, 164, 65, 0.35)";
  ctx.stroke();

  ctx.fillStyle = "#A67C24";
  ctx.font = "700 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("OFFICIAL HOTEL PAYMENT ACCOUNTS (HOLLYWOOD HOTEL)", innerX + 28, y + 38);

  ctx.fillStyle = "#11110F";
  ctx.font = "600 20px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `BK Account: ${HOTEL_PAYMENT_ACCOUNTS.bkAccount}    |    MoMo Pay Code: ${HOTEL_PAYMENT_ACCOUNTS.momoCode}`,
    innerX + 28,
    y + 82
  );

  // Footer Contact Line
  const footerY = pad + cardH - 42;
  ctx.fillStyle = "rgba(17, 17, 15, 0.52)";
  ctx.font = "400 16px system-ui, -apple-system, sans-serif";
  const contactLine = `Front Desk: ${HOTEL_PAYMENT_ACCOUNTS.hotelPhone}  ·  ${HOTEL_PAYMENT_ACCOUNTS.hotelEmail}  ·  hollywoodhotel.rw`;
  const contactW = ctx.measureText(contactLine).width;
  ctx.fillText(contactLine, (width - contactW) / 2, footerY);

  // Trigger download
  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `Hollywood-Hotel-Booking-${data.id}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
