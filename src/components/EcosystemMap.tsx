/**
 * Original diagram of the Tech Vision GH ecosystem: the company at the centre,
 * its businesses and products on two rings. Names come from the database.
 */
export function EcosystemMap({ nodes }: { nodes: { name: string; ring: 1 | 2 }[] }) {
  const cx = 260, cy = 260;
  const ring1 = nodes.filter((n) => n.ring === 1);
  const ring2 = nodes.filter((n) => n.ring === 2);
  const place = (list: typeof nodes, r: number, offset: number) =>
    list.map((n, i) => {
      const a = offset + (i / Math.max(list.length, 1)) * Math.PI * 2;
      return { ...n, x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    });
  const p1 = place(ring1, 128, -Math.PI / 2.6);
  const p2 = place(ring2, 212, -Math.PI / 2.6 + Math.PI / 4);
  const label = `Diagram of the Tech Vision GH ecosystem. At the centre is Tech Vision GH. Connected to it: ${nodes.map((n) => n.name).join(", ")}.`;

  return (
    <svg viewBox="-80 -10 680 540" role="img" aria-label={label} className="h-auto w-full max-w-[40rem]">
      <defs>
        <radialGradient id="core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--cyan-glow)" stopOpacity="0.45" />
          <stop offset="100%" stopColor="var(--cyan-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r="128" fill="none" stroke="var(--line)" strokeDasharray="2 6" />
      <circle cx={cx} cy={cy} r="212" fill="none" stroke="var(--line)" />
      {[...p1, ...p2].map((n) => (
        <line key={`l-${n.name}`} x1={cx} y1={cy} x2={n.x} y2={n.y} stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="1" />
      ))}
      <circle cx={cx} cy={cy} r="90" fill="url(#core)" className="pulse" />
      <rect x={cx - 54} y={cy - 54} width="108" height="108" fill="var(--ink)" />
      <text x={cx} y={cy - 6} textAnchor="middle" fill="var(--paper)" fontFamily="var(--font-display)" fontSize="19">Tech Vision</text>
      <text x={cx} y={cy + 18} textAnchor="middle" fill="var(--cyan-glow)" fontFamily="var(--font-mono)" fontSize="12" letterSpacing="3">GH</text>
      {[...p1, ...p2].map((n) => {
        const right = n.x >= cx;
        return (
          <g key={n.name}>
            <circle cx={n.x} cy={n.y} r={n.ring === 1 ? 7 : 5} fill={n.ring === 1 ? "var(--accent)" : "var(--paper)"} stroke="var(--accent)" strokeWidth="2" />
            <text
              x={n.x + (right ? 12 : -12)} y={n.y + 4} textAnchor={right ? "start" : "end"}
              fill="var(--ink)" fontFamily="var(--font-sans)" fontSize={n.ring === 1 ? 17 : 14.5} fontWeight={n.ring === 1 ? 600 : 400}
            >
              {n.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
