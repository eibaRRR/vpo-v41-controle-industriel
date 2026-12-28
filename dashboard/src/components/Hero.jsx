import React from 'react';
import { caseAssets } from '../lib/assets.js';
import { fmt0, fmt2, fmt3, fmt4, fmtPct } from '../lib/format.js';
import { RUN_LENGTH } from '../lib/replay.js';
import { CountUp, EnClair } from './ui.jsx';

function ratioLabel(value) {
  return value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : `×${fmt2(value)}`;
}

export default function Hero({ data, timing }) {
  const metrics = data.metrics || [];
  const row = (score, threshold) => metrics.find((item) => item.score === score && item.threshold_name === threshold) || {};
  const meanP90 = row('B_mean', 'P90');
  const meanP95 = row('B_mean', 'P95');
  const localP95 = row('B_local', 'P95');
  const baseP95 = row('A_baseline', 'P95');

  const meta = data.meta || {};
  const testSize = Number.isFinite(Number(meta.testSize)) ? Number(meta.testSize) : (data.predictions || []).length;
  const normalCount = Number.isFinite(Number(meta.normalCount)) ? Number(meta.normalCount) : 0;
  const anomalyCount = Number.isFinite(Number(meta.anomalyCount)) ? Number(meta.anomalyCount) : 0;

  const cases = data.cases || [];
  const missed = cases.find((item) => item.image_id === 'Anomaly_007.JPG');
  const falseAlarm = cases.find((item) => item.image_id === 'Normal_0811.JPG');
  const missedAssets = caseAssets(data, 'Anomaly_007.JPG');
  const falseAlarmAssets = caseAssets(data, 'Normal_0811.JPG');

  const detection = Number.isFinite(Number(meanP90.FNR)) ? 1 - Number(meanP90.FNR) : undefined;
  const ratio = timing?.ratio;

  const figures = [
    {
      value: testSize,
      format: (v) => fmt0(v),
      label: 'images évaluées',
      detail: `${fmt0(normalCount)} normales · ${fmt0(anomalyCount)} anomalies`,
    },
    {
      value: meanP95.AUROC_image,
      format: (v) => fmt3(v),
      label: 'AUROC · B_mean',
      detail: `A ${fmt3(baseP95.AUROC_image)} · B_local ${fmt3(localP95.AUROC_image)}`,
    },
    {
      value: detection,
      format: (v) => fmtPct(v, 0),
      label: 'de défauts détectés',
      detail: `B_mean P90 · ${fmtPct(meanP90.FPR, 0)} de fausses alertes`,
    },
    {
      value: ratio,
      format: ratioLabel,
      label: 'plus lourd à calculer',
      detail: `B ${fmt2(timing?.chainB)} ms · A ${fmt2(timing?.chainA)} ms par image`,
    },
  ];

  return (
    <div className="pt-12 md:pt-16">
      <p className="m-0 text-[13px] text-dim">V41 · Contrôle industriel · VisA candle · Décembre 2026</p>

      <h1 className="m-0 mt-3 max-w-[720px] text-[clamp(2.2rem,5.2vw,3.6rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-cream">
        L’anomalie presque normale.
      </h1>

      <p className="m-0 mt-5 max-w-[620px] text-[16px] leading-[1.65] text-muted">
        Trois méthodes pour noter une bougie, quatre seuils de vigilance, et un constat : le défaut le plus difficile à
        voir est souvent celui qui ressemble le plus au reste.
      </p>

      <EnClair
        className="mt-5"
        sentences={[
          '1 100 images de bougies ont servi à comparer trois méthodes de détection, avec un protocole figé avant le test.',
          'La moyenne des régions reconnaît le mieux les défauts, tandis que le score local déclenche moins de fausses alertes.',
          'Le bon choix dépend surtout de la fréquence des défauts et du coût d’un défaut manqué.',
        ]}
      />

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <a
          href="#data"
          className="rounded-md bg-cream px-4 py-2 text-[13px] font-medium text-white no-underline transition-colors hover:bg-cream-hover"
        >
          Explorer les données
        </a>
        <a
          href="#process"
          className="rounded-md border border-line-strong bg-white px-4 py-2 text-[13px] font-medium text-cream no-underline transition-colors hover:bg-hover"
        >
          Voir la démarche
        </a>
        <a href="#replay" className="link-underline inline-flex min-h-7 items-center text-[13px] font-medium text-muted">
          Lancer le rejeu {fmt0(RUN_LENGTH)}
        </a>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2">
        <figure className="m-0 overflow-hidden rounded-lg border border-line bg-white">
          <div className="relative bg-track">
            <img
              src={missedAssets.image}
              alt="Bougies de thé VisA : un défaut sombre sur la mèche de la bougie en haut à gauche"
              width={1284}
              height={1168}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="block aspect-[1284/1168] w-full object-cover"
            />
            {missedAssets.mask ? (
              <img
                src={missedAssets.mask}
                alt="Masque d’annotation du défaut sur la bougie en haut à gauche"
                width={1284}
                height={1168}
                loading="eager"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            ) : null}
          </div>
          <figcaption className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-t border-line px-3.5 py-2.5 text-[12px]">
            <span className="font-medium text-coral">Défaut manqué</span>
            <span className="font-mono text-cream">Anomaly_007</span>
            <span className="ml-auto font-mono text-dim">
              Bₗ {fmt4(missed?.value)} &lt; seuil {fmt4(missed?.threshold)}
            </span>
          </figcaption>
        </figure>

        <figure className="m-0 overflow-hidden rounded-lg border border-line bg-white">
          <div className="relative bg-track">
            <img
              src={falseAlarmAssets.image}
              alt="Bougies de thé VisA sans défaut : reflets et ombres autour des mèches"
              width={1284}
              height={1168}
              loading="lazy"
              decoding="async"
              className="block aspect-[1284/1168] w-full object-cover"
            />
          </div>
          <figcaption className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-t border-line px-3.5 py-2.5 text-[12px]">
            <span className="font-medium text-amber">Fausse alerte</span>
            <span className="font-mono text-cream">Normal_0811</span>
            <span className="ml-auto font-mono text-dim">
              Bₗ {fmt4(falseAlarm?.value)} ≥ {fmt4(falseAlarm?.threshold)}
            </span>
          </figcaption>
        </figure>
      </div>

      <dl className="m-0 mt-10 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-line pt-6 md:grid-cols-4">
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt className="text-[12.5px] text-dim">{figure.label}</dt>
            <dd className="m-0 mt-1 text-[clamp(1.7rem,3vw,2.2rem)] font-semibold leading-none tracking-[-0.025em] text-cream">
              <CountUp value={figure.value} format={figure.format} />
            </dd>
            <dd className="m-0 mt-1.5 text-[12px] leading-snug text-dim">{figure.detail}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
