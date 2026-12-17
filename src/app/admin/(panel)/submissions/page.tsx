import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { markSubmission } from "../../actions";

export const metadata = { title: "Messages and reports" };

const KIND: Record<string, string> = { ACCESSIBILITY_ISSUE: "Accessibility problem", TESTER_SIGNUP: "Tester sign-up", SUPPORT: "Software support", CONTACT: "Contact message" };

export default async function SubmissionsPage() {
  const rows = await db.submission.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 300 });
  return (
    <div>
      <h1 className="text-4xl">Messages and reports</h1>
      <ul className="mt-8 border-t border-line">
        {rows.map((s) => (
          <li key={s.id} className={`border-b border-line py-5 ${s.handled ? "opacity-70" : ""}`}>
            <h2 className="font-sans text-lg font-semibold">{KIND[s.kind]} from {s.name}{s.handled && " (handled)"}</h2>
            <p className="text-sm text-muted">{formatDate(s.createdAt)} · <a href={`mailto:${s.email}`} className="underline">{s.email}</a>{s.product && ` · ${s.product}`}</p>
            <p className="mt-2 whitespace-pre-wrap">{s.message}</p>
            {!s.handled && (
              <form action={markSubmission.bind(null, s.id)} className="mt-3"><button className="btn btn-ghost min-h-10 py-1">Mark as handled</button></form>
            )}
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="mt-4">No messages.</p>}
    </div>
  );
}
