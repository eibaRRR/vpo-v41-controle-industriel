import React, { useEffect, useRef, useState } from 'react';
import { fmt0 } from '../lib/format.js';

export function Reveal({ children, className = '', delay = 0, y = 8, once = true }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const reduce =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.disconnect();
          } else if (!once) {
            setVisible(false);
          }
        });
      },
      { rootMargin: '-50px 0px -50px 0px', threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [once]);

  return (
    <div
      ref={ref}
      data-reveal=""
      data-visible={visible ? '' : undefined}
      className={className}
      style={{ '--reveal-delay': `${delay}s`, '--reveal-y': `${y}px` }}
    >
      {children}
    </div>
  );
}

export function EnClair({ sentences = [], className = '' }) {
  if (!sentences.length) return null;
  return (
    <div className={`max-w-[860px] rounded-lg border border-line bg-panel-2 px-5 py-4 ${className}`}>
      <p className="m-0 text-[11.5px] font-medium uppercase tracking-[0.08em] text-dim">En clair</p>
      <div className="mt-2 space-y-1.5">
        {sentences.map((sentence) => (
          <p key={sentence} className="m-0 text-[15.5px] leading-[1.7] text-cream">
            {sentence}
          </p>
        ))}
      </div>
    </div>
  );
}

export function SectionHead({ id, plate, kicker, title, sentences = [], children }) {
  return (
    <header className="mb-8 border-t border-line pt-5">
      <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-[12.5px] text-dim">
        <span className="font-mono text-[11.5px] tabular-nums text-muted">{plate}</span>
        <span aria-hidden="true">·</span>
        <span>{kicker}</span>
      </p>
      <h2
        id={id}
        className="m-0 mt-1.5 max-w-[760px] text-[clamp(1.45rem,2.8vw,1.95rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-cream"
      >
        {title}
      </h2>
      <EnClair sentences={sentences} className="mt-5" />
      {children}
    </header>
  );
}

function useInstantCount() {
  const [instant, setInstant] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.matchMedia('print').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const print = window.matchMedia('print');
    let printing = print.matches;
    const sync = () => setInstant(reduce.matches || print.matches || printing);
    const before = () => { printing = true; sync(); };
    const after = () => { printing = false; sync(); };
    sync();
    reduce.addEventListener?.('change', sync);
    print.addEventListener?.('change', sync);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      reduce.removeEventListener?.('change', sync);
      print.removeEventListener?.('change', sync);
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  return instant;
}

export function CountUp({ value, format = fmt0, duration = 0.9, className = '' }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  const [display, setDisplay] = useState(0);
  const instant = useInstantCount();

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '-40px 0px -40px 0px', threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const target = Number(value);
    if (instant || !inView || !Number.isFinite(target)) {
      setDisplay(value);
      return undefined;
    }
    const durationMs = Math.max(0, duration * 1000);
    const started = performance.now();
    let frame = 0;
    setDisplay(0);
    const tick = (now) => {
      const progress = durationMs ? Math.min(1, (now - started) / durationMs) : 1;
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(target * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, instant, value, duration]);

  return (
    <span ref={ref} className={`tnum ${className}`}>
      {format(instant ? value : display)}
    </span>
  );
}

const CHIP_TONES = {
  neutral: 'border-line bg-white text-muted',
  best: 'border-transparent bg-cream text-white',
  fn: 'border-transparent bg-coral-soft text-coral',
  fp: 'border-transparent bg-amber-soft text-amber',
  good: 'border-transparent bg-sage-soft text-sage',
  sky: 'border-transparent bg-sky-soft text-sky',
};

export function Chip({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 text-[11.5px] font-medium leading-[1.5] ${CHIP_TONES[tone] || CHIP_TONES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

const PY_TOKEN = /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"[^"\n]*"|'[^'\n]*')|\b(from|import|def|return|for|in|if|else|elif|assert|with|as|not|and|or|None|True|False|lambda|class|while|raise|try|except|print|display)\b|\b(\d+(?:\.\d+)?)\b/gm;

function highlightPython(code) {
  const parts = [];
  let last = 0;
  let match;
  let key = 0;
  PY_TOKEN.lastIndex = 0;
  while ((match = PY_TOKEN.exec(code)) !== null) {
    if (match.index > last) parts.push(code.slice(last, match.index));
    const [full, comment, string, keyword, number] = match;
    let className = '';
    if (comment) className = 'italic text-dim';
    else if (string) className = 'text-syntax-string';
    else if (keyword) className = 'text-syntax-keyword';
    else if (number) className = 'text-syntax-number';
    parts.push(
      <span key={`t-${key}`} className={className}>
        {full}
      </span>
    );
    key += 1;
    last = match.index + full.length;
  }
  if (last < code.length) parts.push(code.slice(last));
  return parts;
}

export function CodeBlock({ code, title, className = '', compact = false }) {
  return (
    <figure className={`m-0 overflow-hidden rounded-lg border border-line bg-panel-2 ${className}`}>
      {title ? (
        <figcaption className="border-b border-line px-4 py-2 font-mono text-[11.5px] text-dim">{title}</figcaption>
      ) : null}
      <pre
        className={`m-0 overflow-x-auto font-mono leading-[1.7] text-syntax-text ${compact ? 'px-4 py-3 text-[11.5px]' : 'px-4 py-3.5 text-[12px]'}`}
        tabIndex={0}
      >
        <code>{highlightPython(code)}</code>
      </pre>
    </figure>
  );
}

export function Callout({ children, className = '' }) {
  return (
    <div
      className={`mt-5 rounded-lg border border-line bg-panel-2 px-4 py-3.5 text-[13px] leading-[1.65] text-muted [&_strong]:font-semibold [&_strong]:text-cream ${className}`}
    >
      {children}
    </div>
  );
}

export function Segmented({ options, value, onChange, label, size = 'md', className = '' }) {
  const refs = useRef([]);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  // ARIA radio pattern: roving tabindex and arrow keys move the selection.
  const move = (event, index) => {
    let next = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % options.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    else return;
    event.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`inline-flex max-w-full flex-wrap rounded-lg border border-line bg-track p-0.5 ${className}`}
    >
      {options.map((option, index) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => { refs.current[index] = node; }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={index === selectedIndex ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => move(event, index)}
            className={`inline-flex items-center justify-center rounded-md border font-medium transition-colors ${
              size === 'sm' ? 'min-h-7 px-2.5 py-1 text-[11.5px]' : 'min-h-8 px-3 py-1.5 text-[12.5px]'
            } ${
              active
                ? 'border-line-strong bg-white text-cream'
                : 'border-transparent text-muted hover:text-cream'
            }`}
          >
            <span className="whitespace-nowrap">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Range({ min, max, step, value, onChange, label, valueText, accent = 'var(--color-cream)', className = '' }) {
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={valueText}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className={`range ${className}`}
      style={{ '--range-accent': accent }}
    />
  );
}

export function Panel({ children, className = '' }) {
  return <div className={`panel ${className}`}>{children}</div>;
}
