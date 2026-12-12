import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { consumeChallenge, findPasskey, updatePasskeyCounter } from "@/lib/passkeys";
import { findUserRole } from "@/lib/users";
import { LOGIN_COOKIE, relyingParty } from "@/lib/webauthn";

const FAILED = { error: "Biometric sign-in did not work. Use your password or a code instead." };

export async function POST(request: Request) {
  const store = await cookies();
  const challengeId = store.get(LOGIN_COOKIE)?.value ?? "";
  store.delete(LOGIN_COOKIE);
  const consumed = consumeChallenge(challengeId, "login");
  if (!consumed) return NextResponse.json(FAILED, { status: 400 });

  const body = (await request.json()) as { response: AuthenticationResponseJSON };
  const passkey = findPasskey(body.response.id);
  if (!passkey) return NextResponse.json(FAILED, { status: 400 });

  const { rpID, origin } = await relyingParty();
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: consumed.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(passkey.publicKey) as Uint8Array<ArrayBuffer>,
        counter: passkey.counter,
        transports: passkey.transports as never,
      },
      requireUserVerification: true,
    });
  } catch {
    return NextResponse.json(FAILED, { status: 400 });
  }
  if (!verification.verified) return NextResponse.json(FAILED, { status: 400 });

  const { newCounter } = verification.authenticationInfo;
  if (newCounter !== 0 && newCounter <= passkey.counter) {
    return NextResponse.json(FAILED, { status: 400 });
  }
  updatePasskeyCounter(passkey.credentialId, newCounter);

  const role = findUserRole(passkey.userId);
  if (!role) return NextResponse.json(FAILED, { status: 400 });
  await createSession(passkey.userId);
  return NextResponse.json({ redirect: role === "client" ? "/portal" : "/projects" });
}
