import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { t } from '../i18n';
import { Icon } from '../ui/Icons';
import PhotoStrip from './PhotoStrip';
import { useMotionAllowed, useReveal } from './useReveal';
import { withSetup } from './route';
import './landing.css';

// Defaults to the APK shipped in public/downloads; set VITE_APK_URL to host it elsewhere, or to empty for "coming soon".
const APK_URL = String(import.meta.env.VITE_APK_URL ?? '/downloads/chatgympt.apk').trim();
const STEPS = [['setup', 'family'], ['camera', 'lock'], ['updates', 'send']] as const;
const LANGUAGES = ['ms', 'en', 'zh', 'ta'] as const;

/** First-visit web page (the user's original design). Makes no API calls; onStart opens onboarding. */
export default function Landing({ onStart }: { onStart: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const motion = useMotionAllowed();
  useReveal(root, motion);

  // The page is lazy-loaded, so a link straight to /#safety has nothing to jump to until now.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  // Smooth anchor scrolling, handled here so html/body are never styled. Otherwise the browser's own jump applies.
  function smoothAnchor(e: MouseEvent) {
    if (!motion || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = (e.target as Element).closest('a')?.getAttribute('href');
    const target = href?.startsWith('#') ? document.getElementById(href.slice(1)) : null;
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: 'smooth' });
  }

  // Cursor aura: written straight to CSS variables so moving the mouse never re-renders the page.
  function trackPointer(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--pointer-x', `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty('--pointer-y', `${e.clientY - box.top}px`);
  }

  function openHere(e: MouseEvent) {
    e.preventDefault();
    onStart();
  }

  const download = <><Icon name="tablet" size={32} /><span>{t('landing.cta.download')}</span></>;

  return (
    <div className="lp" ref={root} onClick={smoothAnchor} onPointerMove={trackPointer}>
      <header className="lp-wrap lp-header">
        <a href="#top" className="lp-logo">
          <span className="lp-logo-mark"><Icon name="bolt" size={28} /></span>
          <span>{t('landing.logo')}</span>
        </a>
        <nav aria-label={t('landing.nav.label')} className="lp-nav">
          <a className="lp-nav-link" href="#how-it-works">{t('landing.nav.how')}</a>
          <a className="lp-nav-link" href="#safety">{t('landing.nav.safety')}</a>
          <a className="lp-nav-link" href="#languages">{t('landing.nav.languages')}</a>
          <a className="lp-btn lp-btn-dark" href="#download">{t('landing.nav.get')}</a>
        </nav>
      </header>

      <main>
        <section id="top" tabIndex={-1} className="lp-wrap lp-hero">
          <div className="lp-hero-copy" data-reveal>
            <span className="lp-tag">{t('landing.hero.tag')}</span>
            <h1>{t('landing.hero.title')}</h1>
            <p className="lp-body">{t('landing.hero.body')}</p>
            <div className="lp-actions">
              <button type="button" className="lp-btn lp-btn-glow" onClick={onStart}>
                <Icon name="bolt" size={30} /><span>{t('landing.hero.setup')}</span>
              </button>
              <a className="lp-btn lp-btn-soft" href="#how-it-works">{t('landing.hero.how')}</a>
            </div>
          </div>
          <div className="lp-hero-strip" data-reveal>
            <PhotoStrip motion={motion} />
          </div>
        </section>

        <section id="how-it-works" tabIndex={-1} className="lp-wrap lp-how">
          <div className="lp-how-head" data-reveal>
            <h2 className="lp-h2-lg">{t('landing.how.title')}</h2>
            <p className="lp-body">{t('landing.how.body')}</p>
          </div>
          <div className="lp-steps">
            {STEPS.map(([key, icon]) => (
              <article key={key} className="lp-step" data-reveal>
                <span className="lp-step-icon"><Icon name={icon} size={32} /></span>
                <h3>{t(`landing.step.${key}.title`)}</h3>
                <p>{t(`landing.step.${key}.body`)}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="safety" tabIndex={-1} className="lp-safety lp-dotted">
          <div className="lp-wrap lp-safety-grid">
            <div className="lp-safety-copy" data-reveal>
              <h2>{t('landing.safety.title')}</h2>
              <p className="lp-body">{t('landing.safety.body')}</p>
              <ul id="languages" tabIndex={-1} className="lp-langs" aria-label={t('landing.nav.languages')}>
                {LANGUAGES.map((code) => <li key={code} lang={code}>{t(`landing.lang.${code}`)}</li>)}
              </ul>
            </div>
            <div className="lp-fall" data-reveal>
              <div className="lp-ring">
                <svg className="lp-ring-svg" viewBox="0 0 160 160" aria-hidden="true">
                  <defs>
                    <linearGradient id="lp-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FF6A00" />
                      <stop offset="100%" stopColor="#FFB547" />
                    </linearGradient>
                  </defs>
                  <circle cx="80" cy="80" r="68" stroke="#32302D" strokeWidth="12" fill="none" />
                  <circle className="lp-ring-arc" cx="80" cy="80" r="68" stroke="url(#lp-ring-grad)" strokeWidth="12" strokeLinecap="round" strokeDasharray="427.3" fill="none" />
                </svg>
                <Icon name="bolt" size={52} />
              </div>
              <h3>{t('landing.fall.title')}</h3>
              <p>{t('landing.fall.body')}</p>
            </div>
          </div>
        </section>

        <section id="download" tabIndex={-1} className="lp-wrap lp-download">
          <div className="lp-cta" data-reveal>
            <h2>{t('landing.cta.title')}</h2>
            <div className="lp-cta-action">
              {APK_URL ? (
                <a className="lp-btn lp-btn-dark lp-btn-download" href={APK_URL} download>{download}</a>
              ) : (
                <>
                  <button type="button" className="lp-btn lp-btn-dark lp-btn-download" disabled aria-describedby="lp-soon">{download}</button>
                  <p id="lp-soon">{t('landing.cta.soon')}</p>
                  <a className="lp-open" href={withSetup(location.pathname, location.search, true)} onClick={openHere}>{t('landing.cta.browser')}</a>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-wrap lp-footer" data-reveal>
        <span>{t('landing.footer.brand')}</span>
        <span>{t('landing.footer.note')}</span>
      </footer>
    </div>
  );
}
