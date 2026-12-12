import { Resend } from 'resend';

export const HOTEL_SENDER_FROM = 'Hollywood Hotel <onboarding@resend.dev>';
export const DEFAULT_HOTEL_EMAIL = 'hollywoodhotel01@gmail.com';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function getHotelNotificationEmail(): string {
  return process.env.CONTACT_NOTIFICATION_EMAIL || DEFAULT_HOTEL_EMAIL;
}

export function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('RESEND_API_KEY environment variable is not configured.');
    return null;
  }
  return new Resend(apiKey);
}

export interface BookingPaymentProof {
  filename: string;
  contentType?: string;
  contentBase64: string;
}

export interface BookingNotificationPayload {
  id: string;
  guestName: string;
  email?: string;
  phone?: string;
  roomType: string;
  numberOfRooms: number;
  guestCount?: number;
  checkIn: string;
  checkOut: string;
  days: number;
  amount: number;
  paymentMethod: string;
  specialRequests?: string;
  paymentProof?: BookingPaymentProof;
}

export async function sendBookingNotificationEmail(
  booking: BookingNotificationPayload
): Promise<{ sent: boolean; error?: string }> {
  const resend = getResendClient();
  if (!resend) {
    return { sent: false, error: 'Email service is not configured.' };
  }

  const recipient = getHotelNotificationEmail();
  const cleanGuestName = stripHeaderBreaks(booking.guestName || 'Guest');
  const cleanRoomType = stripHeaderBreaks(booking.roomType || 'Room');
  const cleanEmail = booking.email ? stripHeaderBreaks(booking.email) : '';
  const validReplyEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ? cleanEmail : undefined;

  const safeId = escapeHtml(booking.id);
  const safeGuestName = escapeHtml(cleanGuestName);
  const safeEmail = escapeHtml(cleanEmail || 'Not provided');
  const safePhone = escapeHtml(stripHeaderBreaks(booking.phone || 'Not provided'));
  const safeRoomType = escapeHtml(cleanRoomType);
  const safeCheckIn = escapeHtml(stripHeaderBreaks(booking.checkIn || 'N/A'));
  const safeCheckOut = escapeHtml(stripHeaderBreaks(booking.checkOut || 'N/A'));
  const safePaymentMethod = escapeHtml(stripHeaderBreaks(booking.paymentMethod || 'Pay on Arrival'));
  const safeRequests = booking.specialRequests?.trim()
    ? escapeHtml(booking.specialRequests.trim())
    : '';
  const totalLabel =
    booking.amount > 0 ? `RWF ${booking.amount.toLocaleString()}` : 'To be confirmed at front desk';

  const attachments: Array<{ filename: string; content: Buffer; contentType?: string }> = [];
  let safeProofName = '';
  if (booking.paymentProof?.contentBase64 && booking.paymentProof?.filename) {
    const rawBase64 = booking.paymentProof.contentBase64.includes(',')
      ? booking.paymentProof.contentBase64.split(',').pop() || ''
      : booking.paymentProof.contentBase64;
    if (rawBase64) {
      const sanitizedFilename = stripHeaderBreaks(booking.paymentProof.filename).replace(
        /[^a-zA-Z0-9._-]/g,
        '_'
      );
      safeProofName = escapeHtml(sanitizedFilename || 'payment-proof');
      attachments.push({
        filename: sanitizedFilename || 'payment-proof',
        content: Buffer.from(rawBase64, 'base64'),
        ...(booking.paymentProof.contentType
          ? { contentType: booking.paymentProof.contentType }
          : {}),
      });
    }
  }

  const { error } = await resend.emails.send({
    from: HOTEL_SENDER_FROM,
    to: recipient,
    ...(validReplyEmail ? { replyTo: validReplyEmail } : {}),
    ...(attachments.length > 0 ? { attachments } : {}),
    subject: `New Room Booking: ${cleanGuestName} (${cleanRoomType})${attachments.length > 0 ? ' [Payment Proof Attached]' : ''}`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #000; color: #d4af37; padding: 20px; text-align: center;">
          <h2 style="margin: 0;">Hollywood Hotel</h2>
          <p style="margin: 5px 0 0 0; font-size: 14px; color: #fff;">New Online Room Reservation</p>
        </div>
        <div style="padding: 24px;">
          <p style="font-size: 16px; margin-top: 0;"><strong>Booking Reference:</strong> <span style="font-family: monospace;">${safeId}</span></p>
          ${
            safeProofName
              ? `<div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 12px 14px; border-radius: 6px; margin-bottom: 18px; font-size: 14px;">
            <strong>Advance Payment Proof Attached:</strong> ${safeProofName}
          </div>`
              : ''
          }
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; width: 140px;"><strong>Guest Name:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safeGuestName}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Email:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${
                validReplyEmail
                  ? `<a href="mailto:${safeEmail}">${safeEmail}</a>`
                  : safeEmail
              }</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Phone:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safePhone}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Room Type:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safeRoomType} (${booking.numberOfRooms} ${booking.numberOfRooms === 1 ? 'room' : 'rooms'})</td>
            </tr>
            ${
              booking.guestCount
                ? `<tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Guests:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${booking.guestCount}</td>
            </tr>`
                : ''
            }
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Check-in:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safeCheckIn}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Check-out:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safeCheckOut} (${booking.days} ${booking.days === 1 ? 'night' : 'nights'})</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Payment Method:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safePaymentMethod}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Estimated Total:</strong></td>
              <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>${escapeHtml(totalLabel)}</strong></td>
            </tr>
          </table>

          ${
            safeRequests
              ? `<p style="font-size: 15px; margin-bottom: 8px;"><strong>Special Requests:</strong></p>
          <div style="background-color: #f9f9f9; padding: 14px; border-radius: 6px; border-left: 4px solid #d4af37; white-space: pre-wrap;">${safeRequests}</div>`
              : ''
          }

          <p style="margin-top: 24px; font-size: 13px; color: #888;">
            Submitted from the Hollywood Hotel online booking page. Status is currently <strong>Pending</strong>.${
              validReplyEmail
                ? ` Reply directly to this email to contact <strong>${safeEmail}</strong>.`
                : ''
            }
          </p>
        </div>
      </div>
    `,
  });

  if (error) {
    console.error('Resend booking notification error:', error);
    return { sent: false, error: error.message };
  }

  return { sent: true };
}
