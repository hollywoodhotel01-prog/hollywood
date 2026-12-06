import { NextResponse } from "next/server";
import { getAdminAuth, overrideUserPassword, readUsersFile } from "@/lib/firebaseAdmin";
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

    if (auth.staff.role === "manager") {
      const normalizedTarget = String(targetEmail).trim().toLowerCase();
      const users = await readUsersFile();
      const targetUser = users.find((u) => u.email.toLowerCase() === normalizedTarget);
      let isTargetAdmin =
        normalizedTarget === "admin@hollywoodhotel.rw" ||
        targetUser?.role === "admin";

      if (!isTargetAdmin) {
        try {
          const userRecord = await getAdminAuth().getUserByEmail(normalizedTarget);
          if (userRecord.customClaims?.role === "admin") {
            isTargetAdmin = true;
          }
        } catch {
          // Ignore lookup failure; overrideUserPassword handles missing user
        }
      }

      if (isTargetAdmin) {
        return NextResponse.json(
          { success: false, error: "Forbidden: managers cannot change an administrator's password." },
          { status: 403 }
        );
      }
    }

    await overrideUserPassword(targetEmail, newPassword);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to update password";
    console.error("Error changing password via Admin SDK:", error);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
