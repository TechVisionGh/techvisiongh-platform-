/** Runs once when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { writeCronHeaderFile } = await import("./lib/paylock/cron");
      await writeCronHeaderFile();
    } catch {
      /* never stop the site from starting */
    }
  }
}
