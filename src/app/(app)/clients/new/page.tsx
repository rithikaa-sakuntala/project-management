import { ActionForm } from "@/components/ActionForm";
import { createClientAction } from "../actions";

export default function NewClientPage() {
  return (
    <>
      <h1>New client</h1>
      <section className="card narrow">
        <ActionForm action={createClientAction} submitLabel="Create client">
          <label>
            Name
            <input name="name" required maxLength={120} />
          </label>
          <label>
            Company
            <input name="company" maxLength={120} />
          </label>
          <label>
            Email
            <input name="email" type="email" maxLength={200} />
          </label>
          <label>
            Phone
            <input name="phone" type="tel" maxLength={40} />
          </label>
          <label>
            Notes
            <textarea name="notes" rows={4} maxLength={2000} />
          </label>
        </ActionForm>
      </section>
    </>
  );
}
