export function JsonLd({ data }: { data: object | object[] }) {
  // JSON-LD is data, not executable script; "<" is escaped so content cannot close the tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
