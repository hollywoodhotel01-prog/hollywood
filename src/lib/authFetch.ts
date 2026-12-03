"use client";

import { auth } from "@/lib/firebase";

/**
 * Returns headers with the current Firebase user's ID token if signed in.
 */
export async function getAuthHeaders(
  extraHeaders: Record<string, string> = {}
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extraHeaders };
  try {
    if (typeof auth.authStateReady === "function") {
      await auth.authStateReady();
    }
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    }
  } catch (err) {
    console.warn("Could not retrieve Firebase ID token:", err);
  }
  return headers;
}

/**
 * Wrapper around `fetch` that automatically attaches `Authorization: Bearer <token>`.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const baseHeaders: Record<string, string> = {};
  if (init.headers) {
    const h = new Headers(init.headers);
    h.forEach((value, key) => {
      baseHeaders[key] = value;
    });
  }

  const headers = await getAuthHeaders(baseHeaders);
  return fetch(input, { ...init, headers });
}
