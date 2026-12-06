import { NextResponse } from "next/server";
import { getAdminAuth, readUsersFile, type UserRole } from "@/lib/firebaseAdmin";

export interface AuthenticatedStaff {
  uid: string;
  email: string;
  role: UserRole;
}

const VALID_ROLES: UserRole[] = [
  "admin",
  "manager",
  "cashier",
  "receptionist",
  "accountant",
];

/**
 * Verify the Firebase ID token from the Authorization: Bearer <token> header
 * and resolve the staff user's role. Returns either `{ staff }` or `{ errorResponse }`.
 */
export async function requireStaff(
  req: Request,
  allowedRoles?: UserRole[]
): Promise<
  | { staff: AuthenticatedStaff; errorResponse?: never }
  | { staff?: never; errorResponse: NextResponse }
> {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Unauthorized: missing authentication token." },
        { status: 401 }
      ),
    };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Unauthorized: empty authentication token." },
        { status: 401 }
      ),
    };
  }

  try {
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || "").toLowerCase();

    let role: UserRole | undefined = VALID_ROLES.includes(decoded.role as UserRole)
      ? (decoded.role as UserRole)
      : undefined;

    if (!role && email) {
      const users = await readUsersFile();
      const found = users.find((u) => u.email.toLowerCase() === email);
      if (found && VALID_ROLES.includes(found.role)) {
        role = found.role;
      }
    }

    if (!role) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: "Forbidden: user does not have a valid staff role." },
          { status: 403 }
        ),
      };
    }

    if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: "Forbidden: insufficient permissions." },
          { status: 403 }
        ),
      };
    }

    return {
      staff: {
        uid: decoded.uid,
        email: decoded.email || "",
        role,
      },
    };
  } catch (err) {
    console.error("Token verification failed:", err);
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Unauthorized: invalid or expired token." },
        { status: 401 }
      ),
    };
  }
}

/**
 * Optionally verify a staff Bearer token. Returns `AuthenticatedStaff` if valid,
 * or `null` when no valid staff Bearer token is present.
 */
export async function getOptionalStaff(req: Request): Promise<AuthenticatedStaff | null> {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const result = await requireStaff(req);
  return result.staff ?? null;
}
