import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { academyUser, ACADEMY } from "@/lib/academy/core";
import { CERT_CODE, normaliseCode } from "@/lib/academy/codes";
import { PrintButton } from "@/components/PrintButton";
import { AcademyNav } from "@/components/academy/AcademyNav";
import { certificateNameAction } from "../../actions";

export const metadata = pageMetadata({ title: "Certificate", description: `A certificate from ${ACADEMY}.`, path: "/academy/verify", noindex: true });

const long = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function CertificatePage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ saved?: string }> }) {
  const code = normaliseCode((await params).code);
  const { saved } = await searchParams;
  if (!CERT_CODE.test(code)) notFound();
  const c = await db.certificate.findUnique({ where: { code } });
  if (!c) notFound();
  const u = await academyUser();
  const owner = u?.user.id === c.userId;
  const showName = owner || c.showName || !!u?.staff;
  const url = `${SITE_URL}/academy/certificates/${c.code}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, width: 128, errorCorrectionLevel: "M" });
  const valid = c.status === "VALID";
  return (
    <>
      <div className="print:hidden"><AcademyNav current="verify" /></div>
      <div className="shell py-10">
        {saved && <p role="status" className="mb-6 border-2 border-ok p-3 font-semibold print:hidden">Saved.</p>}
        <p className={`mb-6 border-2 p-3 text-lg font-semibold print:hidden ${valid ? "border-ok" : "border-danger"}`} role="status">
          {valid ? `This is a valid certificate issued by ${ACADEMY}.` : `This certificate was revoked${c.statusReason ? `: ${c.statusReason}` : "."} It is no longer valid.`}
        </p>
        <article aria-label="Certificate" className="mx-auto max-w-4xl border-4 border-double border-ink bg-surface p-10 text-center print:border-ink">
          <p className="flex items-center justify-center gap-3"><img src="/brand/mark.svg" alt="" width={40} height={40} /><span className="font-mono text-sm uppercase tracking-widest">Tech Vision GH Digital Solution</span></p>
          <h1 className="mt-6 text-4xl md:text-5xl">Certificate of {c.kind}</h1>
          <p className="mt-8 text-lg text-muted">This certifies that</p>
          <p className="mt-2 text-3xl font-semibold">{showName ? c.recipientName : "Name hidden by the holder"}</p>
          <p className="mt-6 text-lg text-muted">has successfully completed</p>
          <p className="mt-2 text-2xl font-semibold">{c.courseTitle}</p>
          {c.grade != null && <p className="mt-3 text-lg">Final examination score: {c.grade}%</p>}
          <p className="mt-6 text-lg">Issued on {long(c.issuedAt)} by {ACADEMY}</p>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6 text-left">
            <div>
              <p className="text-sm text-muted">Certificate number</p>
              <p className="font-mono text-xl">{c.code}</p>
              <p className="mt-2 text-sm text-muted">Check it at {SITE_URL.replace(/^https?:\/\//, "")}/academy/verify</p>
            </div>
            <div className="bg-white p-1" role="img" aria-label="QR code that opens this certificate's verification page" dangerouslySetInnerHTML={{ __html: qr }} />
          </div>
          {!valid && <p className="mt-6 text-2xl font-bold text-danger">REVOKED</p>}
        </article>
        <p className="mx-auto mt-6 max-w-4xl text-sm text-muted">This certificate records completion of a {ACADEMY} course. It is not a government, university or professional qualification.</p>
        <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center gap-4 print:hidden">
          <PrintButton />
          {owner && (
            <form action={certificateNameAction} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="code" value={c.code} />
              <label className="flex items-center gap-2"><input type="checkbox" name="showName" defaultChecked={c.showName} className="h-5 w-5" /> Show my name to people who check this certificate</label>
              <button className="btn btn-ghost" type="submit">Save</button>
            </form>
          )}
          <Link href="/academy/verify" className="underline">Check another certificate</Link>
        </div>
      </div>
    </>
  );
}
