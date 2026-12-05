import { useState } from 'react';
import { Icon } from '../../ui/Icons';
import { t } from '../../i18n';
import type { Lang, Profile } from '../../types';
import { contactComplete, isValidPhone } from '../flow';

type ContactValue = Profile['emergencyContact'];

/** Screen 12: name, relationship, phone (all required). */
export function Contact({ initial, lang, onDone }: { initial?: ContactValue; lang: Lang; onDone: (c: ContactValue) => void }) {
  const [c, setC] = useState({ name: initial?.name ?? '', relationship: initial?.relationship ?? '', phone: initial?.phone ?? '' });
  const showPhoneHint = c.phone.trim() !== '' && !isValidPhone(c.phone);
  const field = (key: keyof typeof c, type: string, autoComplete: string) => (
    <label className="field">
      <span>{t(`ob.contact.${key}`, lang)}</span>
      <input className="text-input" type={type} autoComplete={autoComplete} maxLength={key === 'phone' ? 20 : 30}
        value={c[key]} onChange={(e) => setC({ ...c, [key]: e.target.value })}
        aria-invalid={key === 'phone' && showPhoneHint} aria-describedby={key === 'phone' ? 'phone-hint' : undefined} />
    </label>
  );
  return (
    <form className="name-form" onSubmit={(e) => {
      e.preventDefault();
      if (contactComplete(c)) onDone({ ...initial, name: c.name.trim(), relationship: c.relationship.trim(), phone: c.phone.trim() });
    }}>
      {field('name', 'text', 'off')}
      {field('relationship', 'text', 'off')}
      {field('phone', 'tel', 'tel')}
      {showPhoneHint && <p id="phone-hint" className="hint" role="alert">{t('ob.contact.phone_hint', lang)}</p>}
      <button className="btn-primary" disabled={!contactComplete(c)}><span>{t('common.next', lang)}</span><Icon name="arrow" size={32} /></button>
    </form>
  );
}
