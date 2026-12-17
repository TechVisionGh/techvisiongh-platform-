import { db } from "./db";

export async function audit(userId: string | null, action: string, entity = "", entityId = "", detail = "") {
  try {
    await db.auditLog.create({ data: { userId, action, entity, entityId, detail: detail.slice(0, 2000) } });
  } catch (err) {
    console.error("audit log failed", err);
  }
}
