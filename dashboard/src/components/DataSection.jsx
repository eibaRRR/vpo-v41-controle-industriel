import React, { useMemo, useState } from 'react';
import { pilotAsset } from '../lib/assets.js';
import { fmt0, fmt1, fmt2, fmt4, fmtPct, fmtSigned } from '../lib/format.js';
import { METHOD_KEYS } from '../lib/replay.js';
import { METHODS, REFERENCE_THRESHOLD } from '../lib/showcase.js';
import { Panel, Reveal, Segmented } from './ui.jsx';

function SplitBar({ parts }) {
  return (
    <div className="flex h-9 w-full overflow-hidden rounded-md border border-line">
      {parts.map((part) => (
        <div
          key={part.label}
          className="flex min-w-0 items-center justify-center overflow-hidden px-2 transition-[width] duration-500 ease-out"
          style={{ backgroundColor: part.bg, width: `${part.pct}%` }}
          title={`${part.label} · ${fmt0(part.value)}`}
        >
          <span className="truncate text-[12px] font-medium" style={{ color: part.fg }}>
            {part.short}
          </span>
        </div>
      ))}
    </div>
  );
}

function SplitFlow({ splits = {}, seed }) {
  const learning = Number(splits.learning) || 0;
  const validation = Number(splits.validation) || 0;
  const officialTrain = Number(splits.officialTrain) || learning + validation;
  const testNormal = Number(splits.testNormal) || 0;
  const testAnomaly = Number(splits.testAnomaly) || 0;
  const officialTest = Number(splits.officialTest) || testNormal + testAnomaly;
  const share = (value, total) => (total > 0 ? (value / total) * 100 : 0);

  const groups = [
    {
      title: 'Train officiel',
      total: officialTrain,
      note: 'uniquement des normales',
      parts: [
        {
          label: 'Banques de références',
          short: `${fmt0(learning)} · banques`,
          value: learning,
          pct: share(learning, officialTrain),
          bg: 'var(--color-sky-soft)',
          fg: 'var(--color-sky)',
        },
        {
          label: 'Validation',
          short: `${fmt0(validation)} · validation`,
          value: validation,
          pct: share(validation, officialTrain),
          bg: 'var(--color-sage-soft)',
          fg: 'var(--color-sage)',
        },
      ],
      caption: `${fmtPct(share(learning, officialTrain) / 100, 0)} pour les banques A et B, ${fmtPct(
        share(validation, officialTrain) / 100,
        0
      )} pour calibrer les seuils. Tirage PCG64, graine ${seed ?? '—'}, sans remise.`,
    },
    {
      title: 'Test officiel',
      total: officialTest,
      note: 'scellé jusqu’à l’évaluation',
      parts: [
        {
          label: 'Normales de test',
          short: `${fmt0(testNormal)} · normales`,
          value: testNormal,
          pct: share(testNormal, officialTest),
          bg: 'var(--color-sage-soft)',
          fg: 'var(--color-sage)',
        },
        {
          label: 'Anomalies de test',
          short: `${fmt0(testAnomaly)} · anomalies`,
          value: testAnomaly,
          pct: share(testAnomaly, officialTest),
          bg: 'var(--color-coral-soft)',
          fg: 'var(--color-coral)',
        },
      ],
      caption: `Test équilibré ${fmtPct(share(testNormal, officialTest) / 100, 0)} / ${fmtPct(
        share(testAnomaly, officialTest) / 100,
        0
      )} : pratique pour comparer les méthodes, mais la précision observée n’est pas transposable telle quelle en usine.`,
    },
  ];

  return (
    <div className="space-y-5">
      {groups.map((split) => (
        <div key={split.title}>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <div className="flex items-baseline gap-2">
              <h4 className="m-0 text-[13.5px] font-semibold text-cream">{split.title}</h4>
              <span className="text-[12.5px] tabular-nums text-muted">{fmt0(split.total)} images</span>
            </div>
            <span className="text-[12px] text-dim">{split.note}</span>
          </div>
          <SplitBar parts={split.parts} />
          <p className="m-0 mt-2 text-[12.5px] leading-relaxed text-muted">{split.caption}</p>
        </div>
      ))}
      <p className="m-0 border-t border-line-soft pt-4 text-[12.5px] leading-relaxed text-muted">
        <span className="font-medium text-cream">Échange préventif avant gel.</span>{' '}
        <span className="font-mono text-[12px] text-cream">Normal_0130</span> → banques,{' '}
        <span className="font-mono text-[12px] text-cream">Normal_0929</span> → validation : deux prises quasi identiques
        réparties de part et d’autre, séparées avant de figer les seuils.
      </p>
    </div>
  );
}

function NearAudit({ near, totalImages }) {
  const close = Array.isArray(near.close) ? near.close : [];
  const closeLabel = `${fmt0(close.length)} paire${close.length > 1 ? 's' : ''} proche${close.length > 1 ? 's' : ''}`;
  const closeVerb = close.length > 1 ? 'traversent' : 'traverse';
  return (
    <div className="flex h-full flex-col">
      <dl className="m-0 grid grid-cols-2 gap-4">
        <div className="border-b border-line pb-3">
          <dd className="m-0 text-[26px] font-semibold leading-none tracking-[-0.02em] text-cream">{fmt0(near.candidates)}</dd>
          <dt className="mt-1.5 text-[12px] leading-snug text-dim">paires pHash candidates</dt>
        </div>
        <div className="border-b border-line pb-3">
          <dd className="m-0 text-[26px] font-semibold leading-none tracking-[-0.02em] text-cream">{fmt0(near.cross)}</dd>
          <dt className="mt-1.5 text-[12px] leading-snug text-dim">paires inter-lots</dt>
        </div>
      </dl>
      <p className="m-0 mt-3.5 text-[12.5px] leading-relaxed text-muted">
        Audit perceptuel sur les {fmt0(totalImages)} images : pHash DCT 32 × 32, 63 coefficients, distance de Hamming ≤ 4.
        Après le gel, {closeLabel} {closeVerb} encore la frontière du test officiel ; elles sont documentées, sans exclusion.
      </p>
      <ul className="m-0 mt-3 list-none p-0">
        {close.map((pair) => (
          <li
            key={`${pair.left}-${pair.right}`}
            className="flex items-center justify-between gap-3 border-b border-line-soft py-1.5 last:border-b-0"
          >
            <span className="font-mono text-[12px] text-cream">
              {pair.left.replace('Normal_', '').replace('.JPG', '')} ↔ {pair.right.replace('Normal_', '').replace('.JPG', '')}
            </span>
            <span className="font-mono text-[12px] text-amber">RMSE {fmt2(pair.rmse)}</span>
          </li>
        ))}
      </ul>
      <p className="m-0 mt-auto pt-4 font-mono text-[11px] leading-relaxed text-dim">
        splits_manifest.csv · near_all.csv · hashes_all.csv
      </p>
    </div>
  );
}

function PilotLab({ data }) {
  const pilot = Array.isArray(data.pilot) ? data.pilot : [];
  const ids = useMemo(() => [...new Set(pilot.map((row) => row.image_id))], [pilot]);
  const [imageId, setImageId] = useState(ids[0] || '');
  const [variant, setVariant] = useState('original');
  const metrics = data.metrics || [];
  const referenceName = data.meta?.referenceThreshold || REFERENCE_THRESHOLD;
  const defect = data.pilotDefect || {
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    cx: 0.5,
    cy: 0.5,
    imageSize: 1,
    rgb: [],
  };
  const centreX = Number.isFinite(defect.cx) ? defect.cx : defect.x + (defect.width - 1) / 2;
  const centreY = Number.isFinite(defect.cy) ? defect.cy : defect.y + (defect.height - 1) / 2;
  const pct = (value) => `${(value / defect.imageSize) * 100}%`;

  const thresholds = useMemo(() => {
    const result = {};
    METHOD_KEYS.forEach((key) => {
      const row = metrics.find((item) => item.score === key && item.threshold_name === referenceName);
      result[key] = row?.threshold_value ?? 0;
    });
    return result;
  }, [metrics, referenceName]);

  const scales = useMemo(() => {
    const result = {};
    METHOD_KEYS.forEach((key) => {
      const max = Math.max(0.0001, ...pilot.map((row) => Number(row[key]) || 0));
      result[key] = max * 1.12;
    });
    return result;
  }, [pilot]);

  const original = pilot.find((row) => row.image_id === imageId && row.type === 'original') || {};
  const current = pilot.find((row) => row.image_id === imageId && row.type === variant) || original;
  const isCopy = variant === 'copie';
  const source = pilotAsset(data, imageId, variant);
  const currentIndex = ids.indexOf(imageId);

  if (!ids.length) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div>
        <div className="relative mx-auto max-w-[260px] overflow-hidden rounded-lg border border-line bg-track">
          <img
            key={`${imageId}-${variant}`}
            src={source}
            alt={`Bougie normale ${imageId}, ${
              isCopy
                ? `copie avec une tache synthétique sombre de ${defect.width} pixels`
                : 'image originale'
            }`}
            width={224}
            height={224}
            loading="lazy"
            decoding="async"
            className="step-enter block aspect-square w-full object-cover"
          />
          {isCopy ? (
            <span
              className="pointer-events-none absolute rounded-full border-2 border-dashed border-amber"
              style={{
                left: pct(defect.x),
                top: pct(defect.y),
                width: pct(defect.width),
                height: pct(defect.height),
              }}
              aria-hidden="true"
            />
          ) : null}
        </div>
        <p className="m-0 mt-2 text-center font-mono text-[11.5px] text-dim">
          {imageId.replace('.JPG', '')} · {isCopy ? 'copie + tache' : 'originale'}
        </p>
        <div className="mx-auto mt-3 max-w-[260px]">
          <Segmented
            label="Version de l’image pilote"
            value={variant}
            onChange={setVariant}
            options={[
              { value: 'original', label: 'Originale' },
              { value: 'copie', label: 'Copie + tache' },
            ]}
            className="flex w-full justify-center"
          />
          <div className="mt-3 flex justify-center gap-1.5">
            {ids.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setImageId(id)}
                aria-pressed={id === imageId}
                className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                  id === imageId
                    ? 'border-cream bg-cream text-white'
                    : 'border-line bg-white text-muted hover:border-line-strong hover:text-cream'
                }`}
              >
                {id.replace('Normal_', '').replace('.JPG', '')}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-center">
        <p className="m-0 mb-3 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-dim">
          <span>
            centre ({fmt1(centreX)} ; {fmt1(centreY)}) px
          </span>
          <span>
            ellipse {defect.width} × {defect.height} px
          </span>
          <span>RVB ({defect.rgb.join(', ')})</span>
          <span>
            {currentIndex + 1} / {ids.length}
          </span>
          <span>niveaux de gris {fmt2(current.gris)}</span>
        </p>

        <div className="space-y-2.5">
          {METHOD_KEYS.map((key) => {
            const meta = METHODS[key];
            const value = Number(current[key]) || 0;
            const base = Number(original[key]) || 0;
            const delta = value - base;
            const scale = scales[key];
            const width = Math.min(100, (value / scale) * 100);
            const thresholdPct = Math.min(100, (thresholds[key] / scale) * 100);
            const basePct = Math.min(100, (base / scale) * 100);
            return (
              <div key={key} className="rounded-lg border border-line bg-white px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="font-mono text-[11.5px] font-semibold" style={{ color: meta.color }}>
                    {meta.code}
                  </span>
                  <span className="text-[13px] font-medium text-cream">{meta.name}</span>
                  <span className="ml-auto font-mono text-[11.5px] text-dim">seuil {referenceName} {fmt4(thresholds[key])}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <strong className="font-mono text-[18px] font-semibold leading-none text-cream">{fmt4(value)}</strong>
                  {isCopy ? (
                    <span
                      className={`font-mono text-[11.5px] ${
                        Math.abs(delta) < 0.002 ? 'text-dim' : delta > 0 ? 'text-coral' : 'text-sage'
                      }`}
                    >
                      {fmtSigned(delta, 4)} vs originale
                    </span>
                  ) : null}
                </div>
                <div
                  className="relative mt-3 h-1.5 rounded-full bg-selected"
                  role="img"
                  aria-label={`${meta.code} : score ${fmt4(value)}, seuil ${fmt4(thresholds[key])}`}
                >
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-out"
                    style={{ backgroundColor: meta.color, width: `${Math.max(2, width)}%` }}
                  />
                  {isCopy ? (
                    <span
                      className="absolute -top-1 h-3.5 w-[2px] -translate-x-1/2 bg-dim"
                      style={{ left: `${basePct}%` }}
                      title={`Score original ${fmt4(base)}`}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span
                    className="absolute -top-1 h-3.5 w-[2px] -translate-x-1/2 bg-cream"
                    style={{ left: `${thresholdPct}%` }}
                    title={`Seuil ${referenceName} ${fmt4(thresholds[key])}`}
                    aria-hidden="true"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <p className="m-0 mt-4 text-[12.5px] leading-relaxed text-muted">
          Sur la copie, <strong className="font-medium text-cream">B_local bondit</strong> car la tache locale crée un écart
          net sur quelques sites ; <strong className="font-medium text-cream">A_baseline ne bouge presque pas</strong>, ses
          histogrammes et sa texture moyenne diluant {defect.width} pixels dans {defect.imageSize} × {defect.imageSize}. B_mean,
          moyenne sur 784 sites, reste lui aussi sous son seuil {referenceName}. Repère gris : score original ; repère sombre : seuil {referenceName}.
        </p>
      </div>
    </div>
  );
}

export default function DataSection({ data }) {
  const near = data.near || { candidates: 0, cross: 0, close: [] };
  const splits = data.splits || {};
  const pilot = Array.isArray(data.pilot) ? data.pilot : [];
  const pilotCount = new Set(pilot.map((row) => row.image_id)).size;
  const defectWidth = data.pilotDefect?.width ?? 0;
  const totalImages = (Number(splits.officialTrain) || 0) + (Number(splits.officialTest) || 0);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <Reveal>
          <Panel className="h-full p-5 sm:p-6">
            <header className="mb-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-cream">
                Un tirage, deux échanges, aucun regard sur le test.
              </h3>
              <span className="font-mono text-[11.5px] text-dim">PCG64 · graine {data.meta?.seed ?? '—'}</span>
            </header>
            <SplitFlow splits={splits} seed={data.meta?.seed} />
          </Panel>
        </Reveal>
        <Reveal delay={0.06}>
          <Panel className="h-full p-5 sm:p-6">
            <header className="mb-4">
              <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-cream">Audit perceptuel</h3>
              <p className="m-0 mt-1 text-[12.5px] text-dim">Ce que le hasard ne voit pas.</p>
            </header>
            <NearAudit near={near} totalImages={totalImages} />
          </Panel>
        </Reveal>
      </div>

      <Reveal>
        <Panel className="p-5 sm:p-6">
          <header className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <div>
              <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-cream">
                {fmt0(pilotCount)} normales, une tache de {fmt0(defectWidth)} pixels.
              </h3>
              <p className="m-0 mt-1 text-[12.5px] text-dim">Pilote de validation</p>
            </div>
            <p className="m-0 max-w-[420px] text-[12.5px] leading-relaxed text-muted">
              Avant de calibrer quoi que ce soit, une tache sombre est ajoutée sur une copie. Cliquez sur une image et
              comparez l’originale à la copie.
            </p>
          </header>
          <PilotLab data={data} />
        </Panel>
      </Reveal>
    </div>
  );
}
