export const metadata = { title: { default: "Client portal", template: "%s | Tech Vision GH client portal" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function PortalRoot({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>
      {children}
    </>
  );
}
