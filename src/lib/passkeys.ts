import { randomUUID } from "node:crypto";
import { getDb } from "./db";

export const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export type ChallengePurpose = "register" | "login";

export type StoredPasskey = {
  credentialId: string;
  userId: number;
  publicKey: Uint8Array;
  counter: number;
  transports: string[];
};

export type PasskeySummary = {
  credentialId: string;
  label: string;
  createdAt: string;
  transports: string[];
};

function parseTransports(value: string | null): string[] {
  return value ? (JSON.parse(value) as string[]) : [];
}

export function issueChallenge(
  purpose: ChallengePurpose,
  challenge: string,
  userId: number | null,
  now = Date.now(),
): string {
  const db = getDb();
  db.prepare("DELETE FROM webauthn_challenges WHERE expires_at < ?").run(new Date(now).toISOString());
  const id = randomUUID();
  db.prepare("INSERT INTO webauthn_challenges (id, challenge, user_id, purpose, expires_at) VALUES (?, ?, ?, ?, ?)").run(
    id,
    challenge,
    userId,
    purpose,
    new Date(now + CHALLENGE_TTL_MS).toISOString(),
  );
  return id;
}

export function consumeChallenge(
  id: string,
  purpose: ChallengePurpose,
  now = Date.now(),
): { challenge: string; userId: number | null } | null {
  const row = getDb()
    .prepare(
      "DELETE FROM webauthn_challenges WHERE id = ? AND purpose = ? RETURNING challenge, user_id AS userId, expires_at AS expiresAt",
    )
    .get(id, purpose) as { challenge: string; userId: number | null; expiresAt: string } | undefined;
  if (!row || Date.parse(row.expiresAt) < now) return null;
  return { challenge: row.challenge, userId: row.userId };
}

export function addPasskey(
  userId: number,
  passkey: { credentialId: string; publicKey: Uint8Array; counter: number; transports: string[]; label: string },
): void {
  getDb()
    .prepare("INSERT INTO passkeys (credential_id, user_id, public_key, counter, transports, label) VALUES (?, ?, ?, ?, ?, ?)")
    .run(
      passkey.credentialId,
      userId,
      Buffer.from(passkey.publicKey),
      passkey.counter,
      JSON.stringify(passkey.transports),
      passkey.label,
    );
}

export function listPasskeys(userId: number): PasskeySummary[] {
  const rows = getDb()
    .prepare(
      "SELECT credential_id AS credentialId, label, created_at AS createdAt, transports FROM passkeys WHERE user_id = ? ORDER BY created_at",
    )
    .all(userId) as { credentialId: string; label: string; createdAt: string; transports: string | null }[];
  return rows.map((row) => ({ ...row, transports: parseTransports(row.transports) }));
}

export function findPasskey(credentialId: string): StoredPasskey | null {
  const row = getDb()
    .prepare(
      "SELECT credential_id AS credentialId, user_id AS userId, public_key AS publicKey, counter, transports FROM passkeys WHERE credential_id = ?",
    )
    .get(credentialId) as
    | { credentialId: string; userId: number; publicKey: Buffer; counter: number; transports: string | null }
    | undefined;
  if (!row) return null;
  return { ...row, transports: parseTransports(row.transports) };
}

export function updatePasskeyCounter(credentialId: string, counter: number): void {
  getDb().prepare("UPDATE passkeys SET counter = ? WHERE credential_id = ?").run(counter, credentialId);
}

export function removePasskey(userId: number, credentialId: string): boolean {
  return getDb().prepare("DELETE FROM passkeys WHERE credential_id = ? AND user_id = ?").run(credentialId, userId).changes > 0;
}
