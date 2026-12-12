import { headers } from "next/headers";

export const RP_NAME = "Revolte PM";
export const REGISTER_COOKIE = "revolte_passkey_register";
export const LOGIN_COOKIE = "revolte_passkey_login";

export function challengeCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/api/webauthn",
    maxAge: 300,
  };
}

export async function relyingParty(): Promise<{ rpID: string; origin: string }> {
  const requestHeaders = await headers();
  const host = (requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost")
    .split(",")[0]
    .trim();
  const hostname = host.replace(/:\d+$/, "");
  const local = hostname === "localhost" || hostname === "127.0.0.1";
  const proto = requestHeaders.get("x-forwarded-proto")?.split(",")[0].trim() ?? (local ? "http" : "https");
  return { rpID: hostname, origin: `${proto}://${host}` };
}
