import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { requireStaff } from "@/lib/auth";
import { listClients } from "@/lib/clients";
import { parseId, PROJECT_STATUSES } from "@/lib/validation";
import { PROJECT_STATUS_LABELS } from "@/lib/labels";
import { createProjectAction } from "../actions";

type SearchParams = Promise<{ clientId?: string }>;

export default async function NewProjectPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireStaff();
  const preselected = parseId((await searchParams).clientId ?? "");
  const clients = listClients(user.workspaceId).filter((client) => client.status === "active");

  return (
    <>
      <h1>New project</h1>
      {clients.length === 0 ? (
        <p className="muted">
          Add an active client before creating a project. <Link href="/clients/new">New client</Link>
        </p>
      ) : (
        <section className="card narrow">
          <ActionForm action={createProjectAction} submitLabel="Create project">
            <label>
              Client
              <select name="clientId" defaultValue={preselected ?? ""} required>
                <option value="" disabled>
                  Choose a client
                </option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Name
              <input name="name" required maxLength={160} />
            </label>
            <label>
              Description
              <textarea name="description" rows={4} maxLength={4000} />
            </label>
            <label>
              Status
              <select name="status" defaultValue="planned">
                {PROJECT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {PROJECT_STATUS_LABELS[status]}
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
      )}
    </>
  );
}
