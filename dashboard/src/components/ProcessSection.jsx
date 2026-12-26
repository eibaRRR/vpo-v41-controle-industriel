import React, { useEffect, useState } from 'react';
import { PROCESS_STEPS } from '../lib/content.js';
import { CodeBlock, Panel, Reveal } from './ui.jsx';

export default function ProcessSection() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    if (!auto) return undefined;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % PROCESS_STEPS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [auto]);

  const select = (index) => {
    setActive(index);
    setAuto(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      <Reveal className="no-print lg:sticky lg:top-20 lg:self-start">
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-[12.5px] text-dim">{PROCESS_STEPS.length} étapes</span>
          <button
            type="button"
            onClick={() => setAuto((value) => !value)}
            aria-pressed={auto}
            className="text-[12.5px] text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-cream"
          >
            {auto ? 'Arrêter' : 'Défilement auto'}
          </button>
        </div>
        <ol className="m-0 flex list-none gap-1 overflow-x-auto p-0 pb-2 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
          {PROCESS_STEPS.map((item, index) => {
            const isActive = index === active;
            return (
              <li key={item.id} className="shrink-0 lg:shrink">
                <button
                  type="button"
                  onClick={() => select(index)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`flex w-full items-baseline gap-3 whitespace-nowrap rounded-md px-2.5 py-2 text-left transition-colors lg:whitespace-normal ${
                    isActive ? 'bg-selected' : 'hover:bg-hover'
                  }`}
                >
                  <span className={`font-mono text-[11px] tabular-nums ${isActive ? 'text-cream' : 'text-dim'}`}>
                    {item.plate}
                  </span>
                  <span className={`text-[13px] ${isActive ? 'font-medium text-cream' : 'text-muted'}`}>
                    {item.kicker}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </Reveal>

      <Reveal delay={0.05}>
        <Panel className="process-panel p-5 sm:p-7">
          {PROCESS_STEPS.map((step, index) => {
            const isActive = index === active;
            return (
              <article
                key={step.id}
                className="process-step"
                data-active={String(isActive)}
                aria-label={`Étape ${index + 1} : ${step.kicker}`}
              >
                <p className="m-0 text-[12.5px] text-dim">
                  Étape {index + 1} sur {PROCESS_STEPS.length} · {step.kicker}
                </p>
                <h3 className="m-0 mt-1.5 max-w-[680px] text-[clamp(1.25rem,2.2vw,1.5rem)] font-semibold leading-snug tracking-[-0.015em] text-cream">
                  {step.title}
                </h3>
                <p className="m-0 mt-3 max-w-[680px] text-[14px] leading-[1.7] text-muted">{step.desc}</p>

                <dl className="m-0 mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-4 sm:grid-cols-4">
                  {step.facts.map(([value, label]) => (
                    <div key={label}>
                      <dt className="text-[11.5px] leading-snug text-dim">{label}</dt>
                      <dd className="m-0 mt-1 text-[19px] font-semibold leading-tight tracking-[-0.01em] text-cream">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-5">
                  <CodeBlock code={step.code} title={step.codeTitle} />
                </div>

                <p className="m-0 mt-4 text-[12px] leading-relaxed text-dim">
                  <span className="text-muted">Fichiers</span>{' '}
                  <span className="font-mono">{step.artifacts.join(' · ')}</span>
                </p>

                <div className="no-print mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
                  <button
                    type="button"
                    onClick={() => select((active + PROCESS_STEPS.length - 1) % PROCESS_STEPS.length)}
                    className="rounded-md border border-line-strong bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-cream transition-colors hover:bg-hover"
                  >
                    ← Précédente
                  </button>
                  <span className="font-mono text-[11.5px] text-dim">
                    {step.plate} / {String(PROCESS_STEPS.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => select((active + 1) % PROCESS_STEPS.length)}
                    className="rounded-md bg-cream px-3.5 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-cream-hover"
                  >
                    Étape suivante →
                  </button>
                </div>
              </article>
            );
          })}
        </Panel>
      </Reveal>
    </div>
  );
}
