import type { ReactNode } from 'react';
import { getExercise } from '../exercises/library';

// Inline SVG icons (the Material Symbols web font is not allowed: offline APK + CSP). Decorative: callers always show a text label.
type Name = 'bolt' | 'check' | 'settings' | 'figure' | 'arms' | 'leg' | 'stand' | 'breath' | 'voice' | 'stop' | 'alert' | 'phone' | 'bell' | 'arrow' | 'lock' | 'send' | 'family' | 'tablet' | 'pause' | 'play';

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const HEAD = <circle cx="12" cy="5" r="2" {...STROKE} />;

const SHAPES: Record<Name, ReactNode> = {
  bolt: <path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="currentColor" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" {...STROKE} strokeWidth={3} />,
  settings: <path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6" {...STROKE} />,
  figure: <>{HEAD}<path d="M12 8v7M12 15l-3 6M12 15l3 6M7 11h10" {...STROKE} /></>,
  arms: <>{HEAD}<path d="M12 8v7M12 15l-3 6M12 15l3 6M6 3l5 5M18 3l-5 5" {...STROKE} /></>,
  leg: <>{HEAD}<path d="M11 8v6h5l2 5M11 14l-3 3" {...STROKE} /></>,
  stand: <>{HEAD}<path d="M12 8v7M12 15v6M9 11h6M9 21h6" {...STROKE} /></>,
  voice: <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" {...STROKE} />,
  stop: <><circle cx="12" cy="12" r="9" {...STROKE} /><path d="M9 9v6M15 9v6" {...STROKE} /></>,
  alert: <><path d="M12 3 2 20h20z" {...STROKE} /><path d="M12 10v4M12 17.5v.5" {...STROKE} /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" {...STROKE} />,
  bell: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" {...STROKE} />,
  arrow: <path d="M4 12h15M13 6l6 6-6 6" {...STROKE} strokeWidth={2.5} />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" {...STROKE} /><path d="M8 11V8a4 4 0 0 1 8 0v3" {...STROKE} /></>,
  send: <path d="M3 11 21 3l-6 18-3-7z M12 14l9-11" {...STROKE} />,
  family: <><circle cx="7" cy="6" r="2.5" {...STROKE} /><circle cx="17" cy="6" r="2.5" {...STROKE} /><circle cx="12" cy="13" r="1.8" {...STROKE} /><path d="M3 20v-5a4 4 0 0 1 6-3.5M21 20v-5a4 4 0 0 0-6-3.5M9.5 21v-2a2.5 2.5 0 0 1 5 0v2" {...STROKE} /></>,
  tablet: <><rect x="5" y="2" width="14" height="20" rx="2" {...STROKE} /><path d="M11 18h2" {...STROKE} /></>,
  pause: <path d="M8 5v14M16 5v14" {...STROKE} strokeWidth={3} />,
  play: <path d="M7 4l13 8-13 8z" fill="currentColor" />,
  breath: <path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7" {...STROKE} />,
};

export function Icon({ name, size = 28 }: { name: Name; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">{SHAPES[name]}</svg>;
}

/** One icon per exercise from its library data; unknown ids get the neutral figure. */
export function ExerciseIcon({ id, size = 36 }: { id: string; size?: number }) {
  const def = getExercise(id);
  let name: Name = 'figure';
  if (def) name = id === 'breathing' ? 'breath' : def.position === 'standing' ? 'stand' : def.body === 'upper' ? 'arms' : def.body === 'lower' ? 'leg' : 'figure';
  return <Icon name={name} size={size} />;
}
