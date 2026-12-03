import { NextResponse } from 'next/server';
import { Resend } from 'resend';

export const dynamic = 'force-dynamic';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export async function POST(req: Request) {
  try {
    const { name, email, phone, message } = await req.json();

    if (!name || !email || !message) {
      return NextResponse.json(
        { success: false, error: 'Name, email, and message are required.' },
        { status: 400 }
      );
    }

    const cleanName = stripHeaderBreaks(String(name));
    const cleanEmail = stripHeaderBreaks(String(email));
    const cleanPhone = stripHeaderBreaks(String(phone || 'Not provided'));
    const cleanMessage = String(message);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('RESEND_API_KEY environment variable is not configured.');
      return NextResponse.json(
        { success: false, error: 'Email service is not configured.' },
        { status: 503 }
      );
    }
    const resend = new Resend(apiKey);

    const recipient = process.env.CONTACT_NOTIFICATION_EMAIL || 'hollywoodhotel01@gmail.com';
    const safeName = escapeHtml(cleanName);
    const safeEmail = escapeHtml(cleanEmail);
    const safePhone = escapeHtml(cleanPhone);
    const safeMessage = escapeHtml(cleanMessage);

    const { data, error } = await resend.emails.send({
      from: 'Hollywood Hotel <onboarding@resend.dev>',
      to: recipient,
      replyTo: cleanEmail,
      subject: `New Message from Website: ${cleanName}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #000; color: #d4af37; padding: 20px; text-align: center;">
            <h2 style="margin: 0;">Hollywood Hotel</h2>
            <p style="margin: 5px 0 0 0; font-size: 14px; color: #fff;">New Website Inquiry</p>
          </div>
          <div style="padding: 24px;">
            <p style="font-size: 16px;"><strong>Sender Details:</strong></p>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr>
                <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; width: 100px;"><strong>Name:</strong></td>
                <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safeName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Email:</strong></td>
                <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><a href="mailto:${safeEmail}">${safeEmail}</a></td>
              </tr>
              <tr>
                <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;"><strong>Phone:</strong></td>
                <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">${safePhone}</td>
              </tr>
            </table>

            <p style="font-size: 16px;"><strong>Message:</strong></p>
            <div style="background-color: #f9f9f9; padding: 16px; border-radius: 6px; border-left: 4px solid #d4af37; white-space: pre-wrap;">
              ${safeMessage}
            </div>

            <p style="margin-top: 24px; font-size: 13px; color: #888;">
              Tip: You can reply directly to this email to reply to <strong>${safeEmail}</strong>.
            </p>
          </div>
        </div>
      `,
    });

    if (error) {
      console.error('Resend error:', error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    console.error('Contact API error:', err);
    const msg = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}
