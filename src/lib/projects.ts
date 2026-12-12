import { getDb } from "./db";
import { getClient } from "./clients";
import type { ProjectStatus } from "./validation";

export type ProjectRecord = {
  id: number;
  clientId: number;
  clientName: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  dueDate: string | null;
  taskCount: number;
  doneCount: number;
};

export type ProjectFields = {
  name: string;
  description: string | null;
  status: ProjectStatus;
  dueDate: string | null;
};

const SELECT_PROJECT = `
  SELECT p.id, p.client_id AS clientId, c.name AS clientName, p.name, p.description, p.status,
    p.due_date AS dueDate,
    (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS taskCount,
    (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') AS doneCount
  FROM projects p JOIN clients c ON c.id = p.client_id`;

export function listProjects(workspaceId: number, clientId: number | null = null): ProjectRecord[] {
  return getDb()
    .prepare(
      `${SELECT_PROJECT} WHERE p.workspace_id = ? AND (? IS NULL OR p.client_id = ?)
       ORDER BY p.created_at DESC, p.id DESC`,
    )
    .all(workspaceId, clientId, clientId) as ProjectRecord[];
}

export function getProject(workspaceId: number, id: number): ProjectRecord | null {
  return (
    (getDb().prepare(`${SELECT_PROJECT} WHERE p.workspace_id = ? AND p.id = ?`).get(workspaceId, id) as
      | ProjectRecord
      | undefined) ?? null
  );
}

export function createProject(workspaceId: number, clientId: number, fields: ProjectFields): number | null {
  if (!getClient(workspaceId, clientId)) return null;
  const result = getDb()
    .prepare(
      "INSERT INTO projects (workspace_id, client_id, name, description, status, due_date) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(workspaceId, clientId, fields.name, fields.description, fields.status, fields.dueDate);
  return Number(result.lastInsertRowid);
}

export function updateProject(workspaceId: number, id: number, fields: ProjectFields): boolean {
  const result = getDb()
    .prepare("UPDATE projects SET name = ?, description = ?, status = ?, due_date = ? WHERE workspace_id = ? AND id = ?")
    .run(fields.name, fields.description, fields.status, fields.dueDate, workspaceId, id);
  return result.changes > 0;
}
