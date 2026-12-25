import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { publicCourseWhere, requireStudent } from "@/lib/academy/core";
import { formatGhs } from "@/lib/academy/money";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ActionForm, Input, TextArea } from "@/components/admin/ui";
import { AcademyNav } from "@/components/academy/AcademyNav";
import { applyAidAction } from "../../../actions";

export const metadata = pageMetadata({ title: "Apply for financial aid", description: "Apply for help with the price of an Academy course.", path: "/academy", noindex: true });

export default async function AidPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireStudent(`/academy/courses/${slug}/financial-aid`);
  const c = await db.course.findFirst({ where: { slug, ...publicCourseWhere, aidAvailable: true } });
  if (!c) notFound();
  return (
    <>
      <AcademyNav />
      <div className="shell max-w-3xl py-14">
        <Breadcrumbs items={[{ name: "Academy", path: "/academy" }, { name: c.title, path: `/academy/courses/${c.slug}` }, { name: "Financial aid", path: `/academy/courses/${c.slug}/financial-aid` }]} />
        <h1 className="mt-10 text-4xl">Financial aid for {c.title}</h1>
        <p className="mt-4 text-lg text-muted">The course costs {formatGhs(c.pricePesewas)}. A member of our team reads every application and replies by email, usually within a week. What you write is kept private and used only to decide your application.</p>
        <div className="mt-8">
          <ActionForm action={applyAidAction} submit="Send my application" labels={{ reason: "Your situation", canPay: "Amount you can pay" }}>
            <input type="hidden" name="course" value={c.slug} />
            <TextArea f={{ name: "reason", label: "Your situation", hint: "Why the price is a barrier and how the course will help you. A few sentences are enough.", required: true }} rows={7} />
            <Input f={{ name: "canPay", label: "Amount you can pay, in cedis", hint: `Enter 0 if you cannot pay anything. The most is ${(c.pricePesewas / 100).toFixed(0)}.`, inputMode: "numeric", defaultValue: "0" }} />
          </ActionForm>
        </div>
        <p className="mt-6"><Link href={`/academy/courses/${c.slug}`} className="underline">Back to the course</Link></p>
      </div>
    </>
  );
}
