import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { renderMarkdown } from "@/lib/content";
import { academyUser, courseOutline, enrollmentFor, flatLessons, ACADEMY } from "@/lib/academy/core";
import { academyGateway } from "@/lib/academy/payments";
import { formatGhs } from "@/lib/academy/money";
import { MOMO_NETWORKS } from "@/lib/paylock/bridge";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ActionForm, Input } from "@/components/admin/ui";
import { AcademyNav } from "@/components/academy/AcademyNav";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/site";
import { enrolFreeAction, startPaymentAction } from "../../actions";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ aid?: string }> };

export async function generateMetadata({ params }: P) {
  const o = await courseOutline((await params).slug);
  if (!o) return {};
  return pageMetadata({ title: o.seoTitle || `${o.title} | ${ACADEMY}`, description: o.seoDescription || o.summary, path: `/academy/courses/${o.slug}` });
}

export default async function CoursePage({ params, searchParams }: P) {
  const { slug } = await params;
  const { aid } = await searchParams;
  const u = await academyUser();
  const o = await courseOutline(slug, !!u?.staff);
  if (!o) notFound();
  const full = await db.course.findUniqueOrThrow({ where: { id: o.id }, select: { description: true } });
  const enrolled = u && !u.staff ? await enrollmentFor(u.user.id, o.id) : null;
  const aidApps = u && !u.staff ? await db.aidApplication.findMany({ where: { userId: u.user.id, courseId: o.id }, orderBy: { createdAt: "desc" } }) : [];
  const approved = aidApps.find((a) => a.status === "APPROVED");
  const pending = aidApps.find((a) => a.status === "PENDING");
  const price = approved?.approvedPesewas != null && approved.approvedPesewas < o.pricePesewas ? approved.approvedPesewas : o.pricePesewas;
  const lessons = flatLessons(o);
  const minutes = lessons.reduce((n, l) => n + l.minutes, 0);
  const gateway = academyGateway();
  const previews = lessons.filter((l) => l.freePreview);
  const objectives = Array.isArray(o.objectives) ? (o.objectives as string[]) : [];
  const outcomes = Array.isArray(o.outcomes) ? (o.outcomes as string[]) : [];
  return (
    <>
      <AcademyNav current="courses" />
      <article className="shell py-14">
        <Breadcrumbs items={[{ name: "Academy", path: "/academy" }, { name: o.title, path: `/academy/courses/${o.slug}` }]} />
        {!o.published && <p className="mt-6 border-2 border-warn p-3 font-semibold text-warn">Preview: this course is not published. Only staff can see it.</p>}
        <header className="mt-10 max-w-4xl">
          <p className="eyebrow">{o.programme ? `${o.programme}${o.programmeOrder ? `, course ${o.programmeOrder}` : ""}` : o.category}</p>
          <h1 className="mt-5 text-4xl md:text-5xl">{o.title}</h1>
          <p className="mt-6 text-xl text-muted">{o.summary}</p>
          <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><dt className="text-sm text-muted">Price</dt><dd className="text-lg font-semibold">{formatGhs(o.pricePesewas)}</dd></div>
            <div><dt className="text-sm text-muted">Level</dt><dd className="text-lg">{o.level}</dd></div>
            <div><dt className="text-sm text-muted">Content</dt><dd className="text-lg">{o.modules.length} modules, {lessons.length} lessons</dd></div>
            <div><dt className="text-sm text-muted">Study time</dt><dd className="text-lg">{o.durationLabel || (minutes ? `About ${Math.max(1, Math.round(minutes / 60))} hours` : "Self-paced")}</dd></div>
          </dl>
        </header>

        <section aria-labelledby="join" className="card mt-10 max-w-3xl p-6">
          <h2 id="join" className="text-2xl">{enrolled ? "You are enrolled" : "Join this course"}</h2>
          {aid === "sent" && <p role="status" className="mt-3 border-2 border-ok p-3 font-semibold">Your financial aid application was sent. We will email you when it has been reviewed.</p>}
          {enrolled ? (
            <p className="mt-4"><Link href={`/academy/learn/${o.slug}`} className="btn btn-primary">{enrolled.lastLessonId ? "Continue learning" : "Start learning"}</Link></p>
          ) : u?.staff ? (
            <p className="mt-4">Staff can open every lesson without enrolling. <Link href={`/academy/learn/${o.slug}`} className="underline">Open the course</Link></p>
          ) : !u ? (
            <>
              <p className="mt-3">{o.pricePesewas > 0 ? `The course costs ${formatGhs(o.pricePesewas)}, paid once, with access that does not expire.` : "This course is free."} Create an account or sign in to join.</p>
              <p className="mt-4 flex flex-wrap gap-3">
                <Link href={`/academy/join?next=${encodeURIComponent(`/academy/courses/${o.slug}`)}`} className="btn btn-primary">Create an account</Link>
                <Link href={`/academy/sign-in?next=${encodeURIComponent(`/academy/courses/${o.slug}`)}`} className="btn btn-ghost">Sign in</Link>
              </p>
            </>
          ) : price <= 0 ? (
            <form action={enrolFreeAction} className="mt-4">
              <input type="hidden" name="course" value={o.slug} />
              <p className="mb-4">{approved ? "Your financial aid covers the full price." : "This course is free."}</p>
              <button className="btn btn-primary" type="submit">Enrol now</button>
            </form>
          ) : !u.user.emailVerifiedAt ? (
            <p className="mt-4">Confirm your email address first. <Link href={`/academy/verify-email?next=${encodeURIComponent(`/academy/courses/${o.slug}`)}`} className="underline">Confirm my email</Link></p>
          ) : gateway ? (
            <div className="mt-4">
              <p>{approved ? `Your financial aid lowers the price to ${formatGhs(price)}.` : `The course costs ${formatGhs(price)}, paid once.`} You get access as soon as the payment is confirmed.</p>
              <div className="mt-4">
                <ActionForm action={startPaymentAction} submit={`Pay ${formatGhs(price)}`} idPrefix="pay-" labels={{ method: "Payment method", momoNumber: "Mobile money number", network: "Network" }}>
                  <input type="hidden" name="course" value={o.slug} />
                  <fieldset className="field">
                    <legend className="font-semibold">Payment method</legend>
                    <label className="mt-2 flex items-center gap-3"><input type="radio" name="method" value="momo" defaultChecked className="h-5 w-5" /> Mobile money</label>
                    <label className="mt-2 flex items-center gap-3"><input type="radio" name="method" value="card" className="h-5 w-5" /> Bank card</label>
                  </fieldset>
                  {gateway === "bridge" && (
                    <>
                      <Input f={{ name: "momoNumber", label: "Mobile money number (for mobile money only)", type: "tel", autoComplete: "tel", hint: "For example 0241234567. You will get a prompt on your phone to approve." }} />
                      <div className="field">
                        <label htmlFor="pay-f-network">Network (for mobile money only)</label>
                        <select id="pay-f-network" name="network" className="input" defaultValue="">
                          <option value="">Choose a network</option>
                          {Object.keys(MOMO_NETWORKS).map((n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                      </div>
                    </>
                  )}
                </ActionForm>
              </div>
            </div>
          ) : (
            <p className="mt-4">Online payment is not switched on yet. You can apply for financial aid below, or <Link href="/contact" className="underline">contact us</Link> to pay another way.</p>
          )}
          {!enrolled && !u?.staff && o.pricePesewas > 0 && o.aidAvailable && (
            <div className="mt-6 border-t border-line pt-4">
              <h3 className="text-lg font-semibold">Financial aid</h3>
              {pending ? <p className="mt-2">Your application is waiting for a decision. We will email you.</p>
                : approved ? <p className="mt-2">Your aid application was approved.</p>
                : <p className="mt-2">If the price is a barrier, tell us about your situation and we may lower it or waive it. <Link href={`/academy/courses/${o.slug}/financial-aid`} className="underline">Apply for financial aid<span className="sr-only"> for {o.title}</span></Link></p>}
              {aidApps[0]?.status === "DECLINED" && <p className="mt-2 text-muted">Your last application was not approved{aidApps[0].staffNote ? `: ${aidApps[0].staffNote}` : "."}</p>}
            </div>
          )}
          {!enrolled && previews.length > 0 && (
            <div className="mt-6 border-t border-line pt-4">
              <h3 className="text-lg font-semibold">Try before you pay</h3>
              <p className="mt-1">The first {previews.length === 1 ? "lesson is" : `${previews.length} lessons are`} free for everyone, with no account needed:</p>
              <ul className="mt-2 list-disc pl-6">{previews.map((l) => <li key={l.id}><Link href={`/academy/learn/${o.slug}/${l.id}`} className="underline">{l.title}</Link></li>)}</ul>
            </div>
          )}
        </section>

        <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_22rem]">
          <div>
            {full.description && (<section aria-labelledby="about"><h2 id="about" className="text-3xl">About this course</h2><div className="prose-tv mt-4" dangerouslySetInnerHTML={{ __html: renderMarkdown(full.description) }} /></section>)}
            {objectives.length > 0 && (<section aria-labelledby="obj" className="mt-10"><h2 id="obj" className="text-2xl">What you will learn</h2><ul className="mt-3 list-disc pl-6">{objectives.map((x) => <li key={x}>{x}</li>)}</ul></section>)}
            {outcomes.length > 0 && (<section aria-labelledby="out" className="mt-10"><h2 id="out" className="text-2xl">By the end you will be able to</h2><ul className="mt-3 list-disc pl-6">{outcomes.map((x) => <li key={x}>{x}</li>)}</ul></section>)}
            <section aria-labelledby="outline" className="mt-10">
              <h2 id="outline" className="text-3xl">Course outline</h2>
              <ol className="mt-4 grid gap-3">
                {o.modules.map((m, i) => (
                  <li key={m.id} className="card p-0">
                    <details>
                      <summary className="cursor-pointer p-4 text-lg font-semibold">Module {i + 1}: {m.title} <span className="font-normal text-muted">({m.lessons.length} {m.lessons.length === 1 ? "lesson" : "lessons"}{m._count.questions ? ", quiz" : ""})</span></summary>
                      <ol className="list-decimal border-t border-line px-10 py-3">
                        {m.lessons.map((l) => <li key={l.id} className="py-1">{l.title}{l.freePreview ? " (free)" : ""}{l.audioFile ? " (audio)" : ""}</li>)}
                      </ol>
                    </details>
                  </li>
                ))}
              </ol>
            </section>
          </div>
          <aside aria-label="Course details" className="grid content-start gap-6">
            {o.audience && <div><h2 className="text-lg font-semibold">Who it is for</h2><p className="mt-1 text-muted">{o.audience}</p></div>}
            {o.prerequisites && <div><h2 className="text-lg font-semibold">Before you start</h2><p className="mt-1 whitespace-pre-line text-muted">{o.prerequisites}</p></div>}
            <div><h2 className="text-lg font-semibold">Certificate</h2><p className="mt-1 text-muted">Finish every lesson{o.modules.some((m) => m._count.questions) ? " and pass the module quizzes" : ""}{o.examEnabled && o._count.questions ? ` and the final examination (pass mark ${o.examPassMark}%)` : ""} to receive a certificate of {o.examEnabled && o._count.questions ? "achievement" : "completion"} from {ACADEMY}.</p></div>
            <div><h2 className="text-lg font-semibold">Instructor</h2><p className="mt-1 text-muted">{o.instructorName || "Tech Vision GH"}</p></div>
          </aside>
        </div>
      </article>
      <JsonLd data={[{ "@context": "https://schema.org", "@type": "Course", name: o.title, description: o.summary, url: `${SITE_URL}/academy/courses/${o.slug}`, provider: { "@type": "Organization", name: "Tech Vision GH Digital Solution", sameAs: SITE_URL }, instructor: { "@type": "Organization", name: o.instructorName || "Tech Vision GH" }, ...(o.pricePesewas > 0 ? { offers: { "@type": "Offer", price: (o.pricePesewas / 100).toFixed(2), priceCurrency: "GHS", category: "Paid" } } : {}) }]} />
    </>
  );
}
