import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Keys an administrator pastes in the dashboard (Settings, Keys and connections).
 * They are stored encrypted (AES-256-GCM, key derived from AUTH_SECRET) and loaded into the server's
 * environment when it starts and whenever one is saved. A key set in the hosting environment always wins.
 * Values are never sent to the browser; the dashboard shows only whether a key is set and its last 4 characters.
 */
export const KEY_GROUPS = [
  { id: "bridge", title: "TheBridge payments", keys: [
    { name: "BRIDGE_SERVICE_ID", label: "Service ID", secret: false },
    { name: "BRIDGE_CLIENT_KEY", label: "Client key", secret: true },
    { name: "BRIDGE_SECRET_KEY", label: "Secret key", secret: true },
  ] },
  { id: "google", title: "Google sign-in", keys: [
    { name: "GOOGLE_CLIENT_ID", label: "Client ID", secret: false },
    { name: "GOOGLE_CLIENT_SECRET", label: "Client secret", secret: true },
  ] },
  { id: "gemini", title: "Tech Vision Assistant (Gemini)", keys: [
    { name: "GEMINI_API_KEY", label: "Gemini API key", secret: true },
  ] },
] as const;
export type KeyName = (typeof KEY_GROUPS)[number]["keys"][number]["name"];
export const KEY_NAMES = KEY_GROUPS.flatMap((g) => g.keys.map((k) => k.name)) as KeyName[];

const g = globalThis as unknown as { __tvghKeys?: { fromHosting: Set<string>; fromDashboard: Set<string>; loaded: boolean } };
const state = (g.__tvghKeys ??= { fromHosting: new Set(KEY_NAMES.filter((n) => !!process.env[n])), fromDashboard: new Set(), loaded: false });

const cipherKey = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return createHash("sha256").update(`stored-key:${s}`).digest();
};
const settingKey = (n: string) => `key:${n}`;

function decrypt(v: unknown): string | null {
  const x = v as { iv?: string; tag?: string; data?: string } | null;
  if (!x?.iv || !x.tag || !x.data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", cipherKey(), Buffer.from(x.iv, "base64"));
    d.setAuthTag(Buffer.from(x.tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(x.data, "base64")), d.final()]).toString("utf8");
  } catch { return null; }
}

/** Loads saved keys into the environment. Called at startup; safe to call again. */
export async function loadStoredKeys() {
  const rows = await db.setting.findMany({ where: { key: { in: KEY_NAMES.map(settingKey) } } });
  for (const n of KEY_NAMES) {
    if (state.fromHosting.has(n)) continue;
    const row = rows.find((r) => r.key === settingKey(n));
    const v = row ? decrypt(row.value) : null;
    if (v) { process.env[n] = v; state.fromDashboard.add(n); }
    else if (state.fromDashboard.has(n)) { delete process.env[n]; state.fromDashboard.delete(n); }
  }
  state.loaded = true;
}

/** Makes sure saved keys are loaded, for code paths that run before startup finished (tests, scripts). */
export async function ensureKeysLoaded() { if (!state.loaded) await loadStoredKeys().catch(() => undefined); }

export async function saveKey(name: KeyName, plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  const value = { iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") };
  await db.setting.upsert({ where: { key: settingKey(name) }, update: { value }, create: { key: settingKey(name), value } });
  await loadStoredKeys();
}

export async function removeKey(name: KeyName) {
  await db.setting.deleteMany({ where: { key: settingKey(name) } });
  await loadStoredKeys();
}

export function keyStatus(name: KeyName): { where: "hosting" | "dashboard" | "missing"; ending: string } {
  const v = process.env[name] ?? "";
  const where = state.fromHosting.has(name) ? "hosting" : state.fromDashboard.has(name) && v ? "dashboard" : "missing";
  return { where, ending: v.length > 8 ? v.slice(-4) : "" };
}
