/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { loadStoredKeys } = await import("./lib/stored-keys");
      await loadStoredKeys();
    } catch {
      /* the database may not be reachable yet; keys load again when saved */
    }
    try {
      const { writeCronHeaderFile } = await import("./lib/paylock/cron");
      await writeCronHeaderFile();
    } catch {
      /* never stop the site from starting */
    }
    try {
      const { readFile } = await import("node:fs/promises");
      const buildId = (await readFile(`${process.cwd()}/.next/BUILD_ID`, "utf8")).trim();
      const { announceDeploy } = await import("./lib/indexnow");
      announceDeploy(buildId);
    } catch {
      /* no build id in development; nothing to announce */
    }
  }
}
