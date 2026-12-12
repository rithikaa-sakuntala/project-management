import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { listClients } from "@/lib/clients";
import { CLIENT_STATUS_LABELS } from "@/lib/labels";

export default async function ClientsPage() {
  const user = await requireStaff();
  const clients = listClients(user.workspaceId);
  return (
    <>
      <div className="page-head">
        <h1>Clients</h1>
        <Link className="button" href="/clients/new">
          New client
        </Link>
      </div>
      {clients.length === 0 ? (
        <p className="muted">No clients yet. Add your first client to start a project.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Company</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client) => (
              <tr key={client.id}>
                <td>
                  <Link href={`/clients/${client.id}`}>{client.name}</Link>
                </td>
                <td>{client.company ?? "-"}</td>
                <td>{client.email ?? "-"}</td>
                <td>{client.phone ?? "-"}</td>
                <td>{CLIENT_STATUS_LABELS[client.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
