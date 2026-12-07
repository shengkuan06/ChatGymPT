import { useLayoutEffect, useSyncExternalStore, type RefObject } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** False when the visitor asked for reduced motion. Follows the setting live. */
export function useMotionAllowed(): boolean {
  return useSyncExternalStore(subscribe, () => !window.matchMedia(REDUCED).matches);
}

/** Fades in every [data-reveal] element as it scrolls into view. Content is only ever hidden under the
 *  'lp-reveal' class added here, so without IntersectionObserver or motion everything just shows. */
export function useReveal(root: RefObject<HTMLElement | null>, motion: boolean): void {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !motion || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('lp-in');
        observer.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -40px 0px' });
    el.classList.add('lp-reveal');
    el.querySelectorAll('[data-reveal]').forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      el.classList.remove('lp-reveal');
    };
  }, [root, motion]);
}
