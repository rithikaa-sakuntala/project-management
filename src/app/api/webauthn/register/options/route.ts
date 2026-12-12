import { generateRegistrationOptions } from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { issueChallenge, listPasskeys } from "@/lib/passkeys";
import { RP_NAME, REGISTER_COOKIE, challengeCookieOptions, relyingParty } from "@/lib/webauthn";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const { rpID } = await relyingParty();
  const existing = listPasskeys(user.id);
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userName: user.phone,
    userDisplayName: user.name,
    userID: new TextEncoder().encode(String(user.id)),
    attestationType: "none",
    excludeCredentials: existing.map((passkey) => ({
      id: passkey.credentialId,
      transports: passkey.transports as never,
    })),
    authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
  });

  const challengeId = issueChallenge("register", options.challenge, user.id);
  (await cookies()).set(REGISTER_COOKIE, challengeId, challengeCookieOptions());
  return NextResponse.json(options);
}
