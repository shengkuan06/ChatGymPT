import type { ReactNode } from 'react';
import { getExercise } from '../exercises/library';

// Inline SVG icons (the Material Symbols web font is not allowed: offline APK + CSP). Decorative: callers always show a text label.
export type IconName = 'bolt' | 'dumbbell' | 'check' | 'settings' | 'figure' | 'arms' | 'leg' | 'stand' | 'breath' | 'voice' | 'stop' | 'alert' | 'phone' | 'bell' | 'arrow' | 'lock' | 'send'
  | 'gear' | 'person' | 'calendar' | 'timer' | 'contact' | 'camera' | 'translate' | 'chevron' | 'plus' | 'minus'
  | 'cane' | 'chair' | 'check_circle' | 'plus_circle' | 'bell_ring' | 'help' | 'replay' | 'open_arms' | 'home'
  | 'family' | 'tablet' | 'pause' | 'play';
type Name = IconName;

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const HEAD = <circle cx="12" cy="5" r="2" {...STROKE} />;

const SHAPES: Record<Name, ReactNode> = {
  bolt: <path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="currentColor" />,
  dumbbell: <g transform="rotate(-45 12 12)" fill="currentColor"><rect x="8" y="11.25" width="8" height="1.5" rx="0.5" /><rect x="6" y="7.5" width="2" height="9" rx="1" /><rect x="4.5" y="9" width="1.5" height="6" rx="0.75" /><rect x="16" y="7.5" width="2" height="9" rx="1" /><rect x="18" y="9" width="1.5" height="6" rx="0.75" /></g>,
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
  gear: <><circle cx="12" cy="12" r="3" {...STROKE} /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" {...STROKE} /></>,
  home: <path d="M3 11 12 4l9 7M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5" {...STROKE} />,
  person: <><circle cx="12" cy="8" r="4" {...STROKE} /><path d="M4 21a8 8 0 0 1 16 0" {...STROKE} /></>,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2" {...STROKE} /><path d="M4 10h16M8 3v4M16 3v4" {...STROKE} /></>,
  timer: <><circle cx="12" cy="14" r="7" {...STROKE} /><path d="M12 14v-4M9 3h6" {...STROKE} /></>,
  contact: <><rect x="3" y="5" width="18" height="14" rx="2" {...STROKE} /><circle cx="9" cy="11" r="2" {...STROKE} /><path d="M6 16a3 3 0 0 1 6 0M15 10h3M15 14h3" {...STROKE} /></>,
  camera: <><rect x="3" y="6" width="13" height="12" rx="2" {...STROKE} /><path d="m16 10 5-3v10l-5-3" {...STROKE} /></>,
  translate: <path d="M4 5h9M8.5 3v2M6 5c1 4 3.5 6.5 6 8M11 5c-1 4-3.5 7-6.5 9M12 21l4-10 4 10M13.5 17.5h5" {...STROKE} />,
  chevron: <path d="m9 5 7 7-7 7" {...STROKE} strokeWidth={2.5} />,
  plus: <path d="M12 5v14M5 12h14" {...STROKE} strokeWidth={2.5} />,
  minus: <path d="M5 12h14" {...STROKE} strokeWidth={2.5} />,
  cane: <>{HEAD}<path d="M11 8l-1 6 2 7M10 14l-3 7M11 9l3 3M17 13v8M17 13a2 2 0 0 0-2-2" {...STROKE} /></>,
  chair: <path d="M6 11V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M4 11h3v4h10v-4h3v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM6 18v2M18 18v2" {...STROKE} />,
  check_circle: <><circle cx="12" cy="12" r="9" {...STROKE} /><path d="m8 12.5 3 3 5-6" {...STROKE} /></>,
  plus_circle: <><circle cx="12" cy="12" r="9" {...STROKE} /><path d="M12 8v8M8 12h8" {...STROKE} /></>,
  bell_ring: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4M3 8a9 9 0 0 1 3-5M21 8a9 9 0 0 0-3-5" {...STROKE} />,
  help: <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" {...STROKE} strokeWidth={3} />,
  replay: <path d="M5 12a7 7 0 1 0 2-5M5 4v4h4" {...STROKE} />,
  open_arms: <>{HEAD}<path d="M4 9h16M12 9v5M12 14l-3 7M12 14l3 7" {...STROKE} strokeWidth={2.5} /></>,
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
