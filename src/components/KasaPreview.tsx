/**
 * Illustration of Kasa Screen Reader's speech history, built from commands documented
 * in the Kasa user guide. It is a picture of the product, not a live screen.
 */
const LINES: { key: string; speech: string }[] = [
  { key: "Ctrl+Alt+K", speech: "Kasa started. Kasa key is CapsLock or Insert." },
  { key: "H", speech: "Heading level 2, Project requests" },
  { key: "Kasa+O", speech: "Reading text on screen with OCR…" },
  { key: "WhatsApp", speech: "New message from Ama: Meeting moved to 3pm." },
  { key: "“Hey Kasa”", speech: "Opening Music." },
  { key: "Kasa+U", speech: "Update ready. Settings will be kept." },
];

export function KasaPreview() {
  return (
    <figure className="m-0">
      <div className="border border-[#26314a] bg-[#0d1526] font-mono text-sm shadow-2xl" aria-hidden="true">
        <div className="flex items-center justify-between border-b border-[#26314a] px-4 py-2.5 text-[#a7afc2]">
          <span>Kasa · Speech history</span>
          <span className="flex gap-1.5"><i className="h-2 w-2 rounded-full bg-[#46d6ee]" /><i className="h-2 w-2 rounded-full bg-[#26314a]" /><i className="h-2 w-2 rounded-full bg-[#26314a]" /></span>
        </div>
        <ol className="divide-y divide-[#1b2540]">
          {LINES.map((l, i) => (
            <li key={i} className="grid grid-cols-[7.5rem_1fr] gap-3 px-4 py-3">
              <span className="text-[#7a95ff]">{l.key}</span>
              <span className={i === LINES.length - 1 ? "text-[#46d6ee]" : "text-[#eef0f5]"}>{l.speech}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="mt-3 text-sm text-[#a7afc2]">
        Illustration of Kasa's speech history, using keys from the Kasa user guide. Messages shown are examples.
      </figcaption>
    </figure>
  );
}
