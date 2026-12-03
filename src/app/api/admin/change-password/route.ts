import { NextResponse } from "next/server";
import { overrideUserPassword } from "@/lib/firebaseAdmin";
import { requireStaff } from "@/lib/apiAuth";

export async function POST(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { targetEmail, newPassword } = await req.json();

    if (!targetEmail || !newPassword) {
      return NextResponse.json({ error: "Missing email or new password" }, { status: 400 });
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }

    await overrideUserPassword(targetEmail, newPassword);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to update password";
    console.error("Error changing password via Admin SDK:", error);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
