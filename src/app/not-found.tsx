import Link from "next/link";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>
      <main id="main" className="blueprint flex min-h-screen items-center">
        <div className="shell py-16 md:py-20">
          <p className="eyebrow">Error 404</p>
          <h1 className="mt-5 text-4xl md:text-5xl">This page could not be found</h1>
          <p className="mt-6 max-w-xl text-xl text-muted">The address may be mistyped, or the page may have moved when we rebuilt this website.</p>
          <ul className="mt-10 flex flex-wrap gap-4">
            <li><Link href="/" className="btn btn-primary">Go to the home page</Link></li>
            <li><Link href="/projects" className="btn btn-ghost">Browse projects</Link></li>
            <li><Link href="/downloads" className="btn btn-ghost">Software downloads</Link></li>
            <li><Link href="/contact" className="btn btn-ghost">Contact us</Link></li>
          </ul>
        </div>
      </main>
    </>
  );
}
