import { NextResponse } from "next/server";
import {
  getStaffUsers,
  createStaffUser,
  deleteStaffUser,
  readUsersFile,
  UserRole,
} from "@/lib/firebaseAdmin";
import { requireStaff } from "@/lib/apiAuth";

export async function GET(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const users = await getStaffUsers();
    return NextResponse.json({ success: true, users });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load users";
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const { email, password, displayName, role } = body;

    if (!email || !password || !role) {
      return NextResponse.json(
        { success: false, error: "Email, password, and role are required." },
        { status: 400 }
      );
    }

    if (auth.staff.role === "manager" && role === "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden: managers cannot create administrator accounts." },
        { status: 403 }
      );
    }

    const newUser = await createStaffUser({
      email,
      password,
      displayName,
      role: role as UserRole,
    });

    return NextResponse.json({ success: true, user: newUser }, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to create user";
    console.error("POST /api/admin/users error:", error);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await requireStaff(req, ["admin", "manager"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get("uid");
    const email = searchParams.get("email") || undefined;

    if (!uid && !email) {
      return NextResponse.json(
        { success: false, error: "User UID or Email is required for deletion." },
        { status: 400 }
      );
    }

    if (auth.staff.role === "manager") {
      const users = await readUsersFile();
      const target = users.find(
        (u) => (uid && u.uid === uid) || (email && u.email.toLowerCase() === email.toLowerCase())
      );
      if (
        target?.role === "admin" ||
        (email && email.trim().toLowerCase() === "admin@hollywoodhotel.rw")
      ) {
        return NextResponse.json(
          { success: false, error: "Forbidden: managers cannot delete administrator accounts." },
          { status: 403 }
        );
      }
    }

    await deleteStaffUser(uid || "", email);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to delete user";
    console.error("DELETE /api/admin/users error:", error);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 400 }
    );
  }
}
