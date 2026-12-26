import React, { useState } from 'react';
import { NOTEBOOK_STEPS } from '../lib/content.js';
import { CodeBlock, Panel, Reveal } from './ui.jsx';

export default function NotebookSection() {
  const [active, setActive] = useState(0);
  const [revealed, setRevealed] = useState(() => new Set());
  const step = NOTEBOOK_STEPS[active];
  const isRevealed = revealed.has(step.id);

  const revealCell = () => {
    setRevealed((previous) => new Set(previous).add(step.id));
  };

  const reset = () => setRevealed(new Set());

  const progress = revealed.size / NOTEBOOK_STEPS.length;

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <Reveal className="no-print">
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <p className="m-0 text-[13px] font-semibold text-cream">notebook.ipynb</p>
              <p className="m-0 mt-0.5 text-[12px] text-dim">
                {revealed.size} / {NOTEBOOK_STEPS.length} sorties archivées consultées
              </p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="shrink-0 text-[12px] text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-cream"
            >
              Réinitialiser
            </button>
          </div>
          <div className="h-[3px] bg-line-soft" aria-hidden="true">
            <div
              className="h-full bg-sage transition-[width] duration-300 ease-out"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <ol className="m-0 max-h-[560px] list-none overflow-y-auto p-1.5">
            {NOTEBOOK_STEPS.map((item, index) => {
              const isActive = index === active;
              const done = revealed.has(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setActive(index)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors ${
                      isActive ? 'bg-selected' : 'hover:bg-hover'
                    }`}
                  >
                    <span
                      className={`w-9 shrink-0 font-mono text-[10.5px] ${
                        done ? 'text-sage' : isActive ? 'text-cream' : 'text-dim'
                      }`}
                    >
                      {done ? '✓' : `In [${index + 1}]`}
                    </span>
                    <span
                      className={`min-w-0 flex-1 truncate text-[13px] ${
                        isActive ? 'font-medium text-cream' : 'text-muted'
                      }`}
                    >
                      {item.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="m-0 border-t border-line px-4 py-2.5 text-[12px] text-dim">
            {Math.round(progress * 100)} % des sorties archivées consultées
          </p>
        </Panel>
      </Reveal>

      <Reveal delay={0.05}>
        <Panel className="notebook-panel overflow-hidden">
          <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2.5 sm:px-5">
            <span className={`text-[12.5px] font-medium ${isRevealed ? 'text-sage' : 'text-dim'}`}>
              {isRevealed ? 'Sortie archivée affichée' : 'Sortie archivée non affichée'}
            </span>
            <span className="text-[12px] text-dim">Archive notebook.ipynb · aucune exécution dans le navigateur</span>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={revealCell}
                disabled={isRevealed}
                className="rounded-md bg-cream px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-cream-hover disabled:cursor-default disabled:opacity-40"
              >
                {isRevealed ? 'Sortie affichée' : 'Afficher la sortie archivée'}
              </button>
              <button
                type="button"
                onClick={() => setActive((current) => (current + 1) % NOTEBOOK_STEPS.length)}
                className="rounded-md border border-line-strong bg-white px-3 py-1.5 text-[12px] font-medium text-cream transition-colors hover:bg-hover"
              >
                Cellule suivante →
              </button>
            </div>
          </div>

          <div className="relative">
            {NOTEBOOK_STEPS.map((item, index) => {
              const itemRevealed = revealed.has(item.id);
              return (
                <article
                  key={item.id}
                  className="notebook-cell p-4 sm:p-6"
                  data-active={String(index === active)}
                  aria-label={`Cellule ${index + 1} : ${item.title}`}
                >
                  <p className="m-0 font-mono text-[11.5px] text-dim">In [{index + 1}]</p>
                  <h3 className="m-0 mt-1 text-[clamp(1.15rem,2vw,1.4rem)] font-semibold leading-snug tracking-[-0.015em] text-cream">
                    {item.title}
                  </h3>

                  <div className="mb-5 mt-3 space-y-2.5">
                    {item.text.map((paragraph) => (
                      <p key={paragraph.slice(0, 32)} className="m-0 max-w-[720px] text-[13.5px] leading-[1.7] text-muted">
                        {paragraph}
                      </p>
                    ))}
                  </div>

                  <CodeBlock code={item.code} title={`Cellule ${index + 1} · code archivé`} compact />

                  <div className="mt-5">
                    <p className="m-0 mb-1.5 font-mono text-[11.5px] text-dim">Out [{index + 1}]</p>
                    <div className="min-h-[112px] rounded-lg border border-line bg-panel-2 p-4">
                      <dl
                        className="notebook-output m-0 grid gap-x-8 gap-y-2 sm:grid-cols-2"
                        data-revealed={String(itemRevealed)}
                      >
                        {item.output.map(([label, value]) => (
                          <div
                            key={label}
                            className="flex items-baseline justify-between gap-4 border-b border-line-soft pb-1.5"
                          >
                            <dt className="text-[12px] text-dim">{label}</dt>
                            <dd className="m-0 text-right font-mono text-[12px] font-medium text-cream">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p
                        className="notebook-placeholder m-0 py-6 text-center text-[12.5px] leading-relaxed text-dim"
                        data-revealed={String(itemRevealed)}
                      >
                        Aucun code Python n’est exécuté dans cette page. Cliquez sur « Afficher la sortie archivée » pour
                        consulter le résultat enregistré lors de l’exécution du notebook.
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </Panel>
      </Reveal>
    </div>
  );
}
