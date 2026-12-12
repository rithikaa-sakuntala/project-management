import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { PasskeyLogin } from "@/components/PasskeyButtons";
import { loginWithPasswordAction, requestLoginCodeAction } from "./actions";

export default function LoginPage() {
  return (
    <main className="auth">
      <h1>Sign in</h1>
      <section className="card">
        <h2>With biometrics</h2>
        <PasskeyLogin />
        <p className="muted">Available after you add a passkey from your account page.</p>
      </section>
      <section className="card">
        <h2>With password</h2>
        <ActionForm action={loginWithPasswordAction} submitLabel="Sign in">
          <label>
            Mobile number
            <input name="phone" type="tel" autoComplete="tel" placeholder="+14155550100" required />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
        </ActionForm>
      </section>
      <section className="card">
        <h2>With a one-time code</h2>
        <ActionForm action={requestLoginCodeAction} submitLabel="Send code">
          <label>
            Mobile number
            <input name="phone" type="tel" autoComplete="tel" placeholder="+14155550100" required />
          </label>
        </ActionForm>
      </section>
      <p className="muted">
        New workspace? <Link href="/signup">Create one</Link>
      </p>
    </main>
  );
}
