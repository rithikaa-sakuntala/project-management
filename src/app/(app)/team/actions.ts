"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { createUser, phoneTaken } from "@/lib/users";
import { MIN_PASSWORD_LENGTH, field, normalizePhone, rawField, type FormState } from "@/lib/validation";

export async function addTeamMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || user.role !== "owner") return { error: "Only the workspace owner can add team members." };

  const name = field(formData, "name");
  if (!name) return { error: "Name is required." };
  const phone = normalizePhone(field(formData, "phone"));
  if (!phone) return { error: "Enter a valid mobile number, starting with the country code (for example +14155550100)." };
  if (phoneTaken(phone)) return { error: "An account already uses this mobile number." };
  const password = rawField(formData, "password");
  if (password && password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters, or left empty.` };
  }

  createUser(user.workspaceId, {
    name,
    phone,
    passwordHash: password ? await hashPassword(password) : null,
    role: "member",
    clientId: null,
  });
  revalidatePath("/team");
  return null;
}
