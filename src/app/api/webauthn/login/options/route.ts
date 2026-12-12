import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { issueChallenge } from "@/lib/passkeys";
import { LOGIN_COOKIE, challengeCookieOptions, relyingParty } from "@/lib/webauthn";

export async function POST() {
  const { rpID } = await relyingParty();
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "required",
  });

  const challengeId = issueChallenge("login", options.challenge, null);
  (await cookies()).set(LOGIN_COOKIE, challengeId, challengeCookieOptions[[(test)]]);
  return NextResponse.json(options);
}
