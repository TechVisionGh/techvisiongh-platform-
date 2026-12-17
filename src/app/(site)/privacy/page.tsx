import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata({
  title: "Privacy policy",
  description: "Privacy policy for Tech Vision GH Digital Solutions.",
  path: "/privacy",
});

export default function Page() {
  return <LegalPage k="privacy" />;
}
