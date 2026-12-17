import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata({
  title: "Accessibility statement",
  description: "Accessibility statement for Tech Vision GH Digital Solutions.",
  path: "/accessibility-statement",
});

export default function Page() {
  return <LegalPage k="accessibility-statement" />;
}
