import { requireStaff } from "@/lib/auth";
import { changeOwnPassword } from "../../actions";
import { ActionForm, Input } from "@/components/admin/ui";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const s = await requireStaff();
  return (
    <div className="max-w-xl">
      <h1 className="text-4xl">My account</h1>
      <p className="mt-2 text-muted">{s.user.name}, {s.user.email}. Two-step sign-in is on.</p>
      <h2 className="mt-10 text-2xl">Change password</h2>
      <div className="mt-4">
        <ActionForm action={changeOwnPassword} submit="Change password" labels={{ current: "Current password", next: "New password" }}>
          <Input f={{ name: "current", label: "Current password", type: "password", autoComplete: "current-password", required: true }} />
          <Input f={{ name: "next", label: "New password", type: "password", autoComplete: "new-password", hint: "At least 12 characters. A short sentence is easy to remember.", required: true }} />
        </ActionForm>
      </div>
    </div>
  );
}
