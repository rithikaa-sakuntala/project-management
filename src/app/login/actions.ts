"use server";

import { redirect } from "next/navigation";
import { createSession, endSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { sendOtp, verifyPath } from "@/lib/otp";
import { devCodesVisible } from "@/lib/sms";
import { findUserByPhone } from "@/lib/users";
import { field, normalizePhone, rawField, type FormState } from "@/lib/validation";

export async function loginWithPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const phone = normalizePhone(field(formData, "phone"));
  const password = rawField(formData, "password");
  if (!phone || !password) return { error: "Enter your mobile number and password." };
  const user = findUserByPhone(phone);
  if (!user || !(await verifyPassword(password, user.passwordHash ?? ""))) {
    return { error: "Mobile number or password is incorrect." };
  }
  await createSession(user.id);
  redirect(user.role === "client" ? "/portal" : "/projects");
}

export async function requestLoginCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const phone = normalizePhone(field(formData, "phone"));
  if (!phone) return { error: "Enter a valid mobile number, starting with the country code (for example +14155550100)." };
  if (!findUserByPhone(phone)) return { error: "No account uses this mobile number." };
  const issued = await sendOtp(phone, "login");
  if (!issued.ok) return { error: issued.error };
  redirect(verifyPath("login", phone, devCodesVisible() ? issued.code : undefined));
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}
