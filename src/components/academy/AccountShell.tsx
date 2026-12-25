import { AcademyNav } from "./AcademyNav";

export function AccountShell({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <AcademyNav current="account" />
      <div className="shell py-14">
        <div className="mx-auto max-w-lg border border-line bg-surface p-8">
          <h1 className="text-3xl">{title}</h1>
          {intro && <div className="mt-3 text-muted">{intro}</div>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </>
  );
}
