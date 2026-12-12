import { describe, expect, it } from "vitest";
import { createClient, getClient, listClients } from "@/lib/clients";
import { createProject, getProject, listProjects } from "@/lib/projects";
import { createTask, listTasks, setTaskStatus } from "@/lib/tasks";
import { createUser, getPortalUser, registerOwner } from "@/lib/users";

function uniquePhone(): string {
  return `+4479${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
}

const clientFields = (name: string) => ({ name, company: null, email: null, phone: null, notes: null });
const projectFields = (name: string) => ({ name, description: null, status: "active" as const, dueDate: null });

function setupWorkspace(name: string) {
  const owner = registerOwner(name, { name: `${name} owner`, phone: uniquePhone(), passwordHash: null });
  return { workspaceId: owner.workspaceId, ownerId: owner.userId, ownerName: `${name} owner` };
}

describe("tenant isolation", () => {
  it("does not show or accept another workspace's client", () => {
    const a = setupWorkspace("Alpha");
    const b = setupWorkspace("Beta");
    const clientId = createClient(a.workspaceId, clientFields("Acme Ltd"));

    expect(listClients(b.workspaceId)).toEqual([]);
    expect(getClient(b.workspaceId, clientId)).toBeNull();
    expect(createProject(b.workspaceId, clientId, projectFields("Sneaky"))).toBeNull();
  });

  it("keeps a task's project and assignee inside the workspace", () => {
    const a = setupWorkspace("Gamma");
    const b = setupWorkspace("Delta");
    const clientId = createClient(a.workspaceId, clientFields("Client G"));
    const projectId = createProject(a.workspaceId, clientId, projectFields("Site"));
    if (projectId === null) throw new Error("expected a project");
    const taskId = createTask(a.workspaceId, projectId, { title: "Own", assigneeId: null, dueDate: null });
    if (taskId === null) throw new Error("expected a task");

    expect(createTask(b.workspaceId, projectId, { title: "x", assigneeId: null, dueDate: null })).toBeNull();
    expect(createTask(a.workspaceId, projectId, { title: "x", assigneeId: b.ownerId, dueDate: null })).toBeNull();
    expect(setTaskStatus(b.workspaceId, taskId, "done")).toBe(false);
  });
});

describe("client portal scope", () => {
  it("shows a portal user only their client's projects", () => {
    const ws = setupWorkspace("Portal Co");
    const clientOne = createClient(ws.workspaceId, clientFields("One"));
    const clientTwo = createClient(ws.workspaceId, clientFields("Two"));
    const projectOne = createProject(ws.workspaceId, clientOne, projectFields("P1"));
    createProject(ws.workspaceId, clientTwo, projectFields("P2"));

    const portalId = createUser(ws.workspaceId, {
      name: "Contact One",
      phone: uniquePhone(),
      passwordHash: null,
      role: "client",
      clientId: clientOne,
    });
    expect(getPortalUser(ws.workspaceId, clientOne)?.id).toBe(portalId);

    const visible = listProjects(ws.workspaceId, clientOne);
    expect(visible.map((p) => p.name)).toEqual(["P1"]);
    expect(visible[0].id).toBe(projectOne);
  });

  it("does not let a portal user be assigned tasks", () => {
    const ws = setupWorkspace("Assign Co");
    const clientId = createClient(ws.workspaceId, clientFields("Assign client"));
    const projectId = createProject(ws.workspaceId, clientId, projectFields("T"));
    if (projectId === null) throw new Error("expected a project");
    const portalId = createUser(ws.workspaceId, {
      name: "Portal",
      phone: uniquePhone(),
      passwordHash: null,
      role: "client",
      clientId,
    });
    expect(createTask(ws.workspaceId, projectId, { title: "x", assigneeId: portalId, dueDate: null })).toBeNull();
  });
});

describe("projects and tasks", () => {
  it("counts finished tasks for progress and shows assignees", () => {
    const ws = setupWorkspace("Progress Co");
    const clientId = createClient(ws.workspaceId, clientFields("Progress client"));
    const projectId = createProject(ws.workspaceId, clientId, { ...projectFields("Build"), dueDate: "2030-01-31" });
    if (projectId === null) throw new Error("expected a project");
    const taskA = createTask(ws.workspaceId, projectId, { title: "A", assigneeId: ws.ownerId, dueDate: null });
    createTask(ws.workspaceId, projectId, { title: "B", assigneeId: null, dueDate: null });
    if (taskA === null) throw new Error("expected a task");

    expect(setTaskStatus(ws.workspaceId, taskA, "done")).toBe(true);
    const project = getProject(ws.workspaceId, projectId);
    expect(project?.taskCount).toBe(2);
    expect(project?.doneCount).toBe(1);
    expect(listTasks(ws.workspaceId, projectId).map((t) => t.assigneeName)).toEqual([ws.ownerName, null]);
  });
});
