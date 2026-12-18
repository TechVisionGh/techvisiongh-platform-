import "server-only";
import { z } from "zod";
import { buildSchedule, parseSchedule, type DraftInstalment } from "./plan";
import { fieldErrors, SiteInput, type SiteInputT } from "./ops";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Reads the "add a client website" form used by both dashboards. */
export function readSiteForm(fd: FormData): { ok: true; site: SiteInputT; instalments: DraftInstalment[] } | { ok: false; errors: Record<string, string>; values: Record<string, string> } {
  const values: Record<string, string> = Object.fromEntries(["name", "domain", "clientName", "clientEmail", "clientPhone", "graceDays", "total", "depositPercent", "months", "start", "schedule", "mode"].map((k) => [k, str(fd, k)]));
  values.depositPaid = fd.get("depositPaid") === "on" ? "on" : "off";
  const parsed = SiteInput.safeParse({ ...values, domain: values.domain.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "") });
  const errors: Record<string, string> = parsed.success ? {} : fieldErrors(parsed.error);

  let instalments: DraftInstalment[] = [];
  if (str(fd, "mode") === "type") {
    const r = parseSchedule(values.schedule);
    if (r.ok) instalments = r.items;
    else errors.schedule = `Line ${r.line}: ${r.problem}`;
  } else {
    const b = z.object({
      total: z.coerce.number().positive("Enter the total price").max(10_000_000),
      depositPercent: z.coerce.number().min(0, "0 to 90").max(90, "0 to 90"),
      months: z.coerce.number().int().min(1, "1 to 36").max(36, "1 to 36"),
      start: z.iso.date("Choose the first date"),
    }).safeParse(values);
    if (b.success) instalments = buildSchedule({ ...b.data, depositPaid: fd.get("depositPaid") === "on" });
    else Object.assign(errors, fieldErrors(b.error));
  }
  if (Object.keys(errors).length || !parsed.success) return { ok: false, errors, values };
  return { ok: true, site: parsed.data, instalments };
}

export function readSettingsForm(fd: FormData) {
  return z.object({
    override: z.enum(["AUTO", "FORCE_UNLOCK", "FORCE_LOCK"]),
    graceDays: z.coerce.number().int().min(1, "1 to 60").max(60, "1 to 60"),
    warnDays: z.coerce.number().int().min(0, "0 to 30").max(30, "0 to 30"),
    clientEmail: z.union([z.literal(""), z.email("Enter a valid email address")]),
    clientPhone: z.string().trim().max(30),
  }).safeParse({ override: str(fd, "override"), graceDays: str(fd, "graceDays"), warnDays: str(fd, "warnDays"), clientEmail: str(fd, "clientEmail"), clientPhone: str(fd, "clientPhone") });
}

export function readGatewayForm(fd: FormData) {
  return str(fd, "provider") === "paystack"
    ? { provider: "paystack" as const, secretKey: str(fd, "secretKey") }
    : { provider: "bridge" as const, serviceId: str(fd, "serviceId"), clientKey: str(fd, "clientKey"), secret: str(fd, "secret") };
}
