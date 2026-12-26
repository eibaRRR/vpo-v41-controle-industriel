import React, { useEffect, useRef } from 'react';

export const NAV_ITEMS = [
  ['overview', 'Vue d’ensemble'],
  ['process', 'Démarche'],
  ['notebook', 'Notebook'],
  ['data', 'Données'],
  ['metrics', 'Métriques'],
  ['costs', 'Coûts'],
  ['replay', 'Rejeu'],
  ['review', 'Revue'],
  ['cases', 'Cas'],
  ['timing', 'Vitesse'],
];

export default function TopBar({ section }) {
  const progressRef = useRef(null);
  const navRef = useRef(null);
  const linksRef = useRef({});

  // Reading-progress hairline, driven by rAF without a motion library.
  useEffect(() => {
    const reduce = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let frame = 0;
    const update = () => {
      frame = 0;
      const ratio = reduce?.matches ? 0 : Math.max(0, Math.min(1, window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)));
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${ratio})`;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Keep the active link visible when the nav overflows on narrow screens.
  useEffect(() => {
    const nav = navRef.current;
    const link = linksRef.current[section];
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth + 1) return;
    const target = Math.max(0, link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2);
    const smooth = typeof window.matchMedia !== 'function' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    nav.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
  }, [section]);

  return (
    <header className="no-print sticky top-0 z-50 border-b border-line bg-ink">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-4 px-4 sm:gap-6 sm:px-6 lg:px-8">
        <a
          className="inline-flex min-h-7 shrink-0 items-center text-[15px] font-semibold tracking-[-0.01em] text-cream no-underline"
          href="#overview"
          aria-label="V41, retour à la vue d’ensemble"
        >
          V41
        </a>

        <nav
          ref={navRef}
          className="nav-scroll relative -mx-1 flex min-w-0 flex-1 items-center gap-4 overflow-x-auto px-1 pb-0.5"
          aria-label="Navigation principale"
        >
          {NAV_ITEMS.map(([id, label]) => {
            const active = section === id;
            return (
              <a
                key={id}
                ref={(node) => {
                  linksRef.current[id] = node;
                }}
                href={`#${id}`}
                aria-current={active ? 'location' : undefined}
                className={`inline-flex min-h-7 shrink-0 items-center whitespace-nowrap border-b-2 pb-0.5 text-[13px] no-underline transition-colors ${
                  active
                    ? 'border-cream font-medium text-cream'
                    : 'border-transparent text-muted hover:text-cream'
                }`}
              >
                {label}
              </a>
            );
          })}
        </nav>

        <span className="hidden shrink-0 text-[12px] text-dim lg:inline">VisA · candle · décembre 2026</span>
      </div>
      <div
        ref={progressRef}
        className="top-progress absolute inset-x-0 -bottom-px h-px origin-left bg-cream/60"
        style={{ transform: 'scaleX(0)' }}
        aria-hidden="true"
      />
    </header>
  );
}
