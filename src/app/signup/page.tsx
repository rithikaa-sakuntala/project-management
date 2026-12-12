import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation";
import { signupAction } from "./actions";

export default function SignupPage() {
  return (
    <main className="auth">
      <h1>Create a workspace</h1>
      <section className="card">
        <ActionForm action={signupAction} submitLabel="Send code">
          <label>
            Workspace name
            <input name="workspaceName" required maxLength={120} placeholder="Acme Studio" />
          </label>
          <label>
            Your name
            <input name="name" required maxLength={120} autoComplete="name" />
          </label>
          <label>
            Mobile number
            <input name="phone" type="tel" autoComplete="tel" placeholder="+14155550100" required />
          </label>
          <label>
            Password (at least {MIN_PASSWORD_LENGTH} characters)
            <input name="password" type="password" minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" required />
          </label>
        </ActionForm>
      </section>
      <p className="muted">
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </main>
  );
}
