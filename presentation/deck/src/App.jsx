import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';
import { DeckMotionContext, EASE } from './components/ui.jsx';
import { SLIDES } from './slides/index.jsx';
import { NOTES } from './slides/notes.js';

const TOTAL = SLIDES.length;
const BASE_W = 1280;
const BASE_H = 720;

function clampIndex(value) {
  return Math.min(TOTAL - 1, Math.max(0, value));
}

function readHash() {
  const match = /^#slide-(\d+)$/.exec(window.location.hash);
  if (!match) return 0;
  return clampIndex(Number(match[1]) - 1);
}

const ICON_PATHS = {
  left: ['M15 5l-7 7 7 7'],
  right: ['M9 5l7 7-7 7'],
  grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  note: ['M5 4h14v16H5z', 'M8 9h8', 'M8 13h8', 'M8 17h5'],
  expand: ['M8 3H3v5', 'M16 3h5v5', 'M21 16v5h-5', 'M3 16v5h5'],
  printer: ['M6 9V3h12v6', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v7H6z'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  help: ['M12 2.8a9.2 9.2 0 1 1 0 18.4a9.2 9.2 0 1 1 0-18.4', 'M9.1 9a3 3 0 1 1 4.4 2.6c-.9.5-1.5 1.1-1.5 2.1', 'M12 17.2h.01'],
};

function Icon({ name, className = 'h-[16px] w-[16px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {(ICON_PATHS[name] || []).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function OverviewCard({ slide, number, active, onSelect }) {
  const thumbRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = thumbRef.current;
    if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const Slide = slide.Component;
  const scale = width / BASE_W;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Aller à la slide ${number} : ${slide.title}`}
      aria-current={active ? 'true' : undefined}
      className={`group flex min-w-0 flex-col overflow-hidden rounded-lg border bg-white text-left transition-[border-color,box-shadow] ${
        active ? 'border-cream shadow-[0_0_0_2px_rgba(28,27,24,0.14)]' : 'border-line hover:border-line-strong hover:shadow-[0_10px_24px_-16px_rgba(28,27,24,0.4)]'
      }`}
    >
      <div ref={thumbRef} className="relative aspect-[16/9] w-full overflow-hidden bg-ink">
        {width > 0 ? (
          <div
            className="slide-canvas pointer-events-none origin-top-left"
            style={{ transform: `scale(${scale})` }}
            aria-hidden="true"
          >
            <DeckMotionContext.Provider value={false}>
              <Slide />
            </DeckMotionContext.Provider>
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-2 border-t border-line px-2.5 py-2">
        <span className="font-mono text-[10px] text-dim">{String(number).padStart(2, '0')}</span>
        <span className="truncate text-[11px] font-medium text-cream">{slide.shortTitle}</span>
        {active ? (
          <span className="ml-auto shrink-0 rounded bg-cream px-1.5 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-wide text-white">
            actuelle
          </span>
        ) : null}
      </div>
    </button>
  );
}

export default function App() {
  const [index, setIndex] = useState(readHash);
  const [panel, setPanel] = useState(null); // 'overview' | 'notes' | 'help' | null
  const [fullscreen, setFullscreen] = useState(false);
  const [scale, setScale] = useState(1);
  const prefersReduced = useReducedMotion();
  const animated = !prefersReduced;
  const pointerStart = useRef(null);
  const overviewCloseRef = useRef(null);
  const overviewButtonRef = useRef(null);
  const notesCloseRef = useRef(null);
  const notesButtonRef = useRef(null);
  const helpCloseRef = useRef(null);
  const helpButtonRef = useRef(null);
  const previousPanel = useRef(null);

  const overview = panel === 'overview';
  const notesOpen = panel === 'notes';
  const helpOpen = panel === 'help';
  const modalOpen = overview || notesOpen;

  const goTo = useCallback((target) => {
    setIndex((current) => clampIndex(typeof target === 'function' ? target(current) : target));
  }, []);
  const next = useCallback(() => goTo((value) => value + 1), [goTo]);
  const prev = useCallback(() => goTo((value) => value - 1), [goTo]);
  const togglePanel = useCallback((name) => {
    setPanel((current) => (current === name ? null : name));
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  // Fit the fixed 1280×720 canvas inside the viewport above the control bar.
  useLayoutEffect(() => {
    const update = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const compact = vw < 640;
      const padX = compact ? 8 : 28;
      const padTop = compact ? 8 : 22;
      const bar = 56;
      const availW = Math.max(180, vw - padX * 2);
      const availH = Math.max(110, vh - padTop - bar - 8);
      setScale(Math.min(availW / BASE_W, availH / BASE_H));
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  // Keep the URL hash and the document title in sync with the current slide.
  useEffect(() => {
    const hash = `#slide-${index + 1}`;
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
    document.title = `${String(index + 1).padStart(2, '0')} · ${SLIDES[index].shortTitle} · V41`;
  }, [index]);

  useEffect(() => {
    const onHash = () => setIndex(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Move focus into the open panel and restore it to the opener on close.
  useEffect(() => {
    const previous = previousPanel.current;
    previousPanel.current = panel;
    if (panel === 'overview') overviewCloseRef.current?.focus();
    else if (panel === 'notes') notesCloseRef.current?.focus();
    else if (panel === 'help') helpCloseRef.current?.focus();
    else if (previous === 'overview') overviewButtonRef.current?.focus();
    else if (previous === 'notes') notesButtonRef.current?.focus();
    else if (previous === 'help') helpButtonRef.current?.focus();
  }, [panel]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const key = event.key;
      const onControl = tag === 'BUTTON' || tag === 'A';

      if (key === 'Tab' && modalOpen) {
        const container = document.getElementById(overview ? 'overview-dialog' : 'notes-panel');
        if (container) {
          const focusables = [
            ...container.querySelectorAll(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ].filter((element) => element.getClientRects().length > 0);
          if (focusables.length) {
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = document.activeElement;
            if (event.shiftKey) {
              if (active === first || !container.contains(active)) {
                event.preventDefault();
                last.focus();
              }
            } else if (active === last || !container.contains(active)) {
              event.preventDefault();
              first.focus();
            }
          }
        }
        return;
      }

      if (key === 'Escape') {
        if (panel) {
          event.preventDefault();
          setPanel(null);
        }
        return;
      }

      if (key === 'o' || key === 'O' || key === 'g' || key === 'G') {
        event.preventDefault();
        togglePanel('overview');
        return;
      }
      if (key === 'n' || key === 'N') {
        event.preventDefault();
        togglePanel('notes');
        return;
      }
      if (key === '?' || key === 'h' || key === 'H') {
        event.preventDefault();
        togglePanel('help');
        return;
      }
      if (key === 'f' || key === 'F') {
        event.preventDefault();
        toggleFullscreen();
        return;
      }
      if (key === 'p' || key === 'P') {
        event.preventDefault();
        window.print();
        return;
      }

      if (onControl && (key === ' ' || key === 'Enter')) return;
      if (overview) return;

      if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'PageDown' || key === ' ') {
        event.preventDefault();
        next();
      } else if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'PageUp') {
        event.preventDefault();
        prev();
      } else if (key === 'Home') {
        event.preventDefault();
        goTo(0);
      } else if (key === 'End') {
        event.preventDefault();
        goTo(TOTAL - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo, modalOpen, next, overview, panel, prev, toggleFullscreen, togglePanel]);

  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse') return;
    pointerStart.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event) => {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) next();
      else prev();
    }
  };

  const ActiveSlide = SLIDES[index].Component;
  const note = NOTES[index];
  const slideLabel = `Slide ${index + 1} sur ${TOTAL} : ${SLIDES[index].title}`;
  const progress = ((index + 1) / TOTAL) * 100;

  return (
    <LazyMotion features={domAnimation}>
      <div className="app-shell fixed inset-0 flex flex-col overflow-hidden bg-[#e9e8e4]">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[3px] bg-[#dcdad5]" aria-hidden="true">
          <div className="h-full bg-cream transition-[width] duration-300 ease-out" style={{ width: `${progress}%` }} />
        </div>

        <main
          className="stage relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            pointerStart.current = null;
          }}
          inert={modalOpen ? true : undefined}
        >
          <div
            className="relative flex h-full w-full items-center justify-center"
            role="region"
            aria-roledescription="carrousel"
            aria-label="Présentation V41, 10 slides"
          >
            <div
              className="slide-frame relative overflow-hidden rounded-[6px] shadow-slide"
              style={{ width: BASE_W * scale, height: BASE_H * scale }}
            >
              <div className="slide-canvas origin-top-left" style={{ transform: `scale(${scale})` }}>
                <DeckMotionContext.Provider value={animated}>
                  {animated ? (
                    <AnimatePresence initial={false}>
                      <m.div
                        key={index}
                        className="absolute inset-0"
                        role="group"
                        aria-roledescription="slide"
                        aria-label={slideLabel}
                        initial={{ opacity: 0, x: 26 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -26 }}
                        transition={{ duration: 0.34, ease: EASE }}
                      >
                        <ActiveSlide />
                      </m.div>
                    </AnimatePresence>
                  ) : (
                    <div key={index} className="absolute inset-0" role="group" aria-roledescription="slide" aria-label={slideLabel}>
                      <ActiveSlide />
                    </div>
                  )}
                </DeckMotionContext.Provider>
              </div>
            </div>
          </div>
          <p className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-white/90 px-3 py-1 text-[11px] text-muted landscape:hidden sm:hidden">
            Tournez l’écran pour agrandir la slide
          </p>
        </main>

        <footer
          className="relative z-20 flex h-[56px] shrink-0 items-center gap-2 border-t border-[#d9d7d2] bg-[#f4f3f0] px-2 sm:px-4"
          inert={modalOpen ? true : undefined}
        >
          <div className="hidden min-w-0 flex-1 items-center gap-2.5 md:flex">
            <span className="flex h-6 w-9 shrink-0 items-center justify-center rounded border border-cream bg-cream font-mono text-[10px] font-semibold tracking-[0.08em] text-white">
              V41
            </span>
            <span className="shrink-0 text-[11.5px] font-medium text-muted">Soutenance</span>
            <span className="shrink-0 text-[11.5px] text-line-strong" aria-hidden="true">
              /
            </span>
            <span className="truncate text-[11.5px] text-dim">{SLIDES[index].shortTitle}</span>
          </div>

          <div className="absolute left-1/2 hidden -translate-x-1/2 items-center lg:flex" role="group" aria-label="Aller à une slide">
            {SLIDES.map((slide, dotIndex) => (
              <button
                key={slide.id}
                type="button"
                className="dot-nav"
                aria-label={`Aller à la slide ${dotIndex + 1} : ${slide.shortTitle}`}
                aria-current={dotIndex === index ? 'true' : undefined}
                title={`${String(dotIndex + 1).padStart(2, '0')} · ${slide.shortTitle}`}
                onClick={() => goTo(dotIndex)}
              />
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1">
            <button type="button" className="deck-btn" onClick={prev} disabled={index === 0} aria-label="Slide précédente" title="Slide précédente (←)">
              <Icon name="left" />
            </button>
            <span className="w-[52px] shrink-0 text-center font-mono text-[11.5px] tabular-nums text-muted" aria-hidden="true">
              {String(index + 1).padStart(2, '0')} / {TOTAL}
            </span>
            <button type="button" className="deck-btn" onClick={next} disabled={index === TOTAL - 1} aria-label="Slide suivante" title="Slide suivante (→, Espace)">
              <Icon name="right" />
            </button>
            <span className="mx-1 hidden h-5 w-px bg-line-strong sm:block" aria-hidden="true" />
            <button
              ref={overviewButtonRef}
              type="button"
              className={`deck-btn ${overview ? 'is-active' : ''}`}
              onClick={() => togglePanel('overview')}
              aria-label="Vue d’ensemble des slides"
              aria-haspopup="dialog"
              aria-expanded={overview}
              aria-controls="overview-dialog"
              title="Vue d’ensemble (O)"
            >
              <Icon name="grid" />
            </button>
            <button
              ref={notesButtonRef}
              type="button"
              className={`deck-btn ${notesOpen ? 'is-active' : ''}`}
              onClick={() => togglePanel('notes')}
              aria-label="Notes orales"
              aria-haspopup="dialog"
              aria-expanded={notesOpen}
              aria-controls="notes-panel"
              title="Notes orales (N)"
            >
              <Icon name="note" />
            </button>
            <button type="button" className="deck-btn hidden sm:inline-flex" onClick={toggleFullscreen} aria-label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'} title="Plein écran (F)">
              <Icon name="expand" />
            </button>
            <button type="button" className="deck-btn hidden sm:inline-flex" onClick={() => window.print()} aria-label="Imprimer ou exporter en PDF" title="Imprimer / PDF (P)">
              <Icon name="printer" />
            </button>
            <button
              ref={helpButtonRef}
              type="button"
              className={`deck-btn hidden sm:inline-flex ${helpOpen ? 'is-active' : ''}`}
              onClick={() => togglePanel('help')}
              aria-label="Raccourcis clavier"
              aria-expanded={helpOpen}
              aria-controls="help-panel"
              title="Raccourcis clavier (?)"
            >
              <Icon name="help" />
            </button>
          </div>
        </footer>

        {helpOpen ? (
          <div
            id="help-panel"
            className="fixed bottom-[64px] right-3 z-40 w-[272px] rounded-lg border border-line bg-white p-4 shadow-[0_20px_44px_-20px_rgba(28,27,24,0.45)]"
            role="dialog"
            aria-modal="false"
            aria-label="Raccourcis clavier"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="kicker text-dim">Raccourcis clavier</span>
              <button ref={helpCloseRef} type="button" className="deck-btn h-8 w-8 min-h-0 min-w-0" onClick={() => setPanel(null)} aria-label="Fermer l’aide">
                <Icon name="close" className="h-[13px] w-[13px]" />
              </button>
            </div>
            <dl className="m-0 mt-2.5 space-y-1.5 text-[11.5px]">
              {[
                ['← → · Espace', 'Naviguer entre les slides'],
                ['Début · Fin', 'Première · dernière slide'],
                ['O ou G', 'Vue d’ensemble'],
                ['N', 'Notes orales'],
                ['F', 'Plein écran'],
                ['P', 'Imprimer / exporter en PDF'],
                ['?', 'Cette aide'],
                ['Échap', 'Fermer panneau ou dialogue'],
              ].map(([keys, label]) => (
                <div key={keys} className="flex items-center justify-between gap-3">
                  <dt>
                    <kbd className="rounded border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-[10px] text-cream">{keys}</kbd>
                  </dt>
                  <dd className="m-0 text-right text-[11px] text-muted">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}

        {notesOpen ? (
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 cursor-default bg-cream/20"
              onClick={() => setPanel(null)}
              aria-label="Fermer les notes orales"
              tabIndex={-1}
            />
            <aside
              id="notes-panel"
              className="fixed inset-y-0 right-0 z-50 flex w-[380px] max-w-[92vw] flex-col border-l border-line bg-white shadow-[-24px_0_50px_-30px_rgba(28,27,24,0.5)]"
              role="dialog"
              aria-modal="true"
              aria-label="Notes orales"
              aria-labelledby="notes-title"
            >
              <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <div className="kicker text-dim">
                    Notes orales · {String(index + 1).padStart(2, '0')} / {TOTAL}
                  </div>
                  <h2 id="notes-title" className="m-0 mt-1.5 text-[15px] font-semibold leading-snug text-cream">{note.title}</h2>
                </div>
                <button ref={notesCloseRef} type="button" className="deck-btn shrink-0" onClick={() => setPanel(null)} aria-label="Fermer les notes orales" title="Fermer (Échap)">
                  <Icon name="close" />
                </button>
              </header>
              <div className="flex-1 overflow-y-auto px-5 py-4">
                <p className="m-0 text-[13px] leading-[1.7] text-muted">{note.text}</p>
                <div className="mt-4 rounded-md border border-line bg-panel-2 px-3 py-2.5 text-[11px] leading-snug text-dim">
                  Les notes suivent la slide courante : ← / → pour changer de slide, N ou Échap pour fermer.
                </div>
              </div>
              <footer className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 font-mono text-[9.5px] text-dim">
                <span>V41 · Maaroufi Rabie</span>
                <span>{String(index + 1).padStart(2, '0')} / {TOTAL}</span>
              </footer>
            </aside>
          </>
        ) : null}

        {overview ? (
          <div
            id="overview-dialog"
            className="fixed inset-0 z-50 flex flex-col bg-[#f4f3f0]/97 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Vue d’ensemble des 10 slides"
          >
            <header className="flex shrink-0 items-center justify-between gap-4 px-4 py-4 sm:px-7">
              <div>
                <div className="kicker text-dim">Vue d’ensemble · {TOTAL} slides</div>
                <h2 className="m-0 mt-1 text-[19px] font-semibold tracking-[-0.02em] text-cream">Cliquez une slide pour l’ouvrir</h2>
              </div>
              <button ref={overviewCloseRef} type="button" className="btn-chrome min-h-[36px] px-3" onClick={() => setPanel(null)} aria-label="Fermer la vue d’ensemble">
                <Icon name="close" className="h-[14px] w-[14px]" />
                Fermer <kbd className="ml-1 font-mono text-[9.5px] text-dim">Échap</kbd>
              </button>
            </header>
            <div className="grid flex-1 grid-cols-1 content-start gap-4 overflow-y-auto px-4 pb-6 sm:grid-cols-2 sm:px-7 lg:grid-cols-5">
              {SLIDES.map((slide, slideIndex) => (
                <OverviewCard
                  key={slide.id}
                  slide={slide}
                  number={slideIndex + 1}
                  active={slideIndex === index}
                  onSelect={() => {
                    goTo(slideIndex);
                    setPanel(null);
                  }}
                />
              ))}
            </div>
          </div>
        ) : null}

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {slideLabel}
        </div>
      </div>

      <div className="print-deck" aria-hidden="true">
        {SLIDES.map((slide) => {
          const Slide = slide.Component;
          return (
            <div className="print-page" key={slide.id}>
              <div className="slide-canvas">
                <DeckMotionContext.Provider value={false}>
                  <Slide />
                </DeckMotionContext.Provider>
              </div>
            </div>
          );
        })}
      </div>
    </LazyMotion>
  );
}
