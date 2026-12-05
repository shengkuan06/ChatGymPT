import { useState } from 'react';
import { t } from '../../i18n';
import type { Lang, Profile } from '../../types';
import { contactComplete, isValidPhone } from '../flow';
import { NextButton } from './NextButton';

type ContactValue = Profile['emergencyContact'];

/** Stitch 2g: name on its own row, relationship + phone side by side (all required). */
export function Contact({ initial, lang, onDone }: { initial?: ContactValue; lang: Lang; onDone: (c: ContactValue) => void }) {
  const [c, setC] = useState({ name: initial?.name ?? '', relationship: initial?.relationship ?? '', phone: initial?.phone ?? '' });
  const showPhoneHint = c.phone.trim() !== '' && !isValidPhone(c.phone);
  const field = (key: keyof typeof c, type: string, autoComplete: string) => (
    <label className={`field field-${key}`}>
      <span>{t(`ob.contact.${key}`, lang)}</span>
      <input className="text-input" type={type} autoComplete={autoComplete} maxLength={key === 'phone' ? 20 : 30}
        value={c[key]} onChange={(e) => setC({ ...c, [key]: e.target.value })}
        aria-invalid={key === 'phone' && showPhoneHint} aria-describedby={key === 'phone' ? 'phone-hint' : undefined} />
    </label>
  );
  return (
    <form className="contact-form" onSubmit={(e) => {
      e.preventDefault();
      if (contactComplete(c)) onDone({ ...initial, name: c.name.trim(), relationship: c.relationship.trim(), phone: c.phone.trim() });
    }}>
      {field('name', 'text', 'off')}
      {field('relationship', 'text', 'off')}
      {field('phone', 'tel', 'tel')}
      {showPhoneHint && <p id="phone-hint" className="hint" role="alert">{t('ob.contact.phone_hint', lang)}</p>}
      <NextButton lang={lang} submit disabled={!contactComplete(c)} />
    </form>
  );
}
