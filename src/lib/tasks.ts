import { getDb } from "./db";
import { getProject } from "./projects";
import { findStaffMember } from "./users";
import type { TaskStatus } from "./validation";

export type TaskRecord = {
  id: number;
  title: string;
  status: TaskStatus;
  assigneeId: number | null;
  assigneeName: string | null;
  dueDate: string | null;
};

export type TaskFields = {
  title: string;
  assigneeId: number | null;
  dueDate: string | null;
};

export function listTasks(workspaceId: number, projectId: number): TaskRecord[] {
  return getDb()
    .prepare(
      `SELECT t.id, t.title, t.status, t.assignee_id AS assigneeId, u.name AS assigneeName, t.due_date AS dueDate
       FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id
       WHERE t.workspace_id = ? AND t.project_id = ?
       ORDER BY t.created_at, t.id`,
    )
    .all(workspaceId, projectId) as TaskRecord[];
}

export function createTask(workspaceId: number, projectId: number, fields: TaskFields): number | null {
  if (!getProject(workspaceId, projectId)) return null;
  if (fields.assigneeId !== null && !findStaffMember(workspaceId, fields.assigneeId)) return null;
  const result = getDb()
    .prepare("INSERT INTO tasks (workspace_id, project_id, title, assignee_id, due_date) VALUES (?, ?, ?, ?, ?)")
    .run(workspaceId, projectId, fields.title, fields.assigneeId, fields.dueDate);
  return Number(result.lastInsertRowid);
}

export function setTaskStatus(workspaceId: number, taskId: number, status: TaskStatus): boolean {
  const result = getDb()
    .prepare("UPDATE tasks SET status = ? WHERE workspace_id = ? AND id = ?")
    .run(status, workspaceId, taskId);
  return result.changes > 0;
}
