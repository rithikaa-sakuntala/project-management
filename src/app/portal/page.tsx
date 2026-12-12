import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { getClient } from "@/lib/clients";
import { PROJECT_STATUS_LABELS, TASK_STATUS_LABELS } from "@/lib/labels";
import { listProjects } from "@/lib/projects";
import { listTasks } from "@/lib/tasks";
import { logoutAction } from "../login/actions";

export default async function PortalPage() {
  const user = await requireClient();
  const client = getClient(user.workspaceId, user.clientId);
  const projects = listProjects(user.workspaceId, user.clientId);
  const tasksByProject = new Map(projects.map((project) => [project.id, listTasks(user.workspaceId, project.id)]));

  return (
    <>
      <header className="topbar">
        <span className="brand">{client?.name ?? "Client portal"}</span>
        <div className="userbox">
          <span>{user.name}</span>
          <Link href="/account">Account</Link>
          <form action={logoutAction}>
            <button type="submit" className="link-button">
              Log out
            </button>
          </form>
        </div>
      </header>
      <div className="container">
        <h1>Your projects</h1>
        {projects.length === 0 ? (
          <p className="muted">No projects yet.</p>
        ) : (
          projects.map((project) => (
            <section key={project.id} className="card">
              <h2>{project.name}</h2>
              <p className="muted">
                {PROJECT_STATUS_LABELS[project.status]}
                {project.dueDate ? ` · due ${project.dueDate}` : ""} · {project.doneCount} of {project.taskCount} tasks
                done
              </p>
              {project.description && <p>{project.description}</p>}
              <ul>
                {(tasksByProject.get(project.id) ?? []).map((task) => (
                  <li key={task.id}>
                    {task.title} <span className="muted">({TASK_STATUS_LABELS[task.status]})</span>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
