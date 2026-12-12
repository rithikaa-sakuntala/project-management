import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { devCodesVisible } from "@/lib/sms";
import { verifyCodeAction } from "./actions";

type SearchParams = Promise<{ purpose?: string; phone?: string; devCode?: string }>;

export default async function VerifyPage({ searchParams }: { searchParams: SearchParams }) {
  const { purpose, phone, devCode } = await searchParams;
  const isSignup = purpose === "signup";
  return (
    <main className="auth">
      <h1>Enter your code</h1>
      <p className="muted">We sent a 6-digit code by SMS to {phone ?? "your phone"}. It expires in 5 minutes.</p>
      {devCodesVisible() && devCode && (
        <p className="notice">Development mode: your code is {devCode}.</p>
      )}
      <section className="card">
        <ActionForm action={verifyCodeAction} submitLabel={isSignup ? "Create workspace" : "Sign in"}>
          <input type="hidden" name="phone" value={phone ?? ""} />
          <input type="hidden" name="purpose" value={isSignup ? "signup" : "login"} />
          <label>
            Code
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
          </label>
        </ActionForm>
      </section>
      <p className="muted">
        <Link href={isSignup ? "/signup" : "/login"}>Back</Link>
      </p>
    </main>
  );
}
