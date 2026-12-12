"use server";

import { redirect } from "next/navigation";
import { createSession } from "@/lib/auth";
import { checkOtp } from "@/lib/otp";
import { findUserByPhone, phoneTaken, registerOwner } from "@/lib/users";
import { field, isOneOf, normalizePhone, type FormState } from "@/lib/validation";

const PURPOSES = ["login", "signup"] as const;

type PendingSignup = { workspaceName: string; name: string; passwordHash: string };

export async function verifyCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const phone = normalizePhone(field(formData, "phone"));
  const purpose = field(formData, "purpose");
  const code = field(formData, "code");
  if (!phone || !isOneOf(PURPOSES, purpose)) return { error: "This code link is not valid. Start again." };
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code." };

  const checked = checkOtp(phone, purpose, code);
  if (!checked.ok) return { error: checked.error };

  if (purpose === "login") {
    const user = findUserByPhone(phone);
    if (!user) return { error: "No account uses this mobile number." };
    await createSession(user.id);
    redirect(user.role === "client" ? "/portal" : "/projects");
  }

  const pending = JSON.parse(checked.payload ?? "null") as PendingSignup | null;
  if (!pending) return { error: "This signup could not be completed. Start again." };
  if (phoneTaken(phone)) return { error: "An account already uses this mobile number." };
  const { userId } = registerOwner(pending.workspaceName, {
    name: pending.name,
    phone,
    passwordHash: pending.passwordHash,
  });
  await createSession(userId);
  redirect("/projects");
}
