import React, { useMemo, useState } from 'react';
import { fmt0, fmt1, fmt3, fmt4, fmtPct } from '../lib/format.js';
import { METHOD_KEYS } from '../lib/replay.js';
import {
  METHODS,
  REFERENCE_THRESHOLD,
  THRESHOLD_LABELS,
  buildCurves,
  buildLandscape,
  buildLeaderboard,
  evaluateThreshold,
  thresholdRows,
} from '../lib/showcase.js';
import { CountUp, Panel, Range, Reveal, Segmented } from './ui.jsx';

const TILES = [
  { key: 'TP', label: 'Vrais positifs', hint: 'défaut · alerte', color: 'var(--color-sage)' },
  { key: 'FN', label: 'Faux négatifs', hint: 'défaut manqué', color: 'var(--color-coral)' },
  { key: 'FP', label: 'Fausses alertes', hint: 'normal · alerte', color: 'var(--color-amber)' },
  { key: 'TN', label: 'Vrais négatifs', hint: 'normal · accepté', color: 'var(--color-cream)' },
];

function CurveChart({ title, subtitle, curves, pointsKey, xKey, yKey, xLabel, yLabel, diagonal, activeKey, livePoint, shown, referenceName }) {
  const W = 340;
  const H = 252;
  const L = 42;
  const R = 14;
  const T = 16;
  const B = 38;
  const px = (value) => L + Math.max(0, Math.min(1, value)) * (W - L - R);
  const py = (value) => T + (1 - Math.max(0, Math.min(1, value))) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const pathFor = (points) => points.map((point, index) => `${index === 0 ? 'M' : 'L'}${px(point[xKey]).toFixed(2)},${py(point[yKey]).toFixed(2)}`).join(' ');

  return (
    <figure className="m-0 overflow-hidden rounded-lg border border-line bg-white">
      <figcaption className="border-b border-line px-4 py-2.5">
        <strong className="block text-[13px] font-semibold text-cream">{title}</strong>
        <span className="text-[12px] text-dim">{subtitle}</span>
      </figcaption>
      <div className="px-2 pb-2 pt-1">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${title} : ${subtitle}`}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={px(tick)} x2={px(tick)} y1={T} y2={H - B} style={{ stroke: 'var(--color-line-soft)' }} strokeWidth="1" />
              <line x1={L} x2={W - R} y1={py(tick)} y2={py(tick)} style={{ stroke: 'var(--color-line-soft)' }} strokeWidth="1" />
              {tick === 0 || tick === 0.5 || tick === 1 ? (
                <>
                  <text x={px(tick)} y={H - B + 15} textAnchor="middle" className="fill-dim font-mono" fontSize="8.5">
                    {fmt1(tick)}
                  </text>
                  <text x={L - 7} y={py(tick) + 3} textAnchor="end" className="fill-dim font-mono" fontSize="8.5">
                    {fmt1(tick)}
                  </text>
                </>
              ) : null}
            </g>
          ))}
          <line
            x1={L}
            x2={W - R}
            y1={H - B}
            y2={T}
            style={{ stroke: 'var(--color-line-strong)' }}
            strokeDasharray="4 5"
            strokeWidth="1"
          />
          {diagonal === 'pr' ? (
            <line
              x1={L}
              x2={W - R}
              y1={py(0.5)}
              y2={py(0.5)}
              style={{ stroke: 'var(--color-line-strong)' }}
              strokeDasharray="4 5"
              strokeWidth="1"
            />
          ) : null}

          {curves.filter((curve) => shown[curve.key]).map((curve) => {
            const isActive = curve.key === activeKey;
            return (
              <path
                key={curve.key}
                d={pathFor(curve[pointsKey])}
                fill="none"
                style={{ stroke: curve.color }}
                strokeWidth={isActive ? 2.2 : 1.4}
                strokeOpacity={isActive ? 1 : 0.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

          {curves.filter((curve) => curve.key === activeKey && shown[curve.key]).map((curve) => (
            <g key={`markers-${curve.key}`}>
              {curve.markers.map((marker) => (
                <circle
                  key={marker.name}
                  cx={px(marker[xKey])}
                  cy={py(marker[yKey])}
                  r={marker.name === referenceName ? 3 : 2.2}
                  style={{
                    fill: marker.name === referenceName ? curve.color : 'var(--color-panel)',
                    stroke: curve.color,
                  }}
                  strokeWidth="1.2"
                  opacity={marker.name === referenceName ? 1 : 0.75}
                >
                  <title>{`${marker.label} · seuil ${fmt4(marker.value)} · ${xLabel} ${fmtPct(marker[xKey], 0)} · ${yLabel} ${fmtPct(marker[yKey], 0)}`}</title>
                </circle>
              ))}
            </g>
          ))}

          {livePoint ? (
            <g>
              <circle
                cx={px(livePoint[xKey])}
                cy={py(livePoint[yKey])}
                r="8"
                fill="none"
                style={{ stroke: 'var(--color-cream)', transition: 'cx 180ms ease, cy 180ms ease' }}
                strokeWidth="1.2"
              />
              <circle
                cx={px(livePoint[xKey])}
                cy={py(livePoint[yKey])}
                r="3.2"
                style={{ fill: 'var(--color-cream)', transition: 'cx 180ms ease, cy 180ms ease' }}
              />
            </g>
          ) : null}

          <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" className="fill-muted font-mono" fontSize="8.5">
            {xLabel}
          </text>
          <text x="10" y={(T + H - B) / 2} textAnchor="middle" transform={`rotate(-90 10 ${(T + H - B) / 2})`} className="fill-muted font-mono" fontSize="8.5">
            {yLabel}
          </text>
        </svg>
      </div>
    </figure>
  );
}

function CurvesPanel({ curves, activeKey, liveEvaluation, testSize, normalCount, anomalyCount, referenceName }) {
  const [shown, setShown] = useState({ A_baseline: true, B_local: true, B_mean: true });
  const toggle = (key) => setShown((previous) => ({ ...previous, [key]: !previous[key] }));
  const rocLive = { fpr: liveEvaluation.fpr, tpr: liveEvaluation.recall };
  const prLive = liveEvaluation.precision === null ? null : { recall: liveEvaluation.recall, precision: liveEvaluation.precision };

  return (
    <Panel className="p-5 sm:p-6">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-cream">Courbes ROC et précision-rappel</h3>
          <p className="m-0 mt-1 text-[12.5px] text-dim">
            Le classement, seuil par seuil, recalculé sur les {fmt0(testSize)} scores figés.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Afficher ou masquer les méthodes">
          {curves.map((curve) => {
            const on = shown[curve.key];
            return (
              <button
                key={curve.key}
                type="button"
                onClick={() => toggle(curve.key)}
                aria-pressed={on}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11.5px] transition-colors ${
                  on ? 'border-line-strong bg-white text-cream' : 'border-line text-dim hover:text-muted'
                }`}
              >
                <i className="h-2 w-2 rounded-full" style={{ background: curve.color, opacity: on ? 1 : 0.35 }} aria-hidden="true" />
                {curve.code}
              </button>
            );
          })}
        </div>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <CurveChart
          title="ROC · sensibilité vs fausses alertes"
          subtitle={`test officiel · ${fmt0(testSize)} images`}
          curves={curves}
          pointsKey="roc"
          xKey="fpr"
          yKey="tpr"
          xLabel="taux de fausses alertes (FPR)"
          yLabel="rappel (TPR)"
          activeKey={activeKey}
          livePoint={rocLive}
          shown={shown}
          referenceName={referenceName}
        />
        <CurveChart
          title="Précision-rappel"
          subtitle={`test ${normalCount === anomalyCount ? 'équilibré ' : ''}${fmt0(normalCount)} / ${fmt0(anomalyCount)}`}
          curves={curves}
          pointsKey="pr"
          xKey="recall"
          yKey="precision"
          xLabel="rappel"
          yLabel="précision"
          diagonal="pr"
          activeKey={activeKey}
          livePoint={prLive}
          shown={shown}
          referenceName={referenceName}
        />
      </div>
      <p className="m-0 mt-3 text-[12px] leading-relaxed text-dim">
        Le point cerclé marque le seuil courant pour la méthode sélectionnée. Les autres points sont les percentiles calibrés.
        La ligne pointillée de la courbe PR marque la précision d’un classifieur aléatoire sur ce test (
        {fmtPct(anomalyCount / (normalCount + anomalyCount || 1), 0)}).
      </p>
    </Panel>
  );
}

function ScoreLandscape({ landscape, activeKey, threshold, validationCount, referenceName }) {
  const model = landscape.find((item) => item.key === activeKey) || landscape[0];
  if (!model) return null;
  const W = 460;
  const H = 236;
  const L = 14;
  const R = 14;
  const T = 24;
  const B = 26;
  const plotW = W - L - R;
  const plotH = H - T - B;
  const midY = T + plotH / 2;
  const half = plotH / 2 - 4;
  const binW = plotW / (model.bins.length || 1);
  const livePct = Math.max(0, Math.min(100, ((threshold - model.min) / (model.max - model.min || 1)) * 100));
  const liveX = L + (livePct / 100) * plotW;
  const labelLeft = liveX > W * 0.6;
  const refRow = model.thresholds.find((item) => item.name === referenceName);

  return (
    <Panel className="p-5 sm:p-6">
      <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-cream">
            Distribution des scores · {model.name}
          </h3>
          <p className="m-0 mt-1 text-[12.5px] text-dim">
            {fmt0(model.normalCount)} normales en haut, {fmt0(model.anomalyCount)} anomalies en bas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-sm bg-sage/60" aria-hidden="true" /> normales
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-sm bg-coral/60" aria-hidden="true" /> anomalies
          </span>
          <span className="font-mono text-[11.5px] text-dim">AUROC {fmt3(model.auroc)}</span>
        </div>
      </header>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Distribution des scores ${model.name} sur le test, seuil courant ${fmt4(threshold)}`}>
        <line x1={L} x2={W - R} y1={midY} y2={midY} style={{ stroke: 'var(--color-line-strong)' }} strokeWidth="1" />
        {model.bins.map((bin, index) => {
          const x = L + index * binW + 0.6;
          const width = Math.max(1, binW - 1.2);
          const upH = Math.max(0, (bin.up / 100) * half);
          const downH = Math.max(0, (bin.down / 100) * half);
          return (
            <g key={index}>
              <rect x={x} y={midY - upH} width={width} height={upH} style={{ fill: 'var(--color-sage)' }} fillOpacity="0.5" />
              <rect x={x} y={midY} width={width} height={downH} style={{ fill: 'var(--color-coral)' }} fillOpacity="0.5" />
            </g>
          );
        })}
        {model.thresholds.map((item) => (
          <line
            key={item.name}
            x1={L + (item.pct / 100) * plotW}
            x2={L + (item.pct / 100) * plotW}
            y1={T + plotH}
            y2={T + plotH + 4}
            style={{ stroke: item.name === referenceName ? 'var(--color-cream)' : 'var(--color-line-strong)' }}
            strokeWidth="1.2"
          />
        ))}
        <line
          x1={liveX}
          x2={liveX}
          y1={T - 4}
          y2={T + plotH + 4}
          style={{ stroke: 'var(--color-cream)', transition: 'x1 180ms ease, x2 180ms ease' }}
          strokeWidth="1.5"
        />
        <circle
          cx={liveX}
          cy={T - 6}
          r="2.6"
          style={{ fill: 'var(--color-cream)', transition: 'cx 180ms ease' }}
        />
        <text
          x={labelLeft ? liveX - 6 : liveX + 6}
          y={T - 2}
          textAnchor={labelLeft ? 'end' : 'start'}
          className="fill-cream font-mono"
          fontSize="9.5"
        >
          seuil {fmt4(threshold)}
        </text>
        <text x={L} y={T + 10} className="fill-muted font-mono" fontSize="9">
          normales · {fmt0(model.normalCount)}
        </text>
        <text x={L} y={T + plotH - 3} className="fill-muted font-mono" fontSize="9">
          anomalies · {fmt0(model.anomalyCount)}
        </text>
        <text x={L} y={H - 6} className="fill-dim font-mono" fontSize="9">
          {fmt3(model.min)}
        </text>
        <text x={W - R} y={H - 6} textAnchor="end" className="fill-dim font-mono" fontSize="9">
          {fmt3(model.max)}
        </text>
      </svg>
      <p className="m-0 mt-2 text-[12.5px] leading-relaxed text-muted">
        Seuil {referenceName} calibré à {fmt4(refRow?.value)}. Les traits en bas rappellent les {model.thresholds.length} percentiles calibrés
        sur les {fmt0(validationCount)} normales de validation. Le chevauchement des deux distributions fixe le plancher
        d’erreurs : aucun seuil ne peut séparer parfaitement les deux classes.
      </p>
    </Panel>
  );
}

export default function MetricsSection({ data }) {
  const leaderboard = useMemo(() => buildLeaderboard(data), [data]);
  const curves = useMemo(() => buildCurves(data), [data]);
  const landscape = useMemo(() => buildLandscape(data), [data]);
  const predictions = Array.isArray(data.predictions) ? data.predictions : [];
  const testSize = Number.isFinite(Number(data.meta?.testSize)) ? Number(data.meta.testSize) : predictions.length;
  const validationCount = Array.isArray(data.validation) && data.validation.length
    ? data.validation.length
    : Number(data.meta?.validationSize) || 0;
  const normalCount = predictions.filter((row) => row.label === 'normal').length || Number(data.meta?.normalCount) || 0;
  const anomalyCount = predictions.filter((row) => row.label === 'anomaly').length || Number(data.meta?.anomalyCount) || 0;
  const referenceName = data.meta?.referenceThreshold || REFERENCE_THRESHOLD;
  const tailValue = Number(String(referenceName).replace(/^P/i, ''));
  const referenceTailLabel = Number.isFinite(tailValue) ? fmtPct((100 - tailValue) / 100, 0) : '—';
  const referenceRow = (key) => (data.metrics || []).find((row) => row.score === key && row.threshold_name === referenceName);
  const [method, setMethod] = useState('B_local');
  const [threshold, setThreshold] = useState(() => referenceRow('B_local')?.threshold_value ?? 0);

  const rows = thresholdRows(data, method);
  const preset = rows.find((row) => Math.abs(row.threshold_value - threshold) < 1e-9);
  const evaluation = useMemo(() => evaluateThreshold(predictions, method, threshold), [predictions, method, threshold]);

  const bounds = useMemo(() => {
    const values = predictions.map((row) => Number(row[method])).filter(Number.isFinite);
    if (!values.length) return { min: 0, max: 1 };
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = (max - min) * 0.02 || 0.01;
    return { min: Math.max(0, min - pad), max: max + pad };
  }, [predictions, method]);

  const selectMethod = (key) => {
    setMethod(key);
    setThreshold(referenceRow(key)?.threshold_value ?? 0);
  };

  const selectPreset = (name) => {
    const row = rows.find((item) => item.threshold_name === name);
    if (row) setThreshold(row.threshold_value);
  };

  const step = (bounds.max - bounds.min) / 400;
  const activeMeta = METHODS[method];
  const wins = Object.fromEntries(METHOD_KEYS.map((key) => [key, 0]));
  leaderboard.ranking.forEach((item) => { wins[item.key] = item.wins.length; });

  return (
    <div className="space-y-5">
      <Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {leaderboard.ranking.map((item, index) => {
            const selected = item.key === method;
            const reference = item.reference || {};
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectMethod(item.key)}
                aria-pressed={selected}
                className={`rounded-lg border bg-white p-5 text-left transition-colors ${
                  selected ? 'border-cream' : 'border-line hover:border-line-strong'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: item.color }} aria-hidden="true" />
                  <span className="font-mono text-[11.5px] font-semibold" style={{ color: item.color }}>
                    {item.code}
                  </span>
                  <span className="text-[13px] font-semibold text-cream">{item.name}</span>
                  {index === 0 ? <span className="ml-auto text-[11.5px] text-dim">Meilleur AUROC</span> : null}
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <strong className="text-[34px] font-semibold leading-none tracking-[-0.025em] text-cream">
                    <CountUp value={item.auroc} format={(v) => fmt3(v)} />
                  </strong>
                  <span className="text-[12px] text-dim">AUROC</span>
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-selected" aria-hidden="true">
                  <div
                    className="h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{ backgroundColor: item.color, width: `${item.auroc * 100}%` }}
                  />
                </div>
                <dl className="m-0 mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
                  <div>
                    <dt className="text-[11.5px] text-dim">AP</dt>
                    <dd className="m-0 mt-0.5 font-mono text-[13px] font-medium text-cream">{fmt3(item.ap)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-dim">Rappel {referenceName}</dt>
                    <dd className="m-0 mt-0.5 font-mono text-[13px] font-medium text-cream">
                      {fmtPct(Number.isFinite(Number(reference.FNR)) ? 1 - Number(reference.FNR) : undefined, 0)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-dim">Scénarios remportés</dt>
                    <dd className="m-0 mt-0.5 font-mono text-[13px] font-medium text-cream">
                      {wins[item.key]} / {leaderboard.scenarioCount}
                    </dd>
                  </div>
                </dl>
                <p className="m-0 mt-3 text-[12px] leading-relaxed text-muted">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </Reveal>

      <Reveal>
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <p className="m-0 text-[12.5px] text-dim">Laboratoire de seuil · {fmt0(testSize)} scores figés</p>
            <h3 className="m-0 mt-1 text-[17px] font-semibold tracking-[-0.01em] text-cream">
              Déplacez le seuil, regardez les erreurs bouger.
            </h3>
            <p className="m-0 mt-2 max-w-[760px] text-[13px] leading-relaxed text-muted">
              Choisissez une méthode puis un percentile calibré, ou déplacez le curseur. Chaque score des {fmt0(testSize)} images
              de test est réévalué en direct : au-dessus du seuil, alerte ; en dessous, produit accepté. Le seuil {referenceName} reste la
              référence du rapport.
            </p>
          </div>
          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <div>
                <span className="mb-1.5 block text-[12px] text-dim">Méthode</span>
                <Segmented
                  label="Méthode évaluée"
                  value={method}
                  onChange={selectMethod}
                  options={METHOD_KEYS.map((key) => ({ value: key, label: `${METHODS[key].code} · ${METHODS[key].name}` }))}
                />
              </div>

              <div className="mt-5">
                <span className="mb-2 block text-[12px] text-dim">
                  Seuils calibrés sur les {fmt0(validationCount)} normales de validation
                </span>
                <div className="flex flex-wrap gap-2">
                  {rows.map((row) => {
                    const active = preset?.threshold_name === row.threshold_name;
                    return (
                      <button
                        key={row.threshold_name}
                        type="button"
                        onClick={() => selectPreset(row.threshold_name)}
                        aria-pressed={active}
                        className={`rounded-md border px-3 py-1.5 text-left transition-colors ${
                          active ? 'border-cream bg-selected' : 'border-line bg-white hover:border-line-strong'
                        }`}
                      >
                        <span className="block text-[11px] text-dim">
                          {THRESHOLD_LABELS[row.threshold_name]}
                          {row.threshold_name === referenceName ? ' · réf.' : ''}
                        </span>
                        <span className="block font-mono text-[12.5px] font-medium text-cream">{fmt4(row.threshold_value)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 rounded-lg border border-line bg-panel-2 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[12px] text-dim">Seuil courant</span>
                  <span className="text-[11.5px] text-dim">
                    {preset ? `${THRESHOLD_LABELS[preset.threshold_name]} calibré` : 'seuil personnalisé'}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
                  <strong className="font-mono text-[26px] font-semibold leading-none" style={{ color: activeMeta.color }}>
                    {fmt4(threshold)}
                  </strong>
                  <span className="text-[12px] text-dim">alerte si score &gt; seuil</span>
                </div>
                <div className="mt-4">
                  <Range
                    label="Seuil de décision"
                    min={bounds.min}
                    max={bounds.max}
                    step={step}
                    value={threshold}
                    onChange={setThreshold}
                    accent={activeMeta.color}
                  />
                </div>
                <div className="mt-2 flex justify-between font-mono text-[11px] text-dim">
                  <span>{fmt4(bounds.min)}</span>
                  <span>{fmt4(bounds.max)}</span>
                </div>
              </div>

              <p className="m-0 mt-4 text-[12.5px] leading-relaxed text-muted">
                À gauche du curseur, les produits sont acceptés ; à droite, ils partent en alerte. Un seuil plus bas attrape
                plus de défauts mais multiplie les fausses alertes. Le percentile {referenceName} signifie que {referenceTailLabel} des normales de
                validation dépassent le seuil par construction.
              </p>
            </div>

            <div>
              <div className="grid grid-cols-2 gap-2.5">
                {TILES.map((tile) => (
                  <div key={tile.key} className="rounded-lg border border-line bg-white px-4 py-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[11.5px] font-semibold" style={{ color: tile.color }}>
                        {tile.key}
                      </span>
                      <span className="text-[11px] text-dim">{tile.hint}</span>
                    </div>
                    <div className="mt-2 overflow-hidden">
                      <strong
                        key={`${tile.key}-${evaluation[tile.key]}`}
                        className="step-enter block text-[32px] font-semibold leading-none tracking-[-0.02em]"
                        style={{ color: tile.color }}
                      >
                        {evaluation[tile.key]}
                      </strong>
                    </div>
                    <span className="mt-1.5 block text-[12px] text-muted">{tile.label}</span>
                  </div>
                ))}
              </div>

              <dl className="m-0 mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
                <div className="bg-white px-3 py-2.5">
                  <dt className="text-[11px] text-dim">Rappel</dt>
                  <dd className="m-0 mt-0.5 font-mono text-[13.5px] font-medium text-cream">{fmtPct(evaluation.recall, 1)}</dd>
                </div>
                <div className="bg-white px-3 py-2.5">
                  <dt className="text-[11px] text-dim">Fausses alertes</dt>
                  <dd className="m-0 mt-0.5 font-mono text-[13.5px] font-medium text-cream">{fmtPct(evaluation.fpr, 1)}</dd>
                </div>
                <div className="bg-white px-3 py-2.5">
                  <dt className="text-[11px] text-dim">Précision</dt>
                  <dd className="m-0 mt-0.5 font-mono text-[13.5px] font-medium text-cream">
                    {evaluation.precision === null ? '—' : fmtPct(evaluation.precision, 1)}
                  </dd>
                </div>
                <div className="bg-white px-3 py-2.5">
                  <dt className="text-[11px] text-dim">Alertes</dt>
                  <dd className="m-0 mt-0.5 font-mono text-[13.5px] font-medium text-cream">
                    {fmt0(evaluation.alerts)} / {fmt0(testSize)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </Panel>
      </Reveal>

      <Reveal>
        <ScoreLandscape
          landscape={landscape}
          activeKey={method}
          threshold={threshold}
          validationCount={validationCount}
          referenceName={referenceName}
        />
      </Reveal>

      <Reveal>
        <CurvesPanel
          curves={curves}
          activeKey={method}
          liveEvaluation={evaluation}
          testSize={testSize}
          normalCount={normalCount}
          anomalyCount={anomalyCount}
          referenceName={referenceName}
        />
      </Reveal>
    </div>
  );
}
