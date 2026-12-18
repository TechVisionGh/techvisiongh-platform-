import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { money } from "@/lib/portal";
import { signupFee } from "@/lib/paylock/signup";
import { ApplyForm } from "@/components/paylock/ApplyForm";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata({
  title: "Apply for PayLock",
  description: "Web companies can apply for PayLock: instalment plans for client websites, automatic reminders, and your own Bridge or Paystack account. Set up online in minutes.",
  path: "/paylock-apply",
});

export default async function ApplyPage() {
  const fee = await signupFee();
  return (
    <div className="shell max-w-2xl py-14">
      <Breadcrumbs items={[{ name: "Apply for PayLock", path: "/paylock-apply" }]} />
      <h1 className="mt-10 text-4xl md:text-5xl">Apply for PayLock</h1>
      <p className="mt-4 text-lg">For web companies that let clients pay for websites in instalments. Your clients pay into your own Bridge or Paystack account; PayLock sends the reminders and pauses a website when a payment is late.</p>
      <ol className="mt-6 list-decimal space-y-1 pl-6 text-lg">
        <li>Fill in this form.</li>
        <li>Confirm your email with the code we send you.</li>
        <li>Pay the first month, {money(fee, "GHS")}, by Mobile Money or card.</li>
        <li>Your account opens straight away. Create your API key and connect your payment account.</li>
      </ol>
      <p className="mt-4">Read the <Link href="/paylock-guide" className="underline">PayLock guide</Link> and the <Link href="/paylock-developers" className="underline">developer documentation</Link> first if you like. Already applied? <Link href="/portal/login" className="underline">Sign in</Link>.</p>
      <div className="mt-10"><ApplyForm /></div>
    </div>
  );
}
