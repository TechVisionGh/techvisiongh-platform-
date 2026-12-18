import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata({
  title: "Instalment development plans",
  description: "How Tech Vision GH instalment plans work: written quotations, milestones, agreed payment schedules, delivery and maintenance.",
  path: "/instalments",
});

export default function Page() {
  return <LegalPage k="instalments" />;
}
