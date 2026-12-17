import { notFound, permanentRedirect, redirect } from "next/navigation";
import { db } from "@/lib/db";

// Any path not handled elsewhere: follow a stored redirect from the old website, otherwise 404.
export default async function LegacyPath({ params }: { params: Promise<{ legacy: string[] }> }) {
  const parts = (await params).legacy.map((p) => decodeURIComponent(p));
  const path = `/${parts.join("/")}`.replace(/\/+$/, "");
  const r = await db.redirect.findFirst({ where: { OR: [{ fromPath: path }, { fromPath: `${path}/` }] } }).catch(() => null);
  if (!r) notFound();
  await db.redirect.update({ where: { id: r.id }, data: { hits: { increment: 1 } } }).catch(() => {});
  const to = r.toPath.startsWith("/") && !r.toPath.startsWith("//") ? r.toPath : "/";
  if (r.permanent) permanentRedirect(to);
  redirect(to);
}
