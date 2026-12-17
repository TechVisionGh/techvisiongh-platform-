export function SectionHead({ index, eyebrow, title, id, children }: {
  index?: string; eyebrow: string; title: string; id: string; children?: React.ReactNode;
}) {
  return (
    <div className="grid gap-6 md:grid-cols-12 md:items-end">
      <div className="md:col-span-7">
        <p className="eyebrow">{index && <span className="font-semibold text-ink">{index}</span>}{eyebrow}</p>
        <h2 id={id} className="mt-4 text-4xl md:text-5xl">{title}</h2>
      </div>
      {children && <div className="text-lg text-muted md:col-span-5">{children}</div>}
    </div>
  );
}

export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="max-w-4xl">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-5 text-5xl md:text-7xl">{title}</h1>
      {children && <div className="mt-6 max-w-2xl text-xl text-muted">{children}</div>}
    </div>
  );
}
