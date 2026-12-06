import { useState } from 'react';
import { t } from '../i18n';
import type { Lang, Level, Profile } from '../types';
import { LIBRARY, type Category, type ExerciseDef } from '../exercises/library';
import { ceiling, filterExercises, tierCap } from '../safety/filter';
import { ExerciseIcon, Icon, type IconName } from '../ui/Icons';
import ExerciseAvatar from '../avatar3d/ExerciseAvatar';

// Plan Phase 2: every exercise by category (chips) and level (sections), with a detail view.
const MOVES = LIBRARY.filter((e) => e.id !== 'breathing');
const TIERS = [1, 2, 3] as const;
const CATEGORIES: { id: Category | 'all'; icon: IconName }[] = [
  { id: 'all', icon: 'check_circle' }, { id: 'gentle', icon: 'chair' }, { id: 'balance', icon: 'stand' },
  { id: 'taichi', icon: 'open_arms' }, { id: 'strength', icon: 'dumbbell' },
];
const STEPS = [1, 2, 3, 4] as const;

/** Why an exercise is or is not in her plans. Order matters: a locked level says more than the other reasons. */
export type Status = 'ok' | 'locked' | 'equipment' | 'unsuited';
export function statusOf(e: ExerciseDef, profile: Profile, allowed: ReadonlySet<string>, accepted?: Level): Status {
  if (allowed.has(e.id)) return 'ok';
  if (e.tier > ceiling(profile)) return 'unsuited'; // she can never unlock it, so not "locked"
  if (e.tier > tierCap(profile, accepted)) return 'locked';
  if (e.equipment !== 'none' && e.equipment !== 'wall' && !(profile.equipment ?? []).includes(e.equipment)) return 'equipment';
  return 'unsuited';
}

const catLabel = (c: Category | 'all', lang: Lang) => t(c === 'all' ? 'library.all' : `category.${c}`, lang);
const tierLabel = (tier: number, lang: Lang) => t(`library.tier.${tier}`, lang);

function Card({ e, status, lang, onOpen }: { e: ExerciseDef; status: Status; lang: Lang; onOpen: () => void }) {
  return (
    <li>
      <button className={`lib-card ${status === 'ok' ? '' : 'is-locked'}`} onClick={onOpen}>
        <span className="lib-icon"><ExerciseIcon id={e.id} size={36} /></span>
        <span className="lib-name">{t(`exercise.${e.id}`, lang)}</span>
        <span className="lib-meta">{t(`library.${e.position}`, lang)}{e.needsSupport && ` · ${t('library.hold_chair', lang)}`}</span>
        {e.equipment !== 'none' && <span className="lib-equip"><Icon name={e.equipment === 'wall' ? 'stand' : 'dumbbell'} size={18} />{t(`library.equip.${e.equipment}`, lang)}</span>}
        {status !== 'ok' && <span className="lib-lock"><Icon name="lock" size={20} /><span className="sr-only">{t('library.locked', lang)}</span></span>}
      </button>
    </li>
  );
}

function Detail({ e, status, lang, onBack }: { e: ExerciseDef; status: Status; lang: Lang; onBack: () => void }) {
  const note: Record<Status, [IconName, string]> = {
    ok: ['check_circle', t('library.in_plan', lang)],
    locked: ['lock', t('library.locked_note', lang, { level: tierLabel(e.tier, lang) })],
    equipment: ['dumbbell', t('library.need_equipment', lang, { equipment: t(`library.equip.${e.equipment}`, lang) })],
    unsuited: ['alert', t('library.unsuited', lang)],
  };
  const [icon, text] = note[status];
  return (
    <main className="settings-screen lib-screen">
      <nav className="ob-top">
        <button className="btn-back" onClick={onBack}><span className="flip"><Icon name="arrow" size={28} /></span><span>{t('library.title', lang)}</span></button>
      </nav>
      <h1>{t(`exercise.${e.id}`, lang)}</h1>
      <ul className="lib-tags">
        <li className={`lib-tag tier-${e.tier}`}>{tierLabel(e.tier, lang)}</li>
        <li className="lib-tag">{catLabel(e.category, lang)}</li>
        {e.equipment !== 'none' && <li className="lib-tag"><Icon name="dumbbell" size={20} />{t(`library.equip.${e.equipment}`, lang)}</li>}
        <li className="lib-tag">{t(`library.${e.position}`, lang)}</li>
        {e.needsSupport && <li className="lib-tag"><Icon name="chair" size={20} />{t('library.hold_chair', lang)}</li>}
      </ul>
      <article className="card lib-demo">
        <div className="lib-avatar"><ExerciseAvatar exercise={e.id} /></div>
        <p className="avatar3d-hint">{t('library.drag', lang)}</p>
      </article>
      <article className="card lib-steps-card">
        <h2>{t('library.how', lang)}</h2>
        {/* shortcut: the same 4 safe steps for every move; per-exercise steps need lead-written text in 3 languages. */}
        <ol className="lib-steps">{STEPS.map((n) => <li key={n}><span className="lib-step-n">{n}</span><span>{t(`library.step.${n}`, lang)}</span></li>)}</ol>
      </article>
      {(e.equipment === 'dumbbells' || e.equipment === 'ankle_weights') && <p className="note lib-safety"><Icon name="alert" size={26} />{t('library.safety_weights', lang)}</p>}
      {e.needsSupport && <p className="note lib-safety"><Icon name="alert" size={26} />{t('library.safety_chair', lang)}</p>}
      <p className={`note ${status === 'ok' ? 'lib-ok-note' : 'lib-locked-note'}`}><Icon name={icon} size={26} />{text}</p>
    </main>
  );
}

/** `tier`: her accepted tier; `progress`: good sessions toward the next one (null at her ceiling). */
export default function LibraryScreen({ profile, tier, progress }: { profile: Profile; tier?: Level; progress?: { good: number; needed: number } | null }) {
  const lang = profile.language;
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [open, setOpen] = useState<ExerciseDef | null>(null);
  const allowed = new Set<string>(filterExercises(profile, tier).allowed.map((e) => e.id));
  const cap = tierCap(profile, tier);
  const status = (e: ExerciseDef) => statusOf(e, profile, allowed, tier);

  if (open) return <Detail e={open} status={status(open)} lang={lang} onBack={() => { setOpen(null); window.scrollTo(0, 0); }} />;
  const shown = MOVES.filter((e) => cat === 'all' || e.category === cat);
  return (
    <main className="settings-screen lib-screen">
      <h1>{t('library.title', lang)}</h1>
      <p className="lead">{t('library.lead', lang)}</p>
      <article className="card lib-level">
        <div className="lib-level-head"><h2>{t('library.your_level', lang, { level: tierLabel(cap, lang) })}</h2></div>
        <ol className="lib-track" aria-label={t('library.title', lang)}>
          {TIERS.map((tier) => (
            <li key={tier} className={tier <= cap ? 'is-on' : ''}>
              <span className="lib-track-dot"><Icon name={tier <= cap ? 'check' : 'lock'} size={tier <= cap ? 24 : 22} /></span>
              <span>{tierLabel(tier, lang)}</span>
            </li>
          ))}
        </ol>
        {progress ? (
          <div className="lib-progress">
            <div className="lib-bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.needed} aria-valuenow={progress.good}>
              <span style={{ width: `${(progress.good / progress.needed) * 100}%` }} />
            </div>
            <p className="lead">{t('library.to_next', lang, { n: progress.needed - progress.good, level: tierLabel(cap + 1, lang) })}</p>
          </div>
        ) : <p className="lead">{t(ceiling(profile) === 1 ? 'library.getting_stronger' : 'library.top', lang)}</p>}
      </article>
      <div className="lib-cats" role="group" aria-label={t('library.title', lang)}>
        {CATEGORIES.map((c) => (
          <button key={c.id} className="lib-cat" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
            <Icon name={c.icon} size={22} /><span>{catLabel(c.id, lang)}</span>
            <span className="lib-cat-n">{c.id === 'all' ? MOVES.length : MOVES.filter((e) => e.category === c.id).length}</span>
          </button>
        ))}
      </div>
      {cat === 'strength' && <p className="note lib-equip-note"><Icon name="dumbbell" size={26} />{t('library.strength_note', lang)}</p>}
      {TIERS.filter((tier) => shown.some((e) => e.tier === tier)).map((tier) => (
        <section key={tier} className="lib-tier" aria-labelledby={`tier-${tier}`}>
          <header className="lib-tier-head">
            <h2 id={`tier-${tier}`}>{tierLabel(tier, lang)}</h2>
            <span className="lib-tier-hint">{t(`library.tier_hint.${tier}`, lang)}</span>
            <span className={`status-pill ${tier <= cap ? 'status-done' : ''}`}>
              <Icon name={tier <= cap ? 'check' : 'lock'} size={20} />{t(tier <= cap ? 'library.unlocked' : 'library.locked', lang)}
            </span>
          </header>
          <ul className="lib-grid">
            {shown.filter((e) => e.tier === tier).map((e) => (
              <Card key={e.id} e={e} status={status(e)} lang={lang} onOpen={() => { setOpen(e); window.scrollTo(0, 0); }} />
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
