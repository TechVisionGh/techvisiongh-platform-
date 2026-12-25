import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { createUser, deleteUser, resetUserMfa } from "../../actions";
import { ActionForm, ConfirmButton, Input } from "@/components/admin/ui";

export const metadata = { title: "Users and permissions" };

export default async function UsersPage() {
  const me = await requireAdmin();
  const users = await db.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }] });
  return (
    <div>
      <h1 className="text-4xl">Users and permissions</h1>
      <dl className="mt-4 max-w-3xl space-y-1 text-muted">
        <div><dt className="inline font-semibold text-ink">Administrator:</dt> <dd className="inline">everything, including users, settings, deleting and backups.</dd></div>
        <div><dt className="inline font-semibold text-ink">Editor:</dt> <dd className="inline">content, enquiries and messages; cannot delete content or manage users.</dd></div>
        <div><dt className="inline font-semibold text-ink">Learner:</dt> <dd className="inline">Academy student; signs in at /academy only.</dd></div>
        <div><dt className="inline font-semibold text-ink">Client:</dt> <dd className="inline">client portal only, and only their own projects.</dd></div>
      </dl>
      <table className="table mt-8">
        <caption className="sr-only">Accounts</caption>
        <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Two-step sign-in</th><th scope="col">Created</th><th scope="col">Actions</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td><td>{u.email}</td><td>{u.role.toLowerCase()}</td>
              <td>{u.role === "CLIENT" || u.role === "LEARNER" ? "Email code at sign-up" : u.mfaEnabled ? "On" : "Not set up yet"}</td>
              <td>{formatDate(u.createdAt)}</td>
              <td>
                {u.id !== me.userId && (
                  <div className="flex flex-wrap gap-3">
                    {u.role !== "CLIENT" && u.role !== "LEARNER" && u.mfaEnabled && (
                      <form action={resetUserMfa.bind(null, u.id)}><ConfirmButton label="Reset two-step sign-in" className="underline" confirmText={`Reset two-step sign-in for ${u.name}? They will set it up again at next sign-in.`} /></form>
                    )}
                    <form action={deleteUser.bind(null, u.id)}><ConfirmButton label="Delete" className="text-danger underline" confirmText={`Delete the account for ${u.name}? This cannot be undone.`} /></form>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <section aria-labelledby="new-user" className="mt-14 max-w-xl">
        <h2 id="new-user" className="text-2xl">Create an account</h2>
        <div className="mt-6">
          <ActionForm action={createUser} submit="Create account" labels={{ name: "Name", email: "Email", role: "Role", password: "Password" }}>
            <Input f={{ name: "name", label: "Name", required: true }} />
            <Input f={{ name: "email", label: "Email address", type: "email", required: true }} />
            <div className="field">
              <label htmlFor="f-role">Role</label>
              <select id="f-role" name="role" className="input" defaultValue="CLIENT">
                <option value="CLIENT">Client</option><option value="EDITOR">Editor</option><option value="ADMIN">Administrator</option>
              </select>
            </div>
            <Input f={{ name: "password", label: "Temporary password", type: "password", autoComplete: "new-password", hint: "At least 12 characters. Ask them to change it after first sign-in.", required: true }} />
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
