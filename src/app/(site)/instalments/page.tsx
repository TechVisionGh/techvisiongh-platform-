import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata({
  title: "Instalment development plans",
  description: "Tech Vision GH instalment plans: 50% deposit, then 3 or 6 monthly payments, what each plan adds, what happens if a payment is late, and handover.",
  path: "/instalments",
});

export default function Page() {
  return <LegalPage k="instalments" />;
}
