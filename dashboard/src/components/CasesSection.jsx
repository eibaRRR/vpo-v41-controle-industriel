import React, { useEffect, useMemo, useRef, useState } from 'react';
import { caseAssets } from '../lib/assets.js';
import { fmt0, fmt3, fmt4, fmtPct } from '../lib/format.js';
import { Panel, Reveal } from './ui.jsx';

const NOTES = {
  'Normal_0811.JPG': 'De larges ombres autour d’une cire pourtant conforme peuvent déclencher une anomalie de texture.',
  'Normal_0488.JPG': 'Les arcs sombres autour des mèches supérieures ressemblent à une variation locale de contraste pour le score de patch.',
  'Anomaly_000.JPG': 'Une marque discrète près de la mèche couvre moins de 0,1 % de l’image et peut disparaître au redimensionnement.',
  'Anomaly_003.JPG': 'La zone irrégulière rejoint la base de la mèche, dont l’aspect varie déjà dans les échantillons normaux.',
  'Anomaly_005.JPG': 'Une fine marque brune près du bord du produit peut être atténuée par le moyennage local.',
  'Anomaly_007.JPG': 'La tache sombre chevauche une mèche ; le score manque le seuil de très peu.',
  'Anomaly_008.JPG': 'Une tache diffuse près de la mèche supérieure gauche présente une texture proche de la cire environnante.',
  'Anomaly_010.JPG': 'Les marques longent les bords gauches ; le masque d’annotation couvre surtout une zone de fond normale.',
  'Anomaly_011.JPG': 'Un contour inférieur irrégulier se confond avec l’ombre et les variations normales de silhouette.',
  'Anomaly_012.JPG': 'Une petite encoche rejoint le fond sombre, ce qui rend le changement de silhouette difficile à distinguer.',
};

export default function CasesSection({ data }) {
  const cases = useMemo(() => (Array.isArray(data.cases) ? data.cases : []), [data]);
  const reference = data.meta?.referenceThreshold || 'P95';
  const range = useMemo(() => {
    const values = cases.flatMap((item) => [Number(item.value), Number(item.threshold)]).filter(Number.isFinite);
    if (!values.length) return { min: 0, max: 1 };
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const pad = (rawMax - rawMin) * 0.18 || 0.05;
    return { min: Math.max(0, rawMin - pad), max: rawMax + pad };
  }, [cases]);
  const [filter, setFilter] = useState('all');
  const [activeId, setActiveId] = useState(cases[0]?.image_id);
  const [showMask, setShowMask] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const refs = useRef([]);

  const filtered = filter === 'all' ? cases : cases.filter((item) => item.error === filter);
  const current = filtered.find((item) => item.image_id === activeId) || filtered[0];

  // A failed image must not leak into the next case or filter selection.
  useEffect(() => {
    setImageFailed(false);
    setShowMask(true);
  }, [current?.image_id, filter]);

  if (!cases.length || !current) {
    return (
      <Panel className="p-6" role="alert">
        <strong className="text-cream">Aucune étude de cas disponible.</strong>
        <p className="m-0 mt-1 text-sm text-muted">Vérifiez que le jeu de données contient les cas et leurs images.</p>
      </Panel>
    );
  }

  const assets = caseAssets(data, current.image_id);
  const isAnomaly = current.label === 'anomaly';
  const isMiss = current.error === 'FN';
  const score = Number(current.value);
  const threshold = Number(current.threshold);
  const position = (value) => {
    const span = range.max - range.min || 1;
    return Math.max(0, Math.min(100, ((value - range.min) / span) * 100));
  };
  const scorePct = position(score);
  const thresholdPct = position(threshold);
  const index = filtered.findIndex((item) => item.image_id === current.image_id);

  const select = (item) => {
    setActiveId(item.image_id);
    setImageFailed(false);
    setShowMask(true);
  };

  const changeFilter = (value) => {
    const nextFiltered = value === 'all' ? cases : cases.filter((item) => item.error === value);
    setFilter(value);
    if (nextFiltered.length && !nextFiltered.some((item) => item.image_id === activeId)) {
      setActiveId(nextFiltered[0].image_id);
    }
    setImageFailed(false);
    setShowMask(true);
  };

  const step = (direction) => {
    const next = (index + direction + filtered.length) % filtered.length;
    select(filtered[next]);
    refs.current[next]?.focus();
  };

  const onKeyDown = (event, positionInList) => {
    let next = positionInList;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (positionInList + 1) % filtered.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (positionInList + filtered.length - 1) % filtered.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = filtered.length - 1;
    else return;
    event.preventDefault();
    select(filtered[next]);
    refs.current[next]?.focus();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <Reveal>
        <div className="lg:sticky lg:top-20 lg:self-start">
          <div className="mb-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Filtrer les erreurs">
            {[
              ['all', `Tous · ${cases.length}`],
              ['FP', `Fausses alertes · ${cases.filter((item) => item.error === 'FP').length}`],
              ['FN', `Manqués · ${cases.filter((item) => item.error === 'FN').length}`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => changeFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  filter === value
                    ? 'border-transparent bg-cream text-white'
                    : 'border-line bg-white text-muted hover:border-line-strong hover:text-cream'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            className="max-h-[560px] space-y-0.5 overflow-y-auto pr-1"
            role="tablist"
            aria-label={`Études de cas au seuil ${reference}`}
            aria-orientation="vertical"
          >
            {filtered.map((item, positionInList) => {
              const selected = item.image_id === current.image_id;
              const miss = item.error === 'FN';
              return (
                <button
                  key={item.image_id}
                  ref={(node) => {
                    refs.current[positionInList] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`case-tab-${positionInList}`}
                  aria-selected={selected}
                  aria-controls="case-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => select(item)}
                  onKeyDown={(event) => onKeyDown(event, positionInList)}
                  className={`grid w-full grid-cols-[18px_28px_minmax(0,1fr)_44px] items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                    selected ? 'bg-selected' : 'hover:bg-hover'
                  }`}
                >
                  <span className="font-mono text-[11px] text-dim">{String(positionInList + 1).padStart(2, '0')}</span>
                  <span className={`text-[11px] font-semibold ${miss ? 'text-coral' : 'text-amber'}`}>{item.error}</span>
                  <span className="truncate font-mono text-[12px] text-cream">{item.image_id.replace(/\.JPG$/i, '')}</span>
                  <span className="text-right font-mono text-[11.5px] tabular-nums text-muted">{fmt3(item.value)}</span>
                </button>
              );
            })}
          </div>
          <p className="m-0 mt-2.5 text-[11.5px] leading-relaxed text-dim">
            {fmt0(cases.length)} cas B_local au seuil {reference}. Flèches du clavier pour naviguer dans la liste.
          </p>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <article
          id="case-panel"
          role="tabpanel"
          aria-labelledby={`case-tab-${index}`}
          tabIndex={0}
          className="overflow-hidden rounded-lg border border-line bg-white"
        >
          <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-line px-4 py-2.5 sm:px-5">
            <span className={`text-[12.5px] font-medium ${isMiss ? 'text-coral' : 'text-amber'}`}>
              {isMiss ? 'Défaut manqué' : 'Fausse alerte'}
            </span>
            <span className="text-[12.5px] text-dim">· {isAnomaly ? 'Anomalie' : 'Normale'}</span>
            <span className="font-mono text-[11.5px] text-dim">
              {String(index + 1).padStart(2, '0')} / {String(filtered.length).padStart(2, '0')}
            </span>
            {assets.mask ? (
              <button
                type="button"
                onClick={() => setShowMask((value) => !value)}
                aria-pressed={showMask}
                className="ml-auto text-[12px] text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-cream"
              >
                {showMask ? 'Masquer le masque' : 'Afficher le masque'}
              </button>
            ) : null}
          </header>

          <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)]">
            <div>
              <div className="relative overflow-hidden rounded-md border border-line bg-track">
                <div key={current.image_id} className="step-enter">
                  {imageFailed ? (
                    <div
                      className="flex aspect-[1284/1168] flex-col items-center justify-center gap-1 text-center"
                      role="img"
                      aria-label={`Image indisponible : ${current.image_id}`}
                    >
                      <strong className="text-[13px] text-muted">Image indisponible</strong>
                      <span className="font-mono text-[11px] text-dim">{current.image_id}</span>
                    </div>
                  ) : (
                    <img
                      src={assets.image}
                      alt={`VisA, bougie ${isAnomaly ? 'avec anomalie annotée' : 'normale'}, image ${current.image_id}`}
                      width={1284}
                      height={1168}
                      loading="lazy"
                      decoding="async"
                      className="block aspect-[1284/1168] w-full object-cover"
                      onError={() => setImageFailed(true)}
                    />
                  )}
                  {assets.mask && showMask && !imageFailed ? (
                    <img
                      src={assets.mask}
                      alt="Masque d’annotation superposé sur l’image d’anomalie"
                      width={1284}
                      height={1168}
                      loading="lazy"
                      decoding="async"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                      onError={() => setShowMask(false)}
                    />
                  ) : null}
                </div>
                {assets.mask && showMask && !imageFailed ? (
                  <span className="absolute bottom-2.5 left-2.5 rounded border border-line bg-white px-2 py-0.5 text-[11px] text-muted">
                    Masque d’annotation · zone corail
                  </span>
                ) : null}
              </div>
              <p className="m-0 mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11.5px] text-dim">
                <span>VisA · candle · image officielle</span>
                {current.surface_pct !== null && current.surface_pct !== undefined ? (
                  <span>surface annotée {fmtPct(current.surface_pct / 100, 2)}</span>
                ) : null}
              </p>
            </div>

            <div className="flex flex-col">
              <div className="rounded-lg border border-line bg-panel-2 p-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[11.5px] text-dim">
                  <span>
                    Score Bₗ observé{' '}
                    <strong className="ml-1 font-mono text-[13px] font-semibold text-cream">{fmt4(score)}</strong>
                  </span>
                  <span>
                    Seuil {reference}{' '}
                    <strong className="ml-1 font-mono text-[13px] font-semibold text-cream">{fmt4(threshold)}</strong>
                  </span>
                </div>
                <div
                  className="relative mt-4 h-1.5 rounded-full bg-line"
                  role="img"
                  aria-label={`Score ${fmt4(score)} contre seuil ${fmt4(threshold)} : ${isMiss ? 'sous le seuil, défaut manqué' : 'au-dessus du seuil, fausse alerte'}`}
                >
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-out"
                    style={{
                      backgroundColor: isMiss ? 'var(--color-coral)' : 'var(--color-amber)',
                      width: `${Math.max(2, scorePct)}%`,
                    }}
                  />
                  <span
                    className="absolute -top-1 h-3.5 w-[2px] -translate-x-1/2 rounded bg-cream"
                    style={{ left: `${thresholdPct}%` }}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-2 flex justify-between font-mono text-[11px] text-dim">
                  <span>{fmt3(range.min)}</span>
                  <span className={isMiss ? 'text-coral' : 'text-amber'}>écart {fmt4(Math.abs(score - threshold))}</span>
                  <span>{fmt3(range.max)}</span>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="m-0 text-[clamp(1.15rem,2vw,1.35rem)] font-semibold leading-snug tracking-[-0.015em] text-cream">
                  {isMiss ? 'Le signal se perd dans le quotidien.' : 'Un bord normal pris pour une anomalie.'}
                </h3>
                <p className="m-0 mt-2 text-[13.5px] leading-[1.7] text-muted">
                  {NOTES[current.image_id] || 'Un écart local de texture ou de forme rapproche le score du seuil de fonctionnement.'}
                </p>
                <p className="m-0 mt-2 text-[11.5px] leading-relaxed text-dim">
                  Note de lecture · hypothèse visuelle, pas une cause établie
                </p>
              </div>

              <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4 md:mt-5">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="rounded-md border border-line-strong bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-cream transition-colors hover:bg-hover"
                >
                  ← Précédente
                </button>
                <span className="font-mono text-[11.5px] text-dim">
                  {index + 1} / {filtered.length}
                </span>
                <button
                  type="button"
                  onClick={() => step(1)}
                  className="rounded-md bg-cream px-3.5 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-cream-hover"
                >
                  Suivante →
                </button>
              </div>
            </div>
          </div>
        </article>
      </Reveal>
    </div>
  );
}
