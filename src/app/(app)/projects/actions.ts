"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createProject, updateProject, type ProjectFields } from "@/lib/projects";
import { createTask, setTaskStatus } from "@/lib/tasks";
import {
  PROJECT_STATUSES,
  TASK_STATUSES,
  field,
  isOneOf,
  optionalField,
  parseId,
  readDate,
  type FormState,
  type Parsed,
} from "@/lib/validation";

function readProjectFields(form: FormData): Parsed<ProjectFields> {
  const name = field(form, "name");
  if (!name) return { ok: false, error: "Project name is required." };
  const status = field(form, "status");
  if (!isOneOf(PROJECT_STATUSES, status)) return { ok: false, error: "Choose a valid status." };
  const dueDate = readDate(form, "dueDate");
  if (!dueDate.ok) return dueDate;
  return {
    ok: true,
    value: { name, description: optionalField(form, "description"), status, dueDate: dueDate.value },
  };
}

export async function createProjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireStaff();
  const clientId = parseId(field(formData, "clientId"));
  if (!clientId) return { error: "Choose a client." };
  const parsed = readProjectFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  const id = createProject(user.workspaceId, clientId, parsed.value);
  if (id === null) return { error: "Client not found." };
  redirect(`/projects/${id}`);
}

export async function updateProjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireStaff();
  const id = parseId(field(formData, "id"));
  if (!id) return { error: "Project not found." };
  const parsed = readProjectFields(formData);
  if (!parsed.ok) return { error: parsed.error };
  if (!updateProject(user.workspaceId, id, parsed.value)) return { error: "Project not found." };
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  return null;
}

export async function createTaskAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireStaff();
  const projectId = parseId(field(formData, "projectId"));
  if (!projectId) return { error: "Project not found." };
  const title = field(formData, "title");
  if (!title) return { error: "Task title is required." };
  const assignee = field(formData, "assigneeId");
  const assigneeId = assignee ? parseId(assignee) : null;
  if (assignee && assigneeId === null) return { error: "Choose a valid assignee." };
  const dueDate = readDate(formData, "dueDate");
  if (!dueDate.ok) return { error: dueDate.error };
  const id = createTask(user.workspaceId, projectId, { title, assigneeId, dueDate: dueDate.value });
  if (id === null) return { error: "Project or assignee not found." };
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  return null;
}

export async function setTaskStatusAction(formData: FormData): Promise<void> {
  const user = await requireStaff();
  const taskId = parseId(field(formData, "taskId"));
  const projectId = parseId(field(formData, "projectId"));
  const status = field(formData, "status");
  if (!taskId || !projectId || !isOneOf(TASK_STATUSES, status)) return;
  setTaskStatus(user.workspaceId, taskId, status);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
}
