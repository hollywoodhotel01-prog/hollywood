import { NextResponse } from "next/server";
import { changeUserPasswordSelf } from "@/lib/firebaseAdmin";
import { requireStaff } from "@/lib/apiAuth";

export async function POST(req: Request) {
  const auth = await requireStaff(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { email, currentPassword, newPassword } = await req.json();

    if (!email || !currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Email, current password, and new password are required." },
        { status: 400 }
      );
    }

    if (email.trim().toLowerCase() !== auth.staff.email.toLowerCase()) {
      return NextResponse.json(
        { error: "Forbidden: you can only change your own password." },
        { status: 403 }
      );
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    await changeUserPasswordSelf(email, currentPassword, newPassword);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Error in /api/auth/change-password:", error);
    const msg = error instanceof Error ? error.message : "Failed to update password.";
    const status = msg.includes("Current password is incorrect") ? 401 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
