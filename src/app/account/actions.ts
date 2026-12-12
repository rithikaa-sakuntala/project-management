"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { removePasskey } from "@/lib/passkeys";
import { field } from "@/lib/validation";

export async function removePasskeyAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const credentialId = field(formData, "credentialId");
  if (!credentialId) return;
  removePasskey(user.id, credentialId);
  revalidatePath("/account");
}
