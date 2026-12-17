import { SITE_URL } from "@/lib/site";

export function GET() {
  const expires = new Date(Date.now() + 365 * 86400000).toISOString();
  const body = `Contact: ${SITE_URL}/contact\nPolicy: ${SITE_URL}/security\nPreferred-Languages: en\nExpires: ${expires}\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
