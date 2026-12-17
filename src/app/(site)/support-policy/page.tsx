import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata({
  title: "Service and support policy",
  description: "Service and support policy for Tech Vision GH Digital Solutions.",
  path: "/support-policy",
});

export default function Page() {
  return <LegalPage k="support-policy" />;
}
