import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

function csv(rows: string[][]) {
  return rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`).join(",")).join("\r\n");
}

/** Admin-only exports: subscribers (CSV) and a full content backup (JSON). */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s || s.user.role !== "ADMIN" || !s.mfaPassed) return new Response("Not found", { status: 404 });
  const what = new URL(req.url).searchParams.get("what");
  const stamp = new Date().toISOString().slice(0, 10);

  if (what === "subscribers") {
    const rows = await db.subscriber.findMany({ orderBy: { createdAt: "asc" } });
    await audit(s.userId, "export.subscribers");
    return new Response(csv([["email", "subscribed"], ...rows.map((r) => [r.email, r.createdAt.toISOString()])]), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="subscribers-${stamp}.csv"`, "Cache-Control": "no-store" },
    });
  }

  if (what === "content") {
    const [businesses, projects, services, products, releases, articles, testimonials, redirects, settings] = await Promise.all([
      db.business.findMany(), db.project.findMany(), db.service.findMany(), db.product.findMany(), db.release.findMany(),
      db.article.findMany(), db.testimonial.findMany(), db.redirect.findMany(), db.setting.findMany(),
    ]);
    await audit(s.userId, "export.content");
    const body = JSON.stringify({ exportedAt: new Date().toISOString(), businesses, projects, services, products, releases, articles, testimonials, redirects, settings }, null, 2);
    return new Response(body, {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="techvisiongh-content-${stamp}.json"`, "Cache-Control": "no-store" },
    });
  }
  return new Response("Unknown export", { status: 400 });
}
