import Link from "next/link";
import type { CurrentUser } from "@/lib/auth";
import { logoutAction } from "@/app/login/actions";

export function Nav({ user }: { user: CurrentUser }) {
  return (
    <header className="topbar">
      <Link href="/projects" className="brand">
        Revolte PM
      </Link>
      <nav>
        <Link href="/projects">Projects</Link>
        <Link href="/clients">Clients</Link>
        {user.role === "owner" && <Link href="/team">Team</Link>}
        <Link href="/account">Account</Link>
      </nav>
      <div className="userbox">
        <span>{user.name}</span>
        <form action={logoutAction}>
          <button type="submit" className="link-button">
            Log out
          </button>
        </form>
      </div>
    </header>
  );
}
