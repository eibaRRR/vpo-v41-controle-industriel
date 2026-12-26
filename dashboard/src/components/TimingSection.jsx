import React, { useMemo } from 'react';
import { fmt0, fmt2, fmt3 } from '../lib/format.js';
import { buildTimingShowcase } from '../lib/showcase.js';
import { Callout, CountUp, Panel, Reveal } from './ui.jsx';

const PHASE_COLORS = {
  A_extraction: 'var(--color-sky)',
  A_score: 'color-mix(in srgb, var(--color-sky) 62%, white)',
  B_extraction: 'var(--color-coral)',
  B_score_et_ablation: 'var(--color-sage)',
};

function formatBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Gio`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Mio`;
  if (bytes >= 1024) return `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Kio`;
  return `${fmt0(bytes)} octets`;
}

export default function TimingSection({ data, timing }) {
  const showcase = useMemo(() => timing ?? buildTimingShowcase(data), [timing, data]);
  const resources = Array.isArray(data.resources) ? data.resources[0] : null;
  const referenceName = data.meta?.referenceThreshold || 'P95';
  const reference = (key) =>
    (data.metrics || []).find((row) => row.score === key && row.threshold_name === referenceName) || {};
  const baseP95 = reference('A_baseline');
  const meanP95 = reference('B_mean');
  const { phases, chainA, chainB, ratio } = showcase;
  const phase = (name) => phases.find((item) => item.phase === name);
  const maxP90 = Math.max(1, ...phases.map((item) => item.p90));
  const ratioLabel = Number.isFinite(ratio) ? `×${fmt2(ratio)}` : '—';
  const chainAPct = chainB > 0 ? Math.min(100, (chainA / chainB) * 100) : 0;
  const learningCount = Number(data.splits?.learning);
  const featureCountA =
    resources?.A_bytes && Number.isFinite(learningCount) && learningCount > 0
      ? Math.round(resources.A_bytes / (4 * learningCount))
      : null;
  const evaluateStart = resources?.start ? new Date(resources.start) : null;
  const startLabel =
    evaluateStart && !Number.isNaN(evaluateStart.getTime())
      ? new Intl.DateTimeFormat('fr-FR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'UTC',
        }).format(evaluateStart) + ' UTC'
      : '—';

  return (
    <div className="space-y-5">
      <Reveal>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <Panel className="p-5 sm:p-6">
            <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-cream">Quatre phases, deux chaînes.</h3>
                <p className="m-0 mt-1 text-[12.5px] text-dim">Par image · millisecondes</p>
              </div>
              <div className="flex items-center gap-4 text-[12px] text-dim">
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2 w-4 rounded-sm bg-line-strong" aria-hidden="true" /> P90
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2 w-4 rounded-sm bg-cream" aria-hidden="true" /> médiane
                </span>
              </div>
            </header>

            <ul className="m-0 list-none space-y-4 p-0">
              {phases.map((item) => {
                const color = PHASE_COLORS[item.phase] || 'var(--color-sky)';
                return (
                  <li key={item.phase}>
                    <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span className="text-[13px] font-medium text-cream">{item.label}</span>
                      <span className="font-mono text-[11px] text-dim">
                        <strong className="font-medium text-cream">{fmt2(item.median)} ms</strong>
                        <span className="mx-1.5">·</span>P90 {fmt2(item.p90)} ms
                      </span>
                    </div>
                    <div className="relative h-2 overflow-hidden rounded-full bg-line-soft" aria-hidden="true">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full opacity-25"
                        style={{ backgroundColor: color, width: `${Math.max(2, (item.p90 / maxP90) * 100)}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{ backgroundColor: color, width: `${Math.max(1.5, (item.median / maxP90) * 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="m-0 mt-5 text-[12px] leading-relaxed text-dim">
              Médiane et 90e percentile après cinq échauffements, extraction des caractéristiques jusqu’au score final, hors
              lecture disque et redimensionnement. B_local et B_mean partagent exactement la même extraction.
            </p>
          </Panel>

          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <article className="rounded-lg border border-line bg-white p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[12px] text-dim">Chaîne A · texture classique</span>
                  <span className="font-mono text-[11px] text-dim">{phases.filter((item) => item.phase.startsWith('A_')).length} phases</span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <strong className="text-[32px] font-semibold leading-none tracking-[-0.025em] text-cream">
                    <CountUp value={chainA} format={(value) => fmt2(value)} />
                  </strong>
                  <span className="font-mono text-[11.5px] text-dim">ms / image</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-selected" aria-hidden="true">
                  <div className="h-full rounded-full bg-sky" style={{ width: `${chainAPct}%` }} />
                </div>
                <p className="m-0 mt-2.5 text-[12.5px] leading-relaxed text-muted">
                  Extraction {fmt2(phase('A_extraction')?.median)} ms + score {fmt2(phase('A_score')?.median)} ms.
                </p>
              </article>

              <article className="rounded-lg border border-line bg-white p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[12px] text-dim">Chaîne B · score par régions</span>
                  <span className="font-mono text-[11px] text-dim">{phases.filter((item) => item.phase.startsWith('B_')).length} phases</span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <strong className="text-[32px] font-semibold leading-none tracking-[-0.025em] text-cream">
                    <CountUp value={chainB} format={(value) => fmt2(value)} />
                  </strong>
                  <span className="font-mono text-[11.5px] text-dim">ms / image</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-selected" aria-hidden="true">
                  <div className="h-full rounded-full bg-coral" style={{ width: '100%' }} />
                </div>
                <p className="m-0 mt-2.5 text-[12.5px] leading-relaxed text-muted">
                  Extraction {fmt2(phase('B_extraction')?.median)} ms + score et ablation {fmt2(phase('B_score_et_ablation')?.median)} ms.
                </p>
              </article>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-panel-2 px-5 py-4">
              <div>
                <span className="block text-[12px] text-dim">Rapport B / A</span>
                <span className="mt-1 block text-[12.5px] leading-relaxed text-muted">
                  B_mean coûte plus cher : {fmt2(chainB)} ms par image sur ce processeur, extraction et score compris.
                </span>
              </div>
              <strong className="shrink-0 text-[30px] font-semibold leading-none tracking-[-0.025em] text-cream">
                {ratioLabel}
              </strong>
            </div>
          </div>
        </div>
      </Reveal>

      <Reveal>
        <Panel className="p-5 sm:p-6">
          <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-cream">Une machine claire, des poids gelés.</h3>
              <p className="m-0 mt-1 text-[12.5px] text-dim">Ressources et provenance</p>
            </div>
            <span className="rounded-md border border-line px-2.5 py-1 text-[11.5px] text-dim">
              Évaluation unique · {startLabel}
            </span>
          </header>

          {resources ? (
            <dl className="m-0 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              <div className="bg-white px-4 py-3.5">
                <dt className="text-[11.5px] text-dim">Processeur</dt>
                <dd className="m-0 mt-1 text-[13.5px] font-medium text-cream">{resources.cpu}</dd>
                <span className="mt-0.5 block text-[11.5px] text-muted">{fmt0(resources.threads)} threads · CPU seul, sans GPU</span>
              </div>
              <div className="bg-white px-4 py-3.5">
                <dt className="text-[11.5px] text-dim">Mémoire</dt>
                <dd className="m-0 mt-1 text-[13.5px] font-medium text-cream">{formatBytes(resources.ram_bytes)} de RAM</dd>
                <span className="mt-0.5 block text-[11.5px] text-muted">RSS après évaluation {formatBytes(resources.rss_after_bytes)}</span>
              </div>
              <div className="bg-white px-4 py-3.5">
                <dt className="text-[11.5px] text-dim">Banque A</dt>
                <dd className="m-0 mt-1 text-[13.5px] font-medium text-cream">{formatBytes(resources.A_bytes)}</dd>
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  {Number.isFinite(learningCount) && featureCountA
                    ? `${fmt0(learningCount)} × ${fmt0(featureCountA)} valeurs float32`
                    : 'valeurs float32'}{' '}
                  · {fmt0(resources.A_bytes)} octets
                </span>
              </div>
              <div className="bg-white px-4 py-3.5">
                <dt className="text-[11.5px] text-dim">Banque B</dt>
                <dd className="m-0 mt-1 text-[13.5px] font-medium text-cream">{formatBytes(resources.B_bytes)}</dd>
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  valeurs float32 · {fmt0(resources.B_bytes)} octets
                </span>
              </div>
            </dl>
          ) : null}

          <Callout>
            <strong>Le prix de la qualité.</strong> {ratioLabel} plus de calcul que la texture classique, pour un AUROC qui
            passe de {fmt3(baseP95.AUROC_image)} à {fmt3(meanP95.AUROC_image)} et un AP de {fmt3(baseP95.AP_image)} à{' '}
            {fmt3(meanP95.AP_image)}.
            {resources ? ` La banque B tient dans ${formatBytes(resources.B_bytes)} : aucun GPU n’est nécessaire.` : ''} En
            revanche, ResNet-18 est préentraîné sur ImageNet-1K, un recouvrement de catégories ou d’images reste possible ; le
            protocole ne le mesure pas.
          </Callout>
        </Panel>
      </Reveal>
    </div>
  );
}
