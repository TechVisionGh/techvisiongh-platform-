import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ACADEMY_DIR } from "./audio";
import type { ImportPackage } from "./importer";

/** Parsed packages waiting for review are kept on the server, outside the public folders, until saved. */
const IMPORT_DIR = path.join(ACADEMY_DIR, "imports");
const importFile = (id: string) => (/^[a-z0-9]+$/.test(id) ? path.join(IMPORT_DIR, `${id}.json`) : null);

export async function saveImport(id: string, pkg: ImportPackage) {
  await mkdir(IMPORT_DIR, { recursive: true });
  await writeFile(importFile(id)!, JSON.stringify(pkg), { mode: 0o600 });
}

export async function loadImport(id: string): Promise<ImportPackage | null> {
  const f = importFile(id);
  if (!f) return null;
  try { return JSON.parse(await readFile(f, "utf8")) as ImportPackage; } catch { return null; }
}

export async function dropImport(id: string) {
  const f = importFile(id);
  if (f) await unlink(f).catch(() => undefined);
}
