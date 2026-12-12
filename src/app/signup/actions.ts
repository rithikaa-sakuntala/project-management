"use server";

import { hashPassword } from "@/lib/password";
import { sendOtp, verifyPath } from "@/lib/otp";
import { devCodesVisible } from "@/lib/sms";
import { phoneTaken } from "@/lib/users";
import { MIN_PASSWORD_LENGTH, field, normalizePhone, rawField, type FormState } from "@/lib/validation";
import { redirect } from "next/navigation";

export async function signupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const workspaceName = field(formData, "workspaceName");
  const name = field(formData, "name");
  const phone = normalizePhone(field(formData, "phone"));
  const password = rawField(formData, "password");
  if (!workspaceName) return { error: "Workspace name is required." };
  if (!name) return { error: "Your name is required." };
  if (!phone) return { error: "Enter a valid mobile number, starting with the country code (for example +14155550100)." };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (phoneTaken(phone)) return { error: "An account already uses this mobile number." };

  const payload = JSON.stringify({ workspaceName, name, passwordHash: await hashPassword(password) });
  const issued = await sendOtp(phone, "signup", payload);
  if (!issued.ok) return { error: issued.error };
  redirect(verifyPath("signup", phone, devCodesVisible() ? issued.code : undefined));
}
