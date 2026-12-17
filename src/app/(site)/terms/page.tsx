import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata({
  title: "Terms of service",
  description: "Terms of service for Tech Vision GH Digital Solutions.",
  path: "/terms",
});

export default function Page() {
  return <LegalPage k="terms" />;
}
