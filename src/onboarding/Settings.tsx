import { useState, type ReactNode } from 'react';
import { t } from '../i18n';
import type { Lang, Level, Mobility, Profile, Routine, SessionLog } from '../types';
import { EQUIPMENT_OPTIONS, scheduleSummary, telegramLink, withLink, withoutNone } from './profile';
import { TelegramLink } from './screens/TelegramLink';
import { Schedule } from './screens/Schedule';
import { Minutes } from './screens/Minutes';
import { Contact } from './screens/Contact';
import { Choice } from './screens/Choice';
import { MultiChoice } from './screens/MultiChoice';
import { PlanReady } from './screens/PlanReady';
import CameraSetup from './screens/CameraSetup';
import { Icon } from '../ui/Icons';

const LANGS: readonly Lang[] = ['en', 'ms', 'zh'];
const MOBILITY: readonly Mobility[] = ['independent', 'aid', 'seated_only'];
const NAME_MAX = 30;
const GROUPS = [[0, 4], [4, 6], [6, 8]] as const; // Stitch 11: plan · people · device
type Row = 'profile' | 'schedule' | 'minutes' | 'equipment' | 'contact' | 'telegram' | 'camera' | 'language';

const mobilityLabel = (m: Mobility, lang: Lang) => t(m === 'independent' ? 'settings.mobility.independent' : `ob.mobility.${m}`, lang);

/** Stitch 11: one row per setting; each opens the onboarding screen for it and saves to the same profile.
 *  Mobility, session length, equipment and language change the plan (or its message), so they go through PlanReady and save a new routine too. */
export default function Settings({ profile, planCtx, onSave, onBack }: { profile: Profile; planCtx?: { tier: Level; sessions: SessionLog[] }; onSave: (p: Profile, routine?: Routine) => void; onBack: () => void }) {
  const [open, setOpen] = useState<Row | null>(null);
  const [replan, setReplan] = useState<Profile | null>(null); // changed profile waiting for its new routine
  const lang = replan?.language ?? profile.language; // while a new plan loads, the whole screen uses its language
  const [name, setName] = useState(profile.name);
  const linked = telegramLink(profile) !== undefined; // chatId without a sig = not linked (T-55)
  const close = () => { setOpen(null); setReplan(null); };
  const equipment = profile.equipment ?? []; // profiles saved before plan D9 have none
  const save = (p: Profile) => { onSave(p); close(); };

  const rows: { id: Row; icon: Parameters<typeof Icon>[0]['name']; label: string; value: ReactNode }[] = [
    { id: 'profile', icon: 'person', label: t('settings.profile', lang), value: `${profile.name} · ${mobilityLabel(profile.mobility, lang)}` },
    { id: 'schedule', icon: 'calendar', label: t('settings.schedule', lang), value: scheduleSummary(profile.schedule, lang) },
    { id: 'minutes', icon: 'timer', label: t('settings.minutes', lang), value: t('ob.minutes.option', lang, { m: profile.sessionMinutes }) },
    { id: 'equipment', icon: 'dumbbell', label: t('settings.equipment', lang),
      value: (equipment.length ? equipment : ['none']).map((e) => t(`ob.equipment.${e}`, lang)).join(', ') },
    { id: 'contact', icon: 'contact', label: t('ob.contact.q', lang), value: profile.emergencyContact.name },
    { id: 'telegram', icon: 'send', label: 'Telegram', value: t(linked ? 'settings.connected' : 'settings.not_connected', lang) },
    { id: 'camera', icon: 'camera', label: t('settings.camera', lang), value: t('settings.camera_hint', lang) },
    { id: 'language', icon: 'translate', label: t('settings.language', lang), value: t(`ob.language.${lang}`, lang) },
  ];
  const current = rows.find((r) => r.id === open);

  let body: ReactNode;
  if (replan) {
    body = <PlanReady profile={replan} ctx={planCtx} onDone={(routine) => { onSave(replan, routine); close(); }} />;
  } else if (open === 'profile') {
    body = (
      <form className="name-form settings-profile" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save({ ...profile, name: name.trim() }); }}>
        <label htmlFor="set-name">{t('ob.name.q', lang)}</label>
        <input id="set-name" className="text-input" value={name} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        <button className="btn-primary" disabled={!name.trim()}><Icon name="check" size={28} /><span>{t('settings.save', lang)}</span></button>
        <p className="lead">{t('ob.mobility.q', lang)}</p>
        <Choice options={MOBILITY} labelKey="ob.mobility" value={profile.mobility} lang={lang}
          onPick={(mobility) => {
            const p = { ...profile, name: name.trim() || profile.name, mobility };
            if (mobility === profile.mobility) save(p); else setReplan(p);
          }} />
      </form>
    );
  } else if (open === 'schedule') {
    body = <Schedule initial={profile.schedule} lang={lang} onDone={(schedule) => save({ ...profile, schedule })} />;
  } else if (open === 'minutes') {
    body = <Minutes draft={profile} lang={lang} onPick={(sessionMinutes) =>
      (sessionMinutes === profile.sessionMinutes ? close() : setReplan({ ...profile, sessionMinutes }))} />;
  } else if (open === 'equipment') {
    body = <MultiChoice options={EQUIPMENT_OPTIONS} labelKey="ob.equipment" initial={equipment.length ? equipment : ['none']} lang={lang}
      onDone={(v) => {
        const next = withoutNone(v);
        if ([...next].sort().join() === [...equipment].sort().join()) close(); else setReplan({ ...profile, equipment: next });
      }} />;
  } else if (open === 'contact') {
    body = <Contact initial={profile.emergencyContact} lang={lang}
      onDone={({ name: n, relationship, phone }) => save({ ...profile, emergencyContact: { ...profile.emergencyContact, name: n, relationship, phone } })} />;
  } else if (open === 'telegram') {
    body = (
      <div className="settings-link">
        <TelegramLink name={profile.name} lang={lang} skipKey="common.cancel"
          onLinked={(link) => onSave(withLink(profile, link))} onContinue={close} onSkip={close} />
      </div>
    );
  } else if (open === 'camera') {
    body = <CameraSetup lang={lang} onDone={close} nextLabel="settings.save" />;
  } else if (open === 'language') {
    body = <Choice options={LANGS} labelKey="ob.language" value={lang} lang={lang} onPick={(language) => (language === lang ? close() : setReplan({ ...profile, language }))} />;
  }

  return (
    <main className="settings-screen">
      <header className="ob-top settings-top">
        <button className="btn-back" onClick={open ? close : onBack}><span className="flip"><Icon name="arrow" size={28} /></span><span>{t('common.back', lang)}</span></button>
        <h1>{current ? current.label : t('settings.family_title', lang)}</h1>
      </header>
      {open ? body : GROUPS.map(([from, to]) => (
        <ul key={from} className="card settings-rows">
          {rows.slice(from, to).map((r) => (
            <li key={r.id}>
              <button className={`settings-row settings-row-${r.id}`} onClick={() => { setName(profile.name); setOpen(r.id); }}>
                <span className="settings-icon"><Icon name={r.icon} size={32} /></span>
                <span className="settings-text"><strong>{r.label}</strong><span className={r.id === 'telegram' && linked ? 'is-ok' : ''}>{r.id === 'telegram' && linked && <Icon name="check_circle" size={22} />}{r.value}</span></span>
                <Icon name="chevron" size={28} />
              </button>
            </li>
          ))}
        </ul>
      ))}
    </main>
  );
}
