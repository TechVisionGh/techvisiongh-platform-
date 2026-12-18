import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { openTicket } from "../../../actions";
import { ActionForm, Input, TextArea } from "@/components/admin/ui";

export const metadata = { title: "New support request" };

export default async function NewTicket({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const s = await requireClient();
  const { project = "" } = await searchParams;
  const projects = await db.enquiry.findMany({ where: { clientUserId: s.userId }, select: { reference: true, projectType: true } });
  return (
    <div className="max-w-2xl">
      <p><Link href="/portal" className="underline">My projects</Link></p>
      <h1 className="mt-2 text-3xl">New support or maintenance request</h1>
      <div className="mt-6">
        <ActionForm action={openTicket} submit="Send request" labels={{ subject: "Title", body: "Details" }}>
          <fieldset className="grid gap-2">
            <legend className="font-semibold">Type of request</legend>
            <label className="flex items-center gap-3"><input type="radio" name="kind" value="support" defaultChecked className="h-5 w-5" /> Something is not working (support)</label>
            <label className="flex items-center gap-3"><input type="radio" name="kind" value="maintenance" className="h-5 w-5" /> A change or update (maintenance)</label>
          </fieldset>
          {projects.length > 0 && (
            <div className="field">
              <label htmlFor="f-enquiryRef">Project</label>
              <select id="f-enquiryRef" name="enquiryRef" defaultValue={project} className="input">
                <option value="">Not about a specific project</option>
                {projects.map((p) => <option key={p.reference} value={p.reference}>{p.projectType} ({p.reference})</option>)}
              </select>
            </div>
          )}
          <Input f={{ name: "subject", label: "Short title", required: true }} />
          <TextArea f={{ name: "body", label: "What happened, or what do you need?", hint: "Include steps to reproduce a problem if you can." }} rows={7} />
        </ActionForm>
      </div>
    </div>
  );
}
