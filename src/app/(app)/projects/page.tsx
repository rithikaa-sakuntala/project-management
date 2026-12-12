import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { listProjects } from "@/lib/projects";
import { PROJECT_STATUS_LABELS } from "@/lib/labels";

export default async function ProjectsPage() {
  const user = await requireStaff();
  const projects = listProjects(user.workspaceId);
  return (
    <>
      <div className="page-head">
        <h1>Projects</h1>
        <Link className="button" href="/projects/new">
          New project
        </Link>
      </div>
      {projects.length === 0 ? (
        <p className="muted">No projects yet. Add a client first, then a project for them.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Project</th>
              <th>Client</th>
              <th>Status</th>
              <th>Due</th>
              <th>Progress</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id}>
                <td>
                  <Link href={`/projects/${project.id}`}>{project.name}</Link>
                </td>
                <td>{project.clientName}</td>
                <td>{PROJECT_STATUS_LABELS[project.status]}</td>
                <td>{project.dueDate ?? "-"}</td>
                <td>
                  {project.doneCount} of {project.taskCount} done
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
