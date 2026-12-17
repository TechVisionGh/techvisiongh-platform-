export function AuthShell({ title, children, area = "Dashboard" }: { title: string; children: React.ReactNode; area?: string }) {
  return (
    <main id="main" className="blueprint flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md border border-line bg-surface p-8 shadow-xl">
        <p className="flex items-center gap-3">
          <img src="/brand/mark.svg" alt="" width={32} height={32} />
          <span className="font-mono text-xs uppercase tracking-widest text-muted">Tech Vision GH · {area}</span>
        </p>
        <h1 className="mt-6 text-3xl">{title}</h1>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
