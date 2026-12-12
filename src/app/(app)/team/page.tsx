import { ActionForm } from "@/components/ActionForm";
import { requireStaff } from "@/lib/auth";
import { listStaff } from "@/lib/users";
import { addTeamMemberAction } from "./actions";

export default async function TeamPage() {
  const user = await requireStaff();
  const members = listStaff(user.workspaceId);
  return (
    <>
      <h1>Team</h1>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Mobile number</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.id}>
              <td>{member.name}</td>
              <td>{member.phone}</td>
              <td>{member.role === "owner" ? "Admin" : "User"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {user.role === "owner" ? (
        <section className="card narrow">
          <h2>Add a user</h2>
          <p className="muted">Users can manage clients and projects. Admins can also add users. They sign in with their mobile number and a code. A password is optional.</p>
          <ActionForm action={addTeamMemberAction} submitLabel="Add user">
            <label>
              Name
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
        </section>
      ) : (
        <p className="muted">Only admins can add users.</p>
      )}
    </>
  );
}
