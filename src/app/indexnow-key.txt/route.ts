import { indexNowKey } from "@/lib/indexnow";

export const dynamic = "force-dynamic";

export function GET() {
  return new Response(indexNowKey(), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
