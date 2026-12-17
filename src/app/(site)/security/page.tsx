import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata({
  title: "Responsible vulnerability disclosure",
  description: "Responsible vulnerability disclosure for Tech Vision GH Digital Solutions.",
  path: "/security",
});

export default function Page() {
  return <LegalPage k="security" />;
}
