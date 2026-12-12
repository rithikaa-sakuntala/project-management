"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/validation";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  children: ReactNode;
};

export function ActionForm({ action, submitLabel, children }: Props) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="stack">
      {children}
      {state?.error && <p role="alert" className="error">{state.error}</p>}
      <SubmitButton label={submitLabel} />
    </form>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? "Please wait..." : label}
    </button>
  );
}
