import type { ReactNode } from 'react';

/** Orange-to-amber progress ring (Stitch). progress 0..1. `id` keeps the gradient unique when two rings exist. */
export function Ring({ progress, size, stroke = 20, id, track = 'var(--surface)', children }:
  { progress: number; size: number; stroke?: number; id: string; track?: string; children?: ReactNode }) {
  const r = 100 - stroke / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#FF6A00" /><stop offset="100%" stopColor="#FFB547" /></linearGradient>
        </defs>
        <circle cx="100" cy="100" r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx="100" cy="100" r={r} stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" fill="none"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform="rotate(-90 100 100)" />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}
