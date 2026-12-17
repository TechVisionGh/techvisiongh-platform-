import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { setupFirstAdmin } from "../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";

export const metadata = { title: "First-time setup" };

/** Available only while no account exists and SETUP_TOKEN is set; the link carries the token. */
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const expected = process.env.SETUP_TOKEN ?? "";
  if (expected.length < 24 || token !== expected || (await db.user.count()) > 0) notFound();
  return (
    <AuthShell title="Create the administrator account">
      <p className="mb-6">This page works once. After the account exists it disappears. Choose a password only you know.</p>
      <ActionForm action={setupFirstAdmin} submit="Create administrator" labels={{ name: "Name", email: "Email", password: "Password" }}>
        <input type="hidden" name="token" value={token} />
        <Input f={{ name: "name", label: "Your name", autoComplete: "name", required: true }} />
        <Input f={{ name: "email", label: "Email address", type: "email", autoComplete: "username", required: true }} />
        <Input f={{ name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 12 characters.", required: true }} />
      </ActionForm>
    </AuthShell>
  );
}
