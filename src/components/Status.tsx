import type { ProjectStatus } from "@prisma/client";
import { statusLabel } from "@/lib/content";

export function StatusTag({ status }: { status: ProjectStatus }) {
  const cls = status === "LIVE" || status === "COMPLETED" ? "tag-live" : status === "BETA" || status === "IN_DEVELOPMENT" ? "tag-dev" : "";
  return <span className={`tag tag-dot ${cls}`}><span className="sr-only">Status: </span>{statusLabel[status]}</span>;
}

export function StateTag({ label, tone }: { label: string; tone: "live" | "dev" | "neutral" }) {
  return <span className={`tag tag-dot ${tone === "live" ? "tag-live" : tone === "dev" ? "tag-dev" : ""}`}>{label}</span>;
}
