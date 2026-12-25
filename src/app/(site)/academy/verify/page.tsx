import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { ACADEMY } from "@/lib/academy/core";
import { CERT_CODE, normaliseCode } from "@/lib/academy/codes";
import { rateLimit } from "@/lib/security";
import { AcademyNav } from "@/components/academy/AcademyNav";

export const metadata = pageMetadata({ title: `Verify a certificate | ${ACADEMY}`, description: `Check that a certificate from ${ACADEMY} is genuine and still valid.`, path: "/academy/verify" });

export default async function Verify({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const raw = String((await searchParams).code ?? "").slice(0, 40);
  let error = "";
  if (raw) {
    const code = normaliseCode(raw);
    if (!(await rateLimit("academy-verify-cert", 30, 600))) error = "Too many checks from this connection. Wait 10 minutes.";
    else if (!CERT_CODE.test(code)) error = "That does not look like a certificate number. It has the form TVGH-XXXX-XXXX-XXXX.";
    else if (await db.certificate.findUnique({ where: { code }, select: { id: true } })) redirect(`/academy/certificates/${code}`);
    else error = "No certificate has that number. Check it and try again.";
  }
  return (
    <>
      <AcademyNav current="verify" />
      <div className="shell max-w-2xl py-14">
        <h1 className="text-4xl">Verify a certificate</h1>
        <p className="mt-4 text-lg text-muted">Enter the certificate number to see whether it is genuine and still valid. You can also scan the QR code on the certificate.</p>
        <form method="get" className="mt-8 grid gap-4">
          {error && <p role="alert" className="border-2 border-danger p-3 font-semibold text-danger">{error}</p>}
          <div className="field"><label htmlFor="v-code">Certificate number</label><input id="v-code" name="code" defaultValue={raw} className="input font-mono" autoComplete="off" aria-invalid={error ? true : undefined} /></div>
          <div><button className="btn btn-primary" type="submit">Check</button></div>
        </form>
      </div>
    </>
  );
}
