/** Prices are stored in pesewas (1 cedi = 100 pesewas) so no rounding errors creep in. */
export function formatGhs(pesewas: number) {
  if (!pesewas) return "Free";
  const cedis = pesewas / 100;
  return `GHS ${cedis.toLocaleString("en-GH", { minimumFractionDigits: cedis % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** "150", "150.50" or "GHS 150" to pesewas; null when it is not a valid amount. */
export function parseGhs(input: string): number | null {
  const t = input.replace(/ghs|gh¢|¢|,/gi, "").trim();
  if (t === "") return 0;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
