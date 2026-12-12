import { createHash, randomInt } from "node:crypto";
import { getDb } from "./db";
import { sendSms } from "./sms";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export type OtpPurpose = "login" | "signup";

export type OtpIssue =
  | { ok: true; code: string }
  | { ok: false; error: string };

export type OtpCheck =
  | { ok: true; payload: string | null }
  | { ok: false; error: string };

function hashCode(phone: string, code: string): string {
  return createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

export function issueOtp(phone: string, purpose: OtpPurpose, payload: string | null = null, now = Date.now()): OtpIssue {
  const db = getDb();
  const latest = db
    .prepare("SELECT created_at AS createdAt FROM otp_codes WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1")
    .get(phone, purpose) as { createdAt: string } | undefined;
  if (latest && now - Date.parse(latest.createdAt) < OTP_RESEND_MS) {
    return { ok: false, error: "Please wait a minute before requesting another code." };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  db.prepare(
    "INSERT INTO otp_codes (phone, purpose, code_hash, payload, expires_at) VALUES (?, ?, ?, ?, ?)",
  ).run(phone, purpose, hashCode(phone, code), payload, new Date(now + OTP_TTL_MS).toISOString());
  return { ok: true, code };
}

export async function sendOtp(phone: string, purpose: OtpPurpose, payload: string | null = null): Promise<OtpIssue> {
  const issued = issueOtp(phone, purpose, payload);
  if (issued.ok) {
    await sendSms(phone, `Your verification code is ${issued.code}. It expires in 5 minutes.`);
  }
  return issued;
}

export function verifyPath(purpose: OtpPurpose, phone: string, devCode?: string): string {
  const params = new URLSearchParams({ purpose, phone });
  if (devCode) params.set("devCode", devCode);
  return `/verify?${params.toString()}`;
}

export function checkOtp(phone: string, purpose: OtpPurpose, code: string, now = Date.now()): OtpCheck {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, code_hash AS codeHash, payload, attempts, expires_at AS expiresAt
       FROM otp_codes
       WHERE phone = ? AND purpose = ? AND consumed_at IS NULL
       ORDER BY id DESC LIMIT 1`,
    )
    .get(phone, purpose) as
    | { id: number; codeHash: string; payload: string | null; attempts: number; expiresAt: string }
    | undefined;
  if (!row || Date.parse(row.expiresAt) < now || row.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, error: "This code has expired. Request a new one." };
  }
  if (hashCode(phone, code) !== row.codeHash) {
    db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?").run(row.id);
    return { ok: false, error: "That code is not correct." };
  }
  db.prepare("UPDATE otp_codes SET consumed_at = ? WHERE id = ?").run(new Date(now).toISOString(), row.id);
  return { ok: true, payload: row.payload };
}
