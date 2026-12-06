import { useEffect, useState } from 'react';
import { Icon, type IconName } from '../ui/Icons';
import ExerciseAvatar from '../avatar3d/ExerciseAvatar';

// UI PREVIEW ONLY (docs/exercise-progression-plan.md, Phase 2/3). Mock data, English only, not wired to
// the store, safety filter or planner. Route: #ui-preview[/home|/library|/<exercise id>].

type Tier = 1 | 2 | 3;
type Category = 'gentle' | 'balance' | 'taichi' | 'strength';
interface MockExercise {
  id: string; name: string; zh?: string; tier: Tier; standing: boolean; chair: boolean;
  benefit: 'Balance' | 'Strength' | 'Mobility' | 'Breathing'; icon: IconName;
  cat?: Category; equip?: 'Dumbbells' | 'Ankle weights' | 'A wall';
}

const CATEGORIES: { id: Category | 'all'; label: string; icon: IconName }[] = [
  { id: 'all', label: 'All', icon: 'check_circle' },
  { id: 'gentle', label: 'Gentle', icon: 'chair' },
  { id: 'balance', label: 'Balance', icon: 'stand' },
  { id: 'taichi', label: 'Tai chi & 八段锦', icon: 'open_arms' },
  { id: 'strength', label: 'Strength', icon: 'dumbbell' },
];

const EXERCISES: MockExercise[] = [
  { id: 'arm_raise', name: 'Overhead arm raise', tier: 1, standing: false, chair: false, benefit: 'Mobility', icon: 'arms' },
  { id: 'side_raise', name: 'Side arm raise', tier: 1, standing: false, chair: false, benefit: 'Mobility', icon: 'arms' },
  { id: 'bicep_curl', name: 'Elbow curl', tier: 1, standing: false, chair: false, benefit: 'Strength', icon: 'arms' },
  { id: 'seated_march', name: 'Seated marching', tier: 1, standing: false, chair: false, benefit: 'Strength', icon: 'leg' },
  { id: 'knee_extension', name: 'Seated knee straighten', tier: 1, standing: false, chair: false, benefit: 'Strength', icon: 'leg' },
  { id: 'chair_dance', name: 'Chair dance', tier: 1, standing: false, chair: false, benefit: 'Mobility', icon: 'open_arms' },
  { id: 'sit_to_stand', name: 'Sit to stand', tier: 2, standing: true, chair: true, benefit: 'Strength', icon: 'chair' },
  { id: 'calf_raise', name: 'Heel raise', tier: 2, standing: true, chair: true, benefit: 'Balance', icon: 'stand' },
  { id: 'mini_squat', name: 'Mini squat', tier: 2, standing: true, chair: true, benefit: 'Strength', icon: 'stand' },
  { id: 'side_leg_raise', name: 'Side leg raise', tier: 2, standing: true, chair: true, benefit: 'Balance', icon: 'leg' },
  { id: 'standing_march', name: 'Standing march', tier: 2, standing: true, chair: true, benefit: 'Balance', icon: 'stand' },
  { id: 'weight_shift', name: 'Tai chi weight shift', zh: '太极 重心转移', tier: 2, standing: true, chair: true, benefit: 'Balance', icon: 'stand' },
  { id: 'baduanjin_sky', name: 'Holding up the sky', zh: '两手托天理三焦', tier: 2, standing: true, chair: false, benefit: 'Mobility', icon: 'open_arms' },
  { id: 'baduanjin_heaven_earth', name: 'Separating heaven and earth', zh: '调理脾胃须单举', tier: 2, standing: true, chair: false, benefit: 'Mobility', icon: 'open_arms' },
  { id: 'baduanjin_look_back', name: 'Looking back', zh: '五劳七伤往后瞧', tier: 2, standing: true, chair: false, benefit: 'Mobility', icon: 'figure' },
  { id: 'taichi_commence', name: 'Tai chi commencing form', zh: '起势', tier: 2, standing: true, chair: false, benefit: 'Balance', icon: 'figure' },
  { id: 'square_dance', name: 'Square dance steps', zh: '广场舞', tier: 2, standing: true, chair: false, benefit: 'Mobility', icon: 'open_arms' },
  { id: 'tandem_stance', name: 'Heel-to-toe stand', tier: 3, standing: true, chair: true, benefit: 'Balance', icon: 'stand' },
  { id: 'one_leg_stand', name: 'One-leg stand', tier: 3, standing: true, chair: true, benefit: 'Balance', icon: 'stand' },
  { id: 'sit_to_stand_arms_crossed', name: 'Sit to stand, arms crossed', tier: 3, standing: true, chair: false, benefit: 'Strength', icon: 'chair' },
  { id: 'baduanjin_bow', name: 'Drawing the bow', zh: '左右开弓似射雕', tier: 3, standing: true, chair: false, benefit: 'Strength', icon: 'figure' },
  { id: 'baduanjin_punch', name: 'Punching with fierce eyes', zh: '攒拳怒目增气力', tier: 3, standing: true, chair: false, benefit: 'Strength', icon: 'figure' },
  { id: 'baduanjin_toe_bounce', name: 'Bouncing on the toes', zh: '背后七颠百病消', tier: 3, standing: true, chair: false, benefit: 'Balance', icon: 'stand' },
  { id: 'taichi_white_crane', name: 'White crane spreads wings', zh: '白鹤亮翅', tier: 3, standing: true, chair: false, benefit: 'Balance', icon: 'figure' },
  { id: 'seated_press', name: 'Seated shoulder press', tier: 1, standing: false, chair: false, benefit: 'Strength', icon: 'dumbbell', cat: 'strength', equip: 'Dumbbells' },
  { id: 'wall_pushup', name: 'Wall push-up', tier: 2, standing: true, chair: false, benefit: 'Strength', icon: 'arms', cat: 'strength', equip: 'A wall' },
  { id: 'hammer_curl', name: 'Hammer curl', tier: 2, standing: true, chair: false, benefit: 'Strength', icon: 'dumbbell', cat: 'strength', equip: 'Dumbbells' },
  { id: 'dumbbell_row', name: 'One-arm row', tier: 2, standing: true, chair: true, benefit: 'Strength', icon: 'dumbbell', cat: 'strength', equip: 'Dumbbells' },
  { id: 'weighted_calf_raise', name: 'Heel raise with dumbbell', tier: 2, standing: true, chair: true, benefit: 'Balance', icon: 'dumbbell', cat: 'strength', equip: 'Dumbbells' },
  { id: 'ankle_hip_abduction', name: 'Side hip raise, ankle weights', tier: 2, standing: true, chair: true, benefit: 'Strength', icon: 'leg', cat: 'strength', equip: 'Ankle weights' },
  { id: 'weighted_sit_to_stand', name: 'Sit to stand with dumbbells', tier: 3, standing: true, chair: false, benefit: 'Strength', icon: 'dumbbell', cat: 'strength', equip: 'Dumbbells' },
  { id: 'farmer_carry', name: "Farmer's carry walk", tier: 3, standing: true, chair: false, benefit: 'Strength', icon: 'dumbbell', cat: 'strength', equip: 'Dumbbells' },
];

/** Category of the rows above that don't set one: seated → Gentle, 八段锦/太极/dance → Tai chi, rest → Balance. */
const categoryOf = (e: MockExercise): Category => e.cat
  ?? (!e.standing ? 'gentle' : /^(baduanjin|taichi|square)/.test(e.id) ? 'taichi' : 'balance');

// Mock progress: the elder is on Easy and has 4 of 6 good sessions toward Medium.
const CURRENT_TIER: Tier = 1;
const GOOD = 4, NEEDED = 6;
const TIER_NAME: Record<Tier, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
const TIER_HINT: Record<Tier, string> = { 1: 'Seated, gentle', 2: 'Standing, chair nearby', 3: 'Balance and flowing moves' };

// Exercises that already have a 3D animation in this branch; the rest show their icon.
const ANIMATED = new Set(['arm_raise', 'side_raise', 'bicep_curl', 'seated_march', 'knee_extension', 'sit_to_stand',
  'sit_to_stand_arms_crossed', 'tandem_stance', 'one_leg_stand', 'mini_squat', 'side_leg_raise', 'calf_raise', 'weight_shift', 'standing_march']);

const STEPS: Record<string, string[]> = {
  mini_squat: ['Stand behind the chair and hold the back with both hands.', 'Bend your knees a little, as if starting to sit.', 'Keep your back straight and heels down.', 'Slowly stand up tall again.'],
  one_leg_stand: ['Stand beside the chair, one hand on the back.', 'Lift one foot a little off the floor.', 'Hold for up to 10 seconds, breathing normally.', 'Put the foot down, then change sides.'],
  baduanjin_heaven_earth: ['Stand with feet hip-width apart.', 'Push one palm up to the sky, the other palm down to the floor.', 'Stretch gently and look up at the top hand.', 'Bring both hands back, then change sides.'],
  seated_march: ['Sit tall near the front of the chair.', 'Lift one knee up, then put it down.', 'Lift the other knee.', 'Keep a steady, comfortable pace.'],
};
const DEFAULT_STEPS = ['Watch Ahma do the move once.', 'Follow along slowly.', 'Breathe normally; do not hold your breath.', 'Stop if anything hurts.'];

const locked = (e: MockExercise) => e.tier > CURRENT_TIER;
const go = (route: string) => { window.location.hash = `#ui-preview/${route}`; };
const useRoute = () => {
  const read = () => window.location.hash.replace(/^#ui-preview\/?/, '') || 'library';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
};

function BackBar({ to, label }: { to: string; label: string }) {
  return (
    <nav className="ob-top">
      <button className="btn-back" onClick={() => go(to)}><span className="flip"><Icon name="arrow" size={28} /></span><span>{label}</span></button>
    </nav>
  );
}

/** Easy ● Medium ○ Hard ○ track with progress toward the next tier. */
function LevelCard() {
  return (
    <article className="card lib-level">
      <div className="lib-level-head">
        <h2>Your level: {TIER_NAME[CURRENT_TIER]}</h2>
        <span className="status-pill"><Icon name="check" size={22} />{GOOD} good sessions</span>
      </div>
      <ol className="lib-track" aria-label="Exercise levels">
        {([1, 2, 3] as Tier[]).map((t) => (
          <li key={t} className={t <= CURRENT_TIER ? 'is-on' : ''}>
            <span className="lib-track-dot">{t <= CURRENT_TIER ? <Icon name="check" size={24} /> : <Icon name="lock" size={22} />}</span>
            <span>{TIER_NAME[t]}</span>
          </li>
        ))}
      </ol>
      <div className="lib-progress">
        <div className="lib-bar" role="progressbar" aria-valuemin={0} aria-valuemax={NEEDED} aria-valuenow={GOOD}>
          <span style={{ width: `${(GOOD / NEEDED) * 100}%` }} />
        </div>
        <p className="lead">{NEEDED - GOOD} more good sessions to unlock <strong>{TIER_NAME[2]}</strong> exercises.</p>
      </div>
    </article>
  );
}

function ExerciseCard({ e }: { e: MockExercise }) {
  const isLocked = locked(e);
  return (
    <li>
      <button className={`lib-card ${isLocked ? 'is-locked' : ''}`} onClick={() => go(e.id)}>
        <span className="lib-icon"><Icon name={e.icon} size={36} /></span>
        <span className="lib-name">{e.name}</span>
        {e.zh && <span className="lib-zh">{e.zh}</span>}
        <span className="lib-meta">{e.standing ? 'Standing' : 'Seated'} · {e.benefit}</span>
        {e.equip && <span className="lib-equip"><Icon name={e.equip === 'A wall' ? 'stand' : 'dumbbell'} size={18} />{e.equip}</span>}
        {isLocked && <span className="lib-lock"><Icon name="lock" size={20} /><span className="sr-only">Locked</span></span>}
      </button>
    </li>
  );
}

function LibraryScreen() {
  const [cat, setCat] = useState<Category | 'all'>('all');
  const shown = EXERCISES.filter((e) => cat === 'all' || categoryOf(e) === cat);
  return (
    <main className="settings-screen lib-screen">
      <h1>Exercises</h1>
      <p className="lead">Start easy. New exercises unlock as you get stronger.</p>
      <LevelCard />
      <div className="lib-cats" role="group" aria-label="Exercise type">
        {CATEGORIES.map((c) => (
          <button key={c.id} className="lib-cat" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
            <Icon name={c.icon} size={22} /><span>{c.label}</span>
            <span className="lib-cat-n">{c.id === 'all' ? EXERCISES.length : EXERCISES.filter((e) => categoryOf(e) === c.id).length}</span>
          </button>
        ))}
      </div>
      {cat === 'strength' && <p className="note lib-equip-note"><Icon name="dumbbell" size={26} />Strength moves use light dumbbells (0.5–2 kg) or water bottles. They join your plan once you tick dumbbells in Settings.</p>}
      {([1, 2, 3] as Tier[]).filter((t) => shown.some((e) => e.tier === t)).map((t) => (
        <section key={t} className="lib-tier" aria-labelledby={`tier-${t}`}>
          <header className="lib-tier-head">
            <h2 id={`tier-${t}`}>{TIER_NAME[t]}</h2>
            <span className="lib-tier-hint">{TIER_HINT[t]}</span>
            <span className={`status-pill ${t <= CURRENT_TIER ? 'status-done' : ''}`}>
              <Icon name={t <= CURRENT_TIER ? 'check' : 'lock'} size={20} />{t <= CURRENT_TIER ? 'Unlocked' : 'Locked'}
            </span>
          </header>
          <ul className="lib-grid">{shown.filter((e) => e.tier === t).map((e) => <ExerciseCard key={e.id} e={e} />)}</ul>
        </section>
      ))}
    </main>
  );
}

function DetailScreen({ e }: { e: MockExercise }) {
  const isLocked = locked(e);
  const steps = STEPS[e.id] ?? DEFAULT_STEPS;
  return (
    <main className="settings-screen lib-screen">
      <BackBar to="library" label="Exercises" />
      <div>
        <h1>{e.name}</h1>
        {e.zh && <p className="lib-detail-zh">{e.zh}</p>}
      </div>
      <ul className="lib-tags">
        <li className={`lib-tag tier-${e.tier}`}>{TIER_NAME[e.tier]}</li>
        <li className="lib-tag">{CATEGORIES.find((c) => c.id === categoryOf(e))?.label}</li>
        {e.equip && <li className="lib-tag"><Icon name="dumbbell" size={20} />{e.equip}</li>}
        <li className="lib-tag">{e.standing ? 'Standing' : 'Seated'}</li>
        <li className="lib-tag">Good for {e.benefit.toLowerCase()}</li>
        {e.chair && <li className="lib-tag"><Icon name="chair" size={20} />Hold a chair</li>}
      </ul>
      <article className="card lib-demo">
        {ANIMATED.has(e.id)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ? <div className="lib-avatar"><ExerciseAvatar exercise={e.id as any} /></div>
          : <div className="lib-avatar lib-avatar-empty"><Icon name={e.icon} size={96} /></div>}
        <p className="avatar3d-hint">Drag to turn Ahma around</p>
      </article>
      <article className="card lib-steps-card">
        <h2>How to do it</h2>
        <ol className="lib-steps">{steps.map((s, i) => <li key={i}><span className="lib-step-n">{i + 1}</span><span>{s}</span></li>)}</ol>
      </article>
      {e.equip === 'Dumbbells' && <p className="note lib-safety"><Icon name="alert" size={26} />Use light dumbbells, 0.5–2 kg, or two water bottles. Never hold your breath while lifting.</p>}
      {e.chair && <p className="note lib-safety"><Icon name="alert" size={26} />Stand beside a sturdy chair and keep one hand on it.</p>}
      {isLocked
        ? <p className="note lib-locked-note"><Icon name="lock" size={26} />Unlocks at {TIER_NAME[e.tier]}: {NEEDED - GOOD} more good sessions. You can still watch how it is done.</p>
        : <p className="note lib-ok-note"><Icon name="check_circle" size={26} />This exercise can appear in your daily plan.</p>}
    </main>
  );
}

/** Settings stand-in: the real screen (src/onboarding/Settings.tsx) is unchanged and would sit here. */
function SettingsPreview() {
  return (
    <main className="settings-screen lib-screen">
      <h1>Settings</h1>
      <article className="card settings-card">
        <Icon name="gear" size={56} />
        <p className="lead">The existing Settings screen opens here, unchanged.</p>
      </article>
    </main>
  );
}

/** Floating bottom tab bar ("island"): Home · Exercises · Settings. */
function TabBar({ active }: { active: 'home' | 'library' | 'settings' }) {
  const tabs = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'library', label: 'Exercises', icon: 'figure' },
    { id: 'settings', label: 'Settings', icon: 'gear' },
  ] as const;
  return (
    <nav className="tab-island" aria-label="Main">
      {tabs.map((tab) => (
        <button key={tab.id} className="tab-island-btn" aria-current={active === tab.id ? 'page' : undefined} onClick={() => go(tab.id)}>
          <Icon name={tab.icon} size={24} /><span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}

/** Home with the two new pieces: the "All exercises" button and the level-up card. */
function HomePreview() {
  const [dismissed, setDismissed] = useState(false);
  return (
    <main className="home-screen">
      <header className="home-top">
        <h1>Hello, Mei Ling</h1>
      </header>

      {!dismissed && (
        <article className="card lib-levelup" aria-labelledby="levelup-title">
          <span className="lib-levelup-badge"><Icon name="bolt" size={40} /></span>
          <h2 id="levelup-title">You're ready for Medium exercises!</h2>
          <p className="lead">You finished 6 good sessions in the last 2 weeks. Medium adds standing moves with a chair nearby, tai chi and 八段锦.</p>
          <div className="lib-levelup-actions">
            <button className="btn-glow" onClick={() => go('library')}><Icon name="check" size={32} /><span>Yes, try Medium</span></button>
            <button className="pill-btn" onClick={() => setDismissed(true)}>Not now</button>
          </div>
        </article>
      )}

      <article className="card home-card">
        <div className="home-card-head">
          <h2>Today</h2>
          <span className="status-pill">Not yet</span>
        </div>
        <p className="lead">5 exercises · about 10 minutes</p>
        <ul className="chips">
          {['Deep breathing', 'Overhead arm raise', 'Seated marching', 'Chair dance', 'Deep breathing'].map((n, i) => (
            <li key={i}><Icon name={i === 0 || i === 4 ? 'breath' : i === 1 ? 'arms' : i === 2 ? 'leg' : 'open_arms'} size={36} /><span>{n}</span></li>
          ))}
        </ul>
        <button className="btn-glow"><Icon name="bolt" size={36} /><span>Start</span></button>
      </article>
    </main>
  );
}

export default function LibraryPreview() {
  const route = useRoute();
  const ex = EXERCISES.find((e) => e.id === route);
  const tab = route === 'home' ? 'home' : route === 'settings' ? 'settings' : 'library';
  return (
    <>
      <div className="tab-island-page">
        {route === 'home' ? <HomePreview /> : route === 'settings' ? <SettingsPreview /> : ex ? <DetailScreen e={ex} /> : <LibraryScreen />}
      </div>
      <TabBar active={tab} />
    </>
  );
}
