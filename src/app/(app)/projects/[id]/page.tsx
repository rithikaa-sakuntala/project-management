import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { requireStaff } from "@/lib/auth";
import { getProject } from "@/lib/projects";
import { listStaff } from "@/lib/users";
import { listTasks } from "@/lib/tasks";
import { PROJECT_STATUS_LABELS, TASK_STATUS_LABELS } from "@/lib/labels";
import { PROJECT_STATUSES, TASK_STATUSES, parseId } from "@/lib/validation";
import { createTaskAction, setTaskStatusAction, updateProjectAction } from "../actions";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const projectId = parseId((await params).id);
  const project = projectId ? getProject(user.workspaceId, projectId) : null;
  if (!project || projectId === null) notFound();

  const tasks = listTasks(user.workspaceId, projectId);
  const staff = listStaff(user.workspaceId);

  return (
    <>
      <div className="page-head">
        <h1>{project.name}</h1>
        <Link href={`/clients/${project.clientId}`}>{project.clientName}</Link>
      </div>

      <section className="card narrow">
        <h2>Details</h2>
        <ActionForm action={updateProjectAction} submitLabel="Save project">
          <input type="hidden" name="id" value={project.id} />
          <label>
            Name
            <input name="name" defaultValue={project.name} required maxLength={160} />
          </label>
          <label>
            Description
            <textarea name="description" rows={4} defaultValue={project.description ?? ""} maxLength={4000} />
          </label>
          <label>
            Status
            <select name="status" defaultValue={project.status}>
              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PROJECT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <input name="dueDate" type="date" defaultValue={project.dueDate ?? ""} />
          </label>
        </ActionForm>
      </section>

      <section>
        <h2>Tasks</h2>
        {tasks.length === 0 ? (
          <p className="muted">No tasks yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Assignee</th>
                <th>Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id}>
                  <td>{task.title}</td>
                  <td>{task.assigneeName ?? "Unassigned"}</td>
                  <td>{task.dueDate ?? "-"}</td>
                  <td>
                    <form action={setTaskStatusAction} className="inline">
                      <input type="hidden" name="taskId" value={task.id} />
                      <input type="hidden" name="projectId" value={project.id} />
                      <select name="status" defaultValue={task.status} aria-label={`Status of ${task.title}`}>
                        {TASK_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {TASK_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="secondary">
                        Save
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card narrow">
        <h2>Add task</h2>
        <ActionForm action={createTaskAction} submitLabel="Add task">
          <input type="hidden" name="projectId" value={project.id} />
          <label>
            Title
            <input name="title" required maxLength={200} />
          </label>
          <label>
            Assignee
            <select name="assigneeId" defaultValue="">
              <option value="">Unassigned</option>
              {staff.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <input name="dueDate" type="date" />
          </label>
        </ActionForm>
      </section>
    </>
  );
}
