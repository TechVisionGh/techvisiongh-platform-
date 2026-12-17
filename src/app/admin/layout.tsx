export const metadata = { title: { default: "Dashboard", template: "%s | Tech Vision GH dashboard" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>
      {children}
    </>
  );
}
