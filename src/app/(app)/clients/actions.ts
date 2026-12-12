"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient, getClient, updateClient, type ClientFields } from "@/lib/clients";
import { hashPassword } from "@/lib/password";
import { getPortalUser, phoneTaken, createUser } from "@/lib/users";
import {
  CLIENT_STATUSES,
  MIN_PASSWORD_LENGTH,
  field,
  isEmail,
  isOneOf,
  normalizePhone,
  optionalField,
  parseId,
  rawField,
  type FormState,
  type Parsed,
} from "@/lib/validation";

function readClientFields(form: FormData): Parsed<ClientFields> {
  const name = field(form, "name");
  if (!name) return { ok: false, error: "Client name is required." };
  const email = field(form, "email").toLowerCase();
  if (email && !isEmail(email)) return { ok: false, error: "Enter a valid email address." };
  return {
    ok: true,
    value: {
      name,
      company: optionalField(form, "company"),
      email: email || null,
      phone: optionalField(form, "phone"),
      notes: optionalField(form, "notes"),
    },
  };
}

export async function createClientAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireStaff();
  const parsed = readClientFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const id = createClient(user.workspaceId, parsed.value);
  redirect(`/clients/${id}`);
}

export async function updateClientAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireStaff();
  const id = parseId(field(formData, "id"));
  if (!id) return { error: "Client not found." };
  const parsed = readClientFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const status = field(formData, "status");
  if (!isOneOf(CLIENT_STATUSES, status)) return { error: "Choose a valid status." };
  if (!updateClient(user.workspaceId, id, { ...parsed.value, status })) return { error: "Client not found." };
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return null;
}

export async function createPortalLoginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireStaff();
  const clientId = parseId(field(formData, "clientId"));
  if (!clientId || !getClient(user.workspaceId, clientId)) return { error: "Client not found." };
  if (getPortalUser(user.workspaceId, clientId)) return { error: "This client already has a portal login." };

  const name = field(formData, "name");
  if (!name) return { error: "Contact name is required." };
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
    role: "client",
    clientId,
  });
  revalidatePath(`/clients/${clientId}`);
  return null;
}
