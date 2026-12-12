import { verifyRegistrationResponse, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { addPasskey, consumeChallenge } from "@/lib/passkeys";
import { REGISTER_COOKIE, relyingParty } from "@/lib/webauthn";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const store = await cookies();
  const challengeId = store.get(REGISTER_COOKIE)?.value ?? "";
  store.delete(REGISTER_COOKIE);
  const consumed = consumeChallenge(challengeId, "register");
  if (!consumed || consumed.userId !== user.id) {
    return NextResponse.json({ error: "This request expired. Try again." }, { status: 400 });
  }

  const body = (await request.json()) as { response: RegistrationResponseJSON; label?: string };
  const { rpID, origin } = await relyingParty();
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: consumed.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch {
    return NextResponse.json({ error: "The passkey could not be verified." }, { status: 400 });
  }
  if (!verification.verified) {
    return NextResponse.json({ error: "The passkey could not be verified." }, { status: 400 });
  }

  const { credential } = verification.registrationInfo;
  const label = (body.label ?? "").trim().slice(0, 60) || "This device";
  addPasskey(user.id, {
    credentialId: credential.id,
    publicKey: credential.publicKey,
    counter: credential.counter,
    transports: credential.transports ?? [],
    label,
  });
  return NextResponse.json({ ok: true });
}
