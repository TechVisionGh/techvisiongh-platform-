import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { TestimonialForm } from "@/components/forms/TestimonialForm";

export const metadata = pageMetadata({
  title: "Share your experience",
  description: "Worked with Tech Vision GH or used one of our products? Tell us how it went. We confirm every testimonial with its author before publishing it.",
  path: "/share-your-experience",
});

export default async function ShareExperiencePage() {
  const [projects, products] = await Promise.all([
    db.project.findMany({ where: { published: true, confidential: false }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
    db.product.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
  ]);
  const seen = new Set<string>();
  const options = [...projects, ...products].filter((p) => (seen.has(p.slug) ? false : (seen.add(p.slug), true)));
  return (
    <div className="shell py-12">
      <Breadcrumbs items={[{ name: "Share your experience", path: "/share-your-experience" }]} />
      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <PageIntro eyebrow="Clients and users" title="Share your experience">
            Your words help other businesses decide. Tell us honestly how working with us, or using our software, went for you.
          </PageIntro>
          <div className="mt-8 space-y-4 text-lg">
            <p>We never publish a testimonial until we have confirmed it with you, and you can ask us to remove it at any time.</p>
            <p>We never edit what you say, apart from fixing spelling if you agree.</p>
          </div>
        </div>
        <div className="card p-6 md:p-8">
          <h2 className="mb-6 text-2xl">Your testimonial</h2>
          <TestimonialForm projects={options} />
        </div>
      </div>
    </div>
  );
}
