import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { requireStaff } from "@/lib/auth";
import { getClient } from "@/lib/clients";
import { CLIENT_STATUS_LABELS, PROJECT_STATUS_LABELS } from "@/lib/labels";
import { listProjects } from "@/lib/projects";
import { getPortalUser } from "@/lib/users";
import { CLIENT_STATUSES, parseId } from "@/lib/validation";
import { createPortalLoginAction, updateClientAction } from "../actions";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const clientId = parseId((await params).id);
  const client = clientId ? getClient(user.workspaceId, clientId) : null;
  if (!client || clientId === null) notFound();

  const projects = listProjects(user.workspaceId, client.id);
  const portalUser = getPortalUser(user.workspaceId, client.id);

  return (
    <>
      <div className="page-head">
        <h1>{client.name}</h1>
        <Link className="button secondary" href={`/projects/new?clientId=${client.id}`}>
          New project
        </Link>
      </div>

      <section className="card narrow">
        <h2>Details</h2>
        <ActionForm action={updateClientAction} submitLabel="Save client">
          <input type="hidden" name="id" value={client.id} />
          <label>
            Name
            <input name="name" defaultValue={client.name} required maxLength={120} />
          </label>
          <label>
            Company
            <input name="company" defaultValue={client.company ?? ""} maxLength={120} />
          </label>
          <label>
            Email
            <input name="email" type="email" defaultValue={client.email ?? ""} maxLength={200} />
          </label>
          <label>
            Phone
            <input name="phone" type="tel" defaultValue={client.phone ?? ""} maxLength={40} />
          </label>
          <label>
            Notes
            <textarea name="notes" rows={4} defaultValue={client.notes ?? ""} maxLength={2000} />
          </label>
          <label>
            Status
            <select name="status" defaultValue={client.status}>
              {CLIENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {CLIENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
        </ActionForm>
      </section>

      <section className="card narrow">
        <h2>Client portal login</h2>
        {portalUser ? (
          <p>
            {portalUser.name} can sign in with {portalUser.phone} to see this client&apos;s projects.
          </p>
        ) : (
          <>
            <p className="muted">
              Create a login so this client can see its projects. They sign in with the mobile number and a code.
            </p>
            <ActionForm action={createPortalLoginAction} submitLabel="Create portal login">
              <input type="hidden" name="clientId" value={client.id} />
              <label>
                Contact name
                <input name="name" required maxLength={120} />
              </label>
              <label>
                Mobile number
                <input name="phone" type="tel" placeholder="+14155550100" required />
              </label>
              <label>
                Password (optional)
                <input name="password" type="password" autoComplete="new-password" />
              </label>
            </ActionForm>
          </>
        )}
      </section>

      <section>
        <h2>Projects</h2>
        {projects.length === 0 ? (
          <p className="muted">No projects for this client yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Status</th>
                <th>Progress</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id}>
                  <td>
                    <Link href={`/projects/${project.id}`}>{project.name}</Link>
                  </td>
                  <td>{PROJECT_STATUS_LABELS[project.status]}</td>
                  <td>
                    {project.doneCount} of {project.taskCount} tasks done
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
