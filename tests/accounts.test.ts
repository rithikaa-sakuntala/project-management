import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";
import { checkOtp, issueOtp, OTP_MAX_ATTEMPTS, OTP_TTL_MS } from "@/lib/otp";
import { normalizePhone } from "@/lib/validation";

function uniquePhone(): string {
  return `+1415${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
}

describe("passwords", () => {
  it("verifies the right password and rejects others", async () => {
    const stored = await hashPassword("correct horse");
    expect(await verifyPassword("correct horse", stored)).toBe(true);
    expect(await verifyPassword("wrong horse", stored)).toBe(false);
  });

  it("salts each hash", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });

  it("rejects a malformed stored value", async () => {
    expect(await verifyPassword("anything", "")).toBe(false);
  });
});

describe("mobile numbers", () => {
  it("keeps a valid international number and strips separators", () => {
    expect(normalizePhone("+1 (415) 555-0100")).toBe("+14155550100");
  });

  it("rejects numbers without a country code or with letters", () => {
    expect(normalizePhone("4155550100")).toBeNull();
    expect(normalizePhone("+1415abc")).toBeNull();
    expect(normalizePhone("+123")).toBeNull();
  });
});

describe("one-time codes", () => {
  it("accepts the right code once", () => {
    const phone = uniquePhone();
    const issued = issueOtp(phone, "login");
    if (!issued.ok) throw new Error("expected a code");
    expect(checkOtp(phone, "login", issued.code).ok).toBe(true);
    expect(checkOtp(phone, "login", issued.code).ok).toBe(false);
  });

  it("makes a second request wait", () => {
    const phone = uniquePhone();
    expect(issueOtp(phone, "login").ok).toBe(true);
    expect(issueOtp(phone, "login").ok).toBe(false);
  });

  it("rejects an expired code", () => {
    const phone = uniquePhone();
    const past = Date.now() - OTP_TTL_MS * 2;
    const issued = issueOtp(phone, "login", null, past);
    if (!issued.ok) throw new Error("expected a code");
    expect(checkOtp(phone, "login", issued.code).ok).toBe(false);
  });

  it("voids the code after too many wrong tries", () => {
    const phone = uniquePhone();
    const issued = issueOtp(phone, "login");
    if (!issued.ok) throw new Error("expected a code");
    const wrong = issued.code === "000000" ? "111111" : "000000";
    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) checkOtp(phone, "login", wrong);
    expect(checkOtp(phone, "login", issued.code).ok).toBe(false);
  });

  it("keeps the signup payload for the verified signup", () => {
    const phone = uniquePhone();
    const issued = issueOtp(phone, "signup", '{"workspaceName":"Acme"}');
    if (!issued.ok) throw new Error("expected a code");
    const checked = checkOtp(phone, "signup", issued.code);
    expect(checked).toEqual({ ok: true, payload: '{"workspaceName":"Acme"}' });
  });
});
