import { getDb } from "./db";
import type { ClientStatus } from "./validation";

export type ClientRecord = {
  id: number;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  status: ClientStatus;
};

export type ClientFields = Omit<ClientRecord, "id" | "status">;

const SELECT_CLIENT = "SELECT id, name, company, email, phone, notes, status FROM clients";

export function listClients(workspaceId: number): ClientRecord[] {
  return getDb()
    .prepare(`${SELECT_CLIENT} WHERE workspace_id = ? ORDER BY name COLLATE NOCASE`)
    .all(workspaceId) as ClientRecord[];
}

export function getClient(workspaceId: number, id: number): ClientRecord | null {
  return (
    (getDb().prepare(`${SELECT_CLIENT} WHERE workspace_id = ? AND id = ?`).get(workspaceId, id) as
      | ClientRecord
      | undefined) ?? null
  );
}

export function createClient(workspaceId: number, fields: ClientFields): number {
  const result = getDb()
    .prepare("INSERT INTO clients (workspace_id, name, company, email, phone, notes) VALUES (?, ?, ?, ?, ?, ?)")
    .run(workspaceId, fields.name, fields.company, fields.email, fields.phone, fields.notes);
  return Number(result.lastInsertRowid);
}

export function updateClient(workspaceId: number, id: number, fields: ClientFields & { status: ClientStatus }): boolean {
  const result = getDb()
    .prepare(
      `UPDATE clients SET name = ?, company = ?, email = ?, phone = ?, notes = ?, status = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .run(fields.name, fields.company, fields.email, fields.phone, fields.notes, fields.status, workspaceId, id);
  return result.changes > 0;
}
