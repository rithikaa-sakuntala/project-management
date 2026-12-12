import { requireAnyUser } from "@/lib/auth";
import { listPasskeys } from "@/lib/passkeys";
import { PasskeyRegister } from "@/components/PasskeyButtons";
import { removePasskeyAction } from "./actions";

export default async function AccountPage() {
  const user = await requireAnyUser();
  const passkeys = listPasskeys(user.id);

  return (
    <>
      <h1>Account</h1>
      <section className="card narrow">
        <h2>Biometric sign-in</h2>
        <p className="muted">
          A passkey lets you sign in with Face ID, Touch ID or your fingerprint on this device. Add one on each phone you
          use. Passkeys work only on the domain they were created on.
        </p>
        {passkeys.length === 0 ? (
          <p className="muted">No passkeys yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Device</th>
                <th>Added</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {passkeys.map((passkey) => (
                <tr key={passkey.credentialId}>
                  <td>{passkey.label}</td>
                  <td>{passkey.createdAt.slice(0, 10)}</td>
                  <td>
                    <form action={removePasskeyAction}>
                      <input type="hidden" name="credentialId" value={passkey.credentialId} />
                      <button type="submit" className="secondary">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <PasskeyRegister />
      </section>
    </>
  );
}
