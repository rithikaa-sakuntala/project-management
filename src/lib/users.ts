import { getDb } from "./db";
import type { Role } from "./auth";

export type StaffMember = { id: number; name: string; phone: string; role: Role };

export type PortalUser = { id: number; name: string; phone: string };

export type NewUser = {
  name: string;
  phone: string;
  passwordHash: string | null;
  role: Role;
  clientId: number | null;
};

const STAFF_ROLES = "('owner', 'member')";

export function listStaff(workspaceId: number): StaffMember[] {
  return getDb()
    .prepare(
      `SELECT id, name, phone, role FROM users
       WHERE workspace_id = ? AND role IN ${STAFF_ROLES} ORDER BY name COLLATE NOCASE`,
    )
    .all(workspaceId) as StaffMember[];
}

export function findStaffMember(workspaceId: number, id: number): StaffMember | null {
  return (
    (getDb()
      .prepare(`SELECT id, name, phone, role FROM users WHERE workspace_id = ? AND id = ? AND role IN ${STAFF_ROLES}`)
      .get(workspaceId, id) as StaffMember | undefined) ?? null
  );
}

export function getPortalUser(workspaceId: number, clientId: number): PortalUser | null {
  return (
    (getDb()
      .prepare("SELECT id, name, phone FROM users WHERE workspace_id = ? AND client_id = ? AND role = 'client'")
      .get(workspaceId, clientId) as PortalUser | undefined) ?? null
  );
}

export function phoneTaken(phone: string): boolean {
  return getDb().prepare("SELECT 1 FROM users WHERE phone = ?").get(phone) !== undefined;
}

export function findUserByPhone(phone: string): { id: number; role: Role; passwordHash: string | null } | null {
  return (
    (getDb()
      .prepare("SELECT id, role, password_hash AS passwordHash FROM users WHERE phone = ?")
      .get(phone) as { id: number; role: Role; passwordHash: string | null } | undefined) ?? null
  );
}

export function findUserRole(userId: number): Role | null {
  const row = getDb().prepare("SELECT role FROM users WHERE id = ?").get(userId) as { role: Role } | undefined;
  return row?.role ?? null;
}

export function createUser(workspaceId: number, user: NewUser): number {
  const result = getDb()
    .prepare(
      "INSERT INTO users (workspace_id, phone, name, password_hash, role, client_id) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(workspaceId, user.phone, user.name, user.passwordHash, user.role, user.clientId);
  return Number(result.lastInsertRowid);
}

export function registerOwner(
  workspaceName: string,
  owner: Omit<NewUser, "role" | "clientId">,
): { workspaceId: number; userId: number } {
  const db = getDb();
  return db.transaction(() => {
    const workspace = db.prepare("INSERT INTO workspaces (name) VALUES (?)").run(workspaceName);
    const workspaceId = Number(workspace.lastInsertRowid);
    const userId = createUser(workspaceId, { ...owner, role: "owner", clientId: null });
    return { workspaceId, userId };
  })();
}
