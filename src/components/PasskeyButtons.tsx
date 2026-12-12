"use client";

import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

function usePasskeySupport(): boolean {
  return useSyncExternalStore(noSubscribe, browserSupportsWebAuthn, () => false);
}

async function postJson(url: string, body?: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Something went wrong.");
  return data;
}

function errorText(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") return "Biometric prompt was cancelled.";
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function PasskeyLogin() {
  const router = useRouter();
  const supported = usePasskeySupport();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!supported) return null;

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const options = await postJson("/api/webauthn/login/options");
      const response = await startAuthentication({ optionsJSON: options as never });
      const result = await postJson("/api/webauthn/login/verify", { response });
      router.push(String(result.redirect));
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <button type="button" onClick={signIn} disabled={busy}>
        {busy ? "Waiting for biometrics..." : "Sign in with biometrics"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export function PasskeyRegister({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const supported = usePasskeySupport();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");

  if (!supported) return <p className="muted">This browser does not support passkeys.</p>;

  async function register() {
    setBusy(true);
    setError(null);
    try {
      const options = await postJson("/api/webauthn/register/options");
      const response = await startRegistration({ optionsJSON: options as never });
      await postJson("/api/webauthn/register/verify", { response, label });
      setLabel("");
      onDone?.();
      router.refresh();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <label>
        Name for this device (optional)
        <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={60} placeholder="My phone" />
      </label>
      <button type="button" onClick={register} disabled={busy}>
        {busy ? "Waiting for biometrics..." : "Add passkey"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
