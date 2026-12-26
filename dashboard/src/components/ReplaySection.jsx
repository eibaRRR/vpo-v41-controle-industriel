import React, { useEffect, useMemo, useState } from 'react';
import { fmt0, fmt1, fmt4, fmtPct } from '../lib/format.js';
import {
  INITIAL_SEED,
  MAX_CSV_BYTES,
  METHOD_KEYS,
  RUN_LENGTH,
  THRESHOLDS,
  advance,
  computeCalibration,
  createInitialRun,
  parseCalibrationCsv,
  parseScoreCsv,
  projectedCost,
} from '../lib/replay.js';
import { METHODS, REFERENCE_THRESHOLD, THRESHOLD_LABELS, buildReplayShowcase } from '../lib/showcase.js';
import { Chip, Panel, Range, Reveal, Segmented } from './ui.jsx';

const PREVALENCE_PRESETS = [0.01, 0.05, 0.1, 0.5];
const PENALTY_PRESETS = [1, 5, 20];
const SPEED_OPTIONS = [
  { value: 1, label: '×1' },
  { value: 2, label: '×2' },
  { value: 4, label: '×4' },
];
const BATCH_BY_SPEED = { 1: 25, 2: 50, 4: 100 };

const DECISION_TEXT = {
  TN: 'text-dim',
  TP: 'text-sage',
  FP: 'text-amber',
  FN: 'text-coral',
};
const DECISION_WORD = { TN: 'OK', TP: 'Alerte', FP: 'Fausse alerte', FN: 'Manqué' };
const DECISION_LABEL = { TN: 'OK', TP: 'TP · alerte', FP: 'FP · fausse alerte', FN: 'FN · manqué' };

function archiveCalibration(data) {
  return Object.fromEntries((data.metrics || []).map((row) => [`${row.score}|${row.threshold_name}`, row.threshold_value]));
}

const FILE_TOO_LARGE = `Fichier trop volumineux : limite de ${fmt0(MAX_CSV_BYTES / (1024 * 1024))} Mo.`;

export default function ReplaySection({ data }) {
  const archiveCal = useMemo(() => archiveCalibration(data), [data]);
  const archiveReplay = useMemo(() => buildReplayShowcase(data), [data]);
  const archivePredictions = data.predictions || [];
  const archiveValidationCount = Number.isFinite(Number(data.meta?.validationSize))
    ? Number(data.meta.validationSize)
    : (data.validation || []).length;
  const archiveCalLabel = `${fmt0(archiveValidationCount)} normales de validation (archive)`;
  const archiveSourceLabel = `Archive · ${fmt0(archivePredictions.length)} scores de test`;

  const [predictions, setPredictions] = useState(archivePredictions);
  const [calibration, setCalibration] = useState(archiveCal);
  const [calibrationLabel, setCalibrationLabel] = useState(archiveCalLabel);
  const [source, setSource] = useState({ kind: 'archive', label: archiveSourceLabel });
  const [importMessage, setImportMessage] = useState(null);

  const [prevalence, setPrevalence] = useState(0.05);
  const [threshold, setThreshold] = useState(REFERENCE_THRESHOLD);
  const [drift, setDrift] = useState(0);
  const [penalty, setPenalty] = useState(5);
  const [speed, setSpeed] = useState(2);
  const [playing, setPlaying] = useState(false);
  const [run, setRun] = useState(createInitialRun);

  const settings = useMemo(() => ({
    prevalence,
    threshold,
    drift,
    calibration,
    normalItems: predictions.filter((row) => row.label === 'normal'),
    defectItems: predictions.filter((row) => row.label === 'anomaly'),
  }), [prevalence, threshold, drift, calibration, predictions]);

  useEffect(() => {
    if (!playing) return undefined;
    const batch = BATCH_BY_SPEED[speed] || 50;
    const timer = window.setInterval(() => {
      setRun((previous) => advance(previous, batch, settings));
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, speed, settings]);

  useEffect(() => {
    if (playing && run.seen >= RUN_LENGTH) setPlaying(false);
  }, [playing, run.seen]);

  const restart = () => {
    setPlaying(false);
    setRun(createInitialRun());
  };

  const changeSetting = (setter) => (value) => {
    setter(value);
    restart();
  };

  const togglePlay = () => {
    if (run.seen >= RUN_LENGTH) {
      setRun(createInitialRun());
      setPlaying(true);
      return;
    }
    setPlaying((value) => !value);
  };

  const stepBy = (count) => {
    setPlaying(false);
    setRun((previous) => advance(previous, count, settings));
  };

  const finish = () => {
    setPlaying(false);
    setRun((previous) => advance(previous, RUN_LENGTH, settings));
  };

  const handleEvalFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) {
      setImportMessage({ type: 'error', text: FILE_TOO_LARGE });
      return;
    }
    try {
      const parsed = parseScoreCsv(await file.text());
      const nextCalibration = computeCalibration(parsed.rows.filter((row) => row.label === 'normal'));
      setPredictions(parsed.rows);
      setCalibration(nextCalibration);
      setCalibrationLabel(`normales du fichier importé (${parsed.normalCount})`);
      setSource({ kind: 'import', label: `Import · ${file.name}` });
      const normalWord = `${parsed.normalCount} normale${parsed.normalCount > 1 ? 's' : ''}`;
      const anomalyWord = `${parsed.anomalyCount} anomalie${parsed.anomalyCount > 1 ? 's' : ''}`;
      setImportMessage({
        type: 'ok',
        text: `${fmt0(parsed.rows.length)} lignes importées (${normalWord}, ${anomalyWord}). Les seuils P90 à P99 sont recalculés sur les normales de ce fichier.${
          parsed.smallSample ? ' Échantillon de moins de 100 lignes : les estimations restent instables.' : ''
        }`,
      });
      restart();
    } catch (error) {
      setImportMessage({ type: 'error', text: error?.message || 'Import impossible : vérifiez le format du fichier.' });
    }
  };

  const handleCalibrationFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_CSV_BYTES) {
      setImportMessage({ type: 'error', text: FILE_TOO_LARGE });
      return;
    }
    try {
      const parsed = parseCalibrationCsv(await file.text());
      setCalibration(computeCalibration(parsed.rows));
      setCalibrationLabel(`${file.name} (${parsed.rows.length} normales)`);
      setImportMessage({
        type: 'ok',
        text: `Calibration remplacée : percentiles P90 à P99 recalculés sur ${parsed.rows.length} normales importées.`,
      });
      restart();
    } catch (error) {
      setImportMessage({ type: 'error', text: error?.message || 'Calibration impossible : vérifiez le format du fichier.' });
    }
  };

  const resetArchive = () => {
    setPredictions(archivePredictions);
    setCalibration(archiveCal);
    setCalibrationLabel(archiveCalLabel);
    setSource({ kind: 'archive', label: archiveSourceLabel });
    setImportMessage(null);
    restart();
  };

  const methods = useMemo(() => METHOD_KEYS.map((key) => {
    const counts = run.counts[key];
    const defectsSeen = counts.TP + counts.FN;
    const normalsSeen = counts.TN + counts.FP;
    return {
      ...METHODS[key],
      counts,
      defectsSeen,
      normalsSeen,
      recall: defectsSeen ? counts.TP / defectsSeen : null,
      fpr: normalsSeen ? counts.FP / normalsSeen : null,
      cost: projectedCost(counts, prevalence, penalty),
    };
  }), [run, prevalence, penalty]);

  const comparable = methods.filter((method) => method.cost !== null);
  const best = comparable.length ? comparable.reduce((a, b) => (a.cost <= b.cost ? a : b)) : null;
  const progress = (run.seen / RUN_LENGTH) * 100;
  const expectedDefects = Math.round(prevalence * RUN_LENGTH);
  const defectsSeen = methods[0].defectsSeen;
  const feed = [...run.events].reverse();
  const finished = run.seen >= RUN_LENGTH;
  const replaySummary = archiveReplay.scenarios
    .map((scenario) => {
      const winner = scenario.methods.find((method) => method.isBest);
      if (!winner) return null;
      const opponentKey = winner.key === 'B_local' ? 'B_mean' : 'B_local';
      const opponent = scenario.methods.find((method) => method.key === opponentKey);
      const comparison = opponent
        ? ` (${fmt1(winner.cost)} contre ${fmt1(opponent.cost)} pour ${opponent.key})`
        : ` (${fmt1(winner.cost)})`;
      return `à ${scenario.label} de défauts, ${winner.key} l’emporte${comparison}`;
    })
    .filter(Boolean)
    .join(' ; ');

  return (
    <div className="space-y-5">
      <Reveal>
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="m-0 text-[12.5px] text-dim">Simulateur de ligne · rejeu en direct</p>
                <h3 className="m-0 mt-1 text-[17px] font-semibold tracking-[-0.01em] text-cream">
                  Trois méthodes voient les mêmes produits.
                </h3>
              </div>
              <Chip tone={source.kind === 'archive' ? 'sky' : 'best'}>{source.label}</Chip>
            </div>
            <p className="m-0 mt-2 max-w-[800px] text-[13px] leading-relaxed text-muted">
              Les scores mesurés sont rééchantillonnés avec remise (graine {INITIAL_SEED}) : un tirage décide du label selon la prévalence
              simulée, un second choisit un produit dans le vivier correspondant. Les trois méthodes voient exactement les
              mêmes produits. Changez un réglage : la simulation repart de zéro.
            </p>
          </div>

          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div className="space-y-4">
              <div>
                <span className="mb-2 block text-[12px] text-dim">Prévalence simulée π</span>
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {PREVALENCE_PRESETS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => changeSetting(setPrevalence)(value)}
                      aria-pressed={Math.abs(prevalence - value) < 1e-9}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[11.5px] transition-colors ${
                        Math.abs(prevalence - value) < 1e-9
                          ? 'border-transparent bg-cream text-white'
                          : 'border-line bg-white text-muted hover:border-line-strong hover:text-cream'
                      }`}
                    >
                      {fmtPct(value, 0)}
                    </button>
                  ))}
                </div>
                <Range
                  label="Prévalence simulée"
                  min={1}
                  max={50}
                  step={1}
                  value={Math.round(prevalence * 100)}
                  onChange={(value) => changeSetting(setPrevalence)(value / 100)}
                />
              </div>

              <div>
                <span className="mb-2 block text-[12px] text-dim">Seuil de décision</span>
                <Segmented
                  label="Seuil de décision"
                  value={threshold}
                  onChange={changeSetting(setThreshold)}
                  options={THRESHOLDS.map((name) => ({ value: name, label: THRESHOLD_LABELS[name] }))}
                  size="sm"
                />
              </div>

              <div>
                <span className="mb-2 block text-[12px] text-dim">Pénalité d’un défaut manqué</span>
                <Segmented
                  label="Pénalité d’un défaut manqué"
                  value={penalty}
                  onChange={changeSetting(setPenalty)}
                  options={PENALTY_PRESETS.map((value) => ({ value, label: `×${value}` }))}
                  size="sm"
                />
              </div>

              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="text-[12px] text-dim">Dérive simulée des scores</span>
                  <span className="font-mono text-[11.5px] text-cream">
                    {drift > 0 ? '+' : ''}
                    {drift} %
                  </span>
                </div>
                <Range
                  label="Dérive simulée des scores"
                  min={-5}
                  max={15}
                  step={1}
                  value={drift}
                  onChange={changeSetting(setDrift)}
                  accent="var(--color-sky)"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[11px] text-dim">
                  <span>−5 % · scores abaissés</span>
                  <span>+15 % · scores gonflés</span>
                </div>
              </div>

              <div className="rounded-lg border border-line bg-panel-2 px-3.5 py-3 text-[11.5px] leading-[1.75] text-dim">
                <span className="text-muted">Calibration :</span> {calibrationLabel}
                <br />
                <span className="text-muted">Vivier :</span> {settings.normalItems.length} normales · {settings.defectItems.length}{' '}
                anomalies
                <br />
                <span className="text-muted">Seuil {threshold} :</span>{' '}
                {METHOD_KEYS.map(
                  (key) =>
                    `${METHODS[key].code} ${
                      Number.isFinite(calibration[`${key}|${threshold}`]) ? fmt4(calibration[`${key}|${threshold}`]) : '—'
                    }`
                ).join(' · ')}
              </div>
            </div>

            <div>
              <div className="rounded-lg border border-line bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="block text-[12px] text-dim">Avancement du rejeu</span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <strong className="text-[26px] font-semibold leading-none tracking-[-0.02em] text-cream">
                        {fmt0(run.seen)}
                      </strong>
                      <span className="font-mono text-[11.5px] text-dim">/ {fmt0(RUN_LENGTH)} produits</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Segmented label="Vitesse du rejeu" value={speed} onChange={setSpeed} options={SPEED_OPTIONS} size="sm" />
                    <button
                      type="button"
                      onClick={togglePlay}
                      className={`inline-flex min-h-9 min-w-[104px] items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                        playing ? 'bg-coral text-white hover:bg-coral-hover' : 'bg-cream text-white hover:bg-cream-hover'
                      }`}
                    >
                      <span aria-hidden="true">{playing ? '❚❚' : finished ? '↺' : '▶'}</span>
                      {playing ? 'Pause' : finished ? 'Rejouer' : run.seen > 0 ? 'Reprendre' : 'Lancer'}
                    </button>
                    <button
                      type="button"
                      onClick={() => stepBy(100)}
                      disabled={finished}
                      className="min-h-9 rounded-md border border-line-strong bg-white px-3 py-1.5 text-[12.5px] font-medium text-cream transition-colors hover:bg-hover disabled:cursor-default disabled:opacity-40"
                    >
                      +100
                    </button>
                    <button
                      type="button"
                      onClick={finish}
                      disabled={finished}
                      className="min-h-9 rounded-md border border-line-strong bg-white px-3 py-1.5 text-[12.5px] font-medium text-cream transition-colors hover:bg-hover disabled:cursor-default disabled:opacity-40"
                    >
                      Terminer
                    </button>
                    <button
                      type="button"
                      onClick={restart}
                      className="min-h-9 px-1 text-[12.5px] text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-cream"
                    >
                      Réinitialiser
                    </button>
                  </div>
                </div>
                <div
                  className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-selected"
                  role="progressbar"
                  aria-valuemin="0"
                  aria-valuemax={RUN_LENGTH}
                  aria-valuenow={run.seen}
                  aria-label="Progression du rejeu"
                >
                  <div
                    className="h-full rounded-full bg-cream transition-[width] duration-100 ease-linear"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-0.5 text-[11.5px] text-dim">
                  <span>
                    {fmtPct(progress / 100, 0)} · {fmt0(defectsSeen)} anomalies tirées sur ~{fmt0(expectedDefects)} attendues (
                    {fmtPct(prevalence, 0)})
                  </span>
                  <span>{playing ? 'lecture en cours' : finished ? 'rejeu terminé' : 'en pause'}</span>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {methods.map((method) => {
                  const isBest = best?.key === method.key;
                  return (
                    <article
                      key={method.key}
                      className={`rounded-lg border p-4 ${
                        isBest ? 'border-sage/35 bg-sage-soft' : 'border-line bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <i className="h-2 w-2 rounded-full" style={{ background: method.color }} aria-hidden="true" />
                        <span className="font-mono text-[11.5px] font-semibold" style={{ color: method.color }}>
                          {method.code}
                        </span>
                        <span className="truncate text-[12px] font-medium text-cream">{method.name}</span>
                        {isBest ? <span className="ml-auto text-[11px] font-medium text-sage">Meilleur</span> : null}
                      </div>
                      <div className="mt-3 overflow-hidden">
                        <strong className="block text-[28px] font-semibold leading-none tracking-[-0.025em] text-cream">
                          {method.cost === null ? '—' : fmt1(method.cost)}
                        </strong>
                      </div>
                      <span className="mt-1 block text-[11.5px] text-dim">coût / 1 000 inspections</span>
                      <dl className="m-0 mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-line pt-2.5 text-[11.5px]">
                        <div className="flex justify-between gap-2">
                          <dt className="text-dim">Rappel</dt>
                          <dd className="m-0 font-mono text-cream">{method.recall === null ? '—' : fmtPct(method.recall, 0)}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-dim">Taux FA</dt>
                          <dd className="m-0 font-mono text-cream">{method.fpr === null ? '—' : fmtPct(method.fpr, 1)}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-dim">TP / FN</dt>
                          <dd className="m-0 font-mono text-cream">
                            {method.counts.TP} / {method.counts.FN}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-dim">FP / TN</dt>
                          <dd className="m-0 font-mono text-cream">
                            {method.counts.FP} / {method.counts.TN}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="border-t border-line px-5 py-4 sm:px-6">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-[12px] text-dim">Flux des derniers produits</span>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                    {['TP', 'FP', 'FN', 'TN'].map((kind) => (
                      <span key={kind} className={DECISION_TEXT[kind]}>
                        {DECISION_LABEL[kind]}
                      </span>
                    ))}
                  </div>
                </div>
                {feed.length === 0 ? (
                  <div className="flex min-h-[132px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong px-4 text-center">
                    <span className="text-[12.5px] text-muted">Aucun produit tiré pour l’instant.</span>
                    <span className="text-[12px] text-dim">
                      Cliquez sur « Lancer » ou « +100 » : chaque ligne montre le verdict des trois méthodes sur le même produit.
                    </span>
                  </div>
                ) : (
                  <div className="max-h-[300px] overflow-auto rounded-lg border border-line">
                    <table className="data-table">
                      <caption className="sr-only">Derniers produits tirés et décisions des trois méthodes</caption>
                      <thead className="sticky top-0 z-10">
                        <tr>
                          <th scope="col" className="num">#</th>
                          <th scope="col">Produit</th>
                          <th scope="col">Vérité</th>
                          {METHOD_KEYS.map((key) => (
                            <th key={key} scope="col">{METHODS[key].code}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {feed.map((event) => {
                          const isDefect = event.label === 'anomaly';
                          return (
                            <tr key={event.number}>
                              <td className="num font-mono text-[11px] text-dim">{String(event.number).padStart(4, '0')}</td>
                              <td className="whitespace-nowrap font-mono text-[11.5px] text-cream">
                                {event.id.replace(/\.(JPG|PNG)$/i, '')}
                              </td>
                              <td className={`text-[11.5px] font-medium ${isDefect ? 'text-coral' : 'text-sage'}`}>
                                {isDefect ? 'Anomalie' : 'Normale'}
                              </td>
                              {METHOD_KEYS.map((key) => {
                                const flagged = event.decisions[key].flagged;
                                const kind = isDefect ? (flagged ? 'TP' : 'FN') : (flagged ? 'FP' : 'TN');
                                return (
                                  <td key={key} className={`whitespace-nowrap text-[11.5px] ${DECISION_TEXT[kind]}`}>
                                    {DECISION_WORD[kind]}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] text-dim">Tester vos propres données</span>
                  <button
                    type="button"
                    onClick={resetArchive}
                    disabled={source.kind === 'archive' && !importMessage}
                    className="text-[12px] text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-cream disabled:cursor-default disabled:opacity-40"
                  >
                    Revenir à l’archive
                  </button>
                </div>
                <div className="rounded-lg border border-line bg-panel-2 p-4">
                  <p className="m-0 mb-3 text-[12.5px] leading-relaxed text-muted">
                    Importez un CSV de scores pour rejouer la ligne avec vos propres produits. Les seuils sont recalculés sur
                    les normales du fichier, ou sur un fichier de calibration séparé.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md bg-cream px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-cream-hover focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cream">
                      <span aria-hidden="true">⇪</span> Importer des scores (CSV)
                      <input
                        type="file"
                        accept=".csv,.tsv,.txt,text/csv,text/plain"
                        className="sr-only"
                        onChange={handleEvalFile}
                        aria-label="Importer un fichier CSV de scores d’évaluation"
                      />
                    </label>
                    <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-1.5 text-[12px] font-medium text-cream transition-colors hover:bg-hover focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cream">
                      <span aria-hidden="true">⇪</span> Calibration (optionnel)
                      <input
                        type="file"
                        accept=".csv,.tsv,.txt,text/csv,text/plain"
                        className="sr-only"
                        onChange={handleCalibrationFile}
                        aria-label="Importer un fichier CSV de calibration"
                      />
                    </label>
                  </div>
                  {importMessage ? (
                    <p
                      key={importMessage.text}
                      role={importMessage.type === 'error' ? 'alert' : 'status'}
                      className={`step-enter m-0 mt-3 text-[12px] leading-relaxed ${
                        importMessage.type === 'error' ? 'text-coral' : 'text-sage'
                      }`}
                    >
                      {importMessage.text}
                    </p>
                  ) : null}
                  <div className="mt-3 border-t border-line pt-3 font-mono text-[11px] leading-[1.8] text-dim">
                    <span className="text-muted">Scores :</span> image_id,label,A_baseline,B_local,B_mean
                    <br />
                    <span className="text-muted">Labels :</span> normal / anomaly (ou defect, ng, ok…) · virgule, point-virgule
                    ou tabulation
                    <br />
                    <span className="text-muted">Décimales :</span> point avec virgule · virgule décimale acceptée avec
                    point-virgule ou tabulation
                    <br />
                    <span className="text-muted">Évaluation :</span> au moins 20 normales et 1 anomalie (seuils recalculés
                    sur les normales)
                    <br />
                    <span className="text-muted">Calibration :</span> image_id,A_baseline,B_local,B_mean · au moins 20 normales,
                    sans colonne label
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Panel>
      </Reveal>

      <Reveal>
        <Panel className="p-5 sm:p-6">
          <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="m-0 text-[12.5px] text-dim">
                Rejeu archivé · {archiveReplay.threshold} · pénalité ×{archiveReplay.penalty} · graine {archiveReplay.seed}
              </p>
              <h3 className="m-0 mt-1 text-[17px] font-semibold tracking-[-0.01em] text-cream">
                Le gagnant change avec la prévalence.
              </h3>
            </div>
            <span className="font-mono text-[11px] text-dim">coût pour 1 000 inspections</span>
          </header>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="data-table min-w-[620px]">
              <caption className="sr-only">
                Coûts pré-calculés du rejeu de {fmt0(RUN_LENGTH)} produits par prévalence et par méthode, seuil {archiveReplay.threshold}, pénalité ×{archiveReplay.penalty}, graine {archiveReplay.seed}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Prévalence</th>
                  <th scope="col" className="num">Défauts attendus</th>
                  {METHOD_KEYS.map((key) => (
                    <th key={key} scope="col" className="num">
                      <span style={{ color: METHODS[key].color }}>{METHODS[key].code}</span> · {METHODS[key].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {archiveReplay.scenarios.map((scenario) => (
                  <tr key={scenario.pi}>
                    <th scope="row" className="font-mono text-[12px] font-medium text-cream">{scenario.label}</th>
                    <td className="num font-mono text-[12px] text-muted">{fmt0(scenario.expectedDefects)}</td>
                    {METHOD_KEYS.map((key) => {
                      const method = scenario.methods.find((item) => item.key === key);
                      return (
                        <td
                          key={key}
                          className={`num font-mono text-[12px] ${
                            method?.isBest ? 'font-semibold text-cream' : 'text-muted'
                          }`}
                        >
                          {method?.isBest ? (
                            <>
                              <span className="mr-1 text-sage" aria-hidden="true">★</span>
                              <span className="sr-only">meilleur coût </span>
                            </>
                          ) : null}
                          {fmt1(method?.cost)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="m-0 mt-3 text-[12.5px] leading-relaxed text-muted">
            {replaySummary ? `${replaySummary.charAt(0).toUpperCase()}${replaySummary.slice(1)}.` : ''} Le simulateur ci-dessus
            reproduit exactement ces lignes avec les réglages {archiveReplay.threshold}, ×{archiveReplay.penalty}, prévalence
            correspondante, dérive 0.
          </p>
        </Panel>
      </Reveal>
    </div>
  );
}
