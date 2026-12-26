// Derived showcase data: every figure shown on the page is computed here from
// the frozen payload, so components stay declarative and the numbers are testable.
import {
  INITIAL_SEED,
  METHOD_KEYS,
  RUN_LENGTH,
  THRESHOLDS,
  advance,
  createInitialRun,
  projectedCost,
} from './replay.js';
import { fmt2, fmtPct } from './format.js';

export const METHODS = {
  A_baseline: {
    key: 'A_baseline',
    code: 'A',
    name: 'Texture classique',
    tagline: 'Statistiques globales sur l’image entière.',
    desc: 'Rapide et stable, mais aveugle aux défauts qui ne pèsent presque rien à l’échelle de l’image.',
    color: 'var(--color-sky)',
  },
  B_local: {
    key: 'B_local',
    code: 'Bₗ',
    name: 'Score local par régions',
    tagline: 'Le maximum des scores de patchs.',
    desc: 'Sensible aux petites zones anormales, au prix de fausses alertes sur les ombres et reflets normaux.',
    color: 'var(--color-coral)',
  },
  B_mean: {
    key: 'B_mean',
    code: 'Bₘ',
    name: 'Moyenne des régions',
    tagline: 'La moyenne des scores de patchs.',
    desc: 'Le bruit local se compense : c’est la méthode qui sépare le mieux les anomalies des produits sains.',
    color: 'var(--color-sage)',
  },
};

export const THRESHOLD_LABELS = { P90: 'P90', P95: 'P95', 'P97.5': 'P97,5', P99: 'P99' };

export const REFERENCE_THRESHOLD = 'P95';

const COST_SCENARIOS = [
  { pi: 0.01, ratio: 1 },
  { pi: 0.01, ratio: 5 },
  { pi: 0.01, ratio: 20 },
  { pi: 0.1, ratio: 1 },
  { pi: 0.1, ratio: 5 },
  { pi: 0.1, ratio: 20 },
];

const REPLAY_PREVALENCES = [0.01, 0.05, 0.1, 0.5];
const REPLAY_PENALTY = 5;
const REPLAY_FEED_PREVALENCE = 0.05;

const TIMING_LABELS = {
  A_extraction: 'A · Extraction de caractéristiques',
  A_score: 'A · Calcul du score',
  B_extraction: 'B · Extraction par régions',
  B_score_et_ablation: 'B · Score et ablation',
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function histogram(values, min, max, bins) {
  const counts = new Array(bins).fill(0);
  const span = max - min || 1;
  for (const value of values) {
    const index = clamp(Math.floor(((value - min) / span) * bins), 0, bins - 1);
    counts[index] += 1;
  }
  return counts;
}

function paddedRange(values, padding = 0.04) {
  const finite = values.filter(Number.isFinite);
  const rawMin = finite.length ? Math.min(...finite) : 0;
  const rawMax = finite.length ? Math.max(...finite) : 1;
  const pad = (rawMax - rawMin) * padding || 0.01;
  return { min: rawMin - pad, max: rawMax + pad };
}

function thresholdPct(value, min, max) {
  return clamp(((value - min) / (max - min || 1)) * 100, 0, 100);
}

export function thresholdRows(data, key) {
  return THRESHOLDS
    .map((name) => (data.metrics || []).find((row) => row.score === key && row.threshold_name === name))
    .filter(Boolean);
}

function scenarioLabel(pi, ratio) {
  return `${fmtPct(pi, 0)} · ×${ratio}`;
}

// 01 — Ranking of the three methods, with their four thresholds and the cost
// scenarios each method wins.
export function buildLeaderboard(data) {
  const costs = Array.isArray(data?.costs) ? data.costs : [];
  const wins = Object.fromEntries(METHOD_KEYS.map((key) => [key, []]));
  COST_SCENARIOS.forEach((scenario) => {
    const cells = costs.filter((row) => row.prevalence_pi === scenario.pi && row.C_FN === scenario.ratio);
    if (!cells.length) return;
    const best = cells.reduce((a, b) => (a.expected_cost_per_1000_items <= b.expected_cost_per_1000_items ? a : b));
    wins[best.score]?.push({
      label: scenarioLabel(scenario.pi, scenario.ratio),
      policy: THRESHOLD_LABELS[best.threshold_name] || best.threshold_name,
      cost: best.expected_cost_per_1000_items,
    });
  });
  const ranking = METHOD_KEYS.map((key) => {
    const rows = thresholdRows(data, key);
    const reference = rows.find((row) => row.threshold_name === REFERENCE_THRESHOLD) || rows[0];
    return {
      ...METHODS[key],
      auroc: reference?.AUROC_image ?? 0,
      ap: reference?.AP_image ?? 0,
      reference,
      rows,
      wins: wins[key],
    };
  }).sort((a, b) => b.auroc - a.auroc);
  return { ranking, scenarioCount: COST_SCENARIOS.length };
}

// 00 — Score landscape: mirrored histograms of the 200 test scores per method,
// with the four calibrated thresholds overlaid.
export function buildLandscape(data) {
  const predictions = Array.isArray(data?.predictions) ? data.predictions : [];
  const normals = predictions.filter((row) => row.label === 'normal');
  const anomalies = predictions.filter((row) => row.label === 'anomaly');
  const bins = 40;
  return METHOD_KEYS.map((key) => {
    const rows = thresholdRows(data, key);
    const reference = rows.find((row) => row.threshold_name === REFERENCE_THRESHOLD) || rows[0];
    const normalValues = normals.map((row) => Number(row[key])).filter(Number.isFinite);
    const anomalyValues = anomalies.map((row) => Number(row[key])).filter(Number.isFinite);
    const { min, max } = paddedRange([...normalValues, ...anomalyValues]);
    const up = histogram(normalValues, min, max, bins);
    const down = histogram(anomalyValues, min, max, bins);
    const maxCount = Math.max(1, ...up, ...down);
    return {
      ...METHODS[key],
      auroc: reference?.AUROC_image ?? 0,
      min,
      max,
      normalCount: normalValues.length,
      anomalyCount: anomalyValues.length,
      bins: up.map((count, index) => ({ up: (count / maxCount) * 100, down: (down[index] / maxCount) * 100 })),
      thresholds: rows.map((row) => ({
        name: row.threshold_name,
        label: THRESHOLD_LABELS[row.threshold_name] || row.threshold_name,
        value: row.threshold_value,
        pct: thresholdPct(row.threshold_value, min, max),
      })),
    };
  });
}

// 04 — Cost matrix: 12 policies (rows) × 6 scenarios (columns), best cell per column.
export function buildCostShowcase(data) {
  const costs = Array.isArray(data?.costs) ? data.costs : [];
  const scenarios = COST_SCENARIOS.map((scenario) => {
    const cells = costs.filter((row) => row.prevalence_pi === scenario.pi && Number(row.C_FN) === scenario.ratio);
    const max = Math.max(1, ...cells.map((row) => Number(row.expected_cost_per_1000_items) || 0));
    const best = cells.length ? cells.reduce((a, b) => (a.expected_cost_per_1000_items <= b.expected_cost_per_1000_items ? a : b)) : null;
    return {
      ...scenario,
      piLabel: fmtPct(scenario.pi, 0),
      ratioLabel: `×${scenario.ratio}`,
      max,
      bestKey: best ? `${best.score}|${best.threshold_name}` : null,
      bestCost: best ? best.expected_cost_per_1000_items : null,
      bestMethod: best ? best.score : null,
      bestThreshold: best ? best.threshold_name : null,
    };
  });
  const groups = METHOD_KEYS.map((key) => ({
    ...METHODS[key],
    rows: THRESHOLDS.map((threshold) => ({
      threshold,
      label: THRESHOLD_LABELS[threshold] || threshold,
      cells: scenarios.map((scenario) => {
        const row = costs.find((item) => item.score === key && item.threshold_name === threshold && item.prevalence_pi === scenario.pi && Number(item.C_FN) === scenario.ratio);
        const cost = row ? Number(row.expected_cost_per_1000_items) : null;
        return {
          cost,
          isBest: `${key}|${threshold}` === scenario.bestKey,
          intensity: cost === null ? 0 : clamp(cost / scenario.max, 0, 1),
        };
      }),
    })),
  }));
  return { scenarios, groups };
}

// 05 — Pre-computed production replay: 5 000 products per prevalence scenario,
// P95, penalty ×5, deterministic seed. Nothing to launch, nothing to import.
export function buildReplayShowcase(data) {
  const predictions = Array.isArray(data?.predictions) ? data.predictions : [];
  const calibration = Object.fromEntries((data.metrics || []).map((row) => [`${row.score}|${row.threshold_name}`, row.threshold_value]));
  const normalItems = predictions.filter((row) => row.label === 'normal');
  const defectItems = predictions.filter((row) => row.label === 'anomaly');
  let feed = [];
  const scenarios = REPLAY_PREVALENCES.map((pi) => {
    const run = advance(createInitialRun(), RUN_LENGTH, {
      prevalence: pi,
      threshold: REFERENCE_THRESHOLD,
      drift: 0,
      calibration,
      normalItems,
      defectItems,
    });
    if (Math.abs(pi - REPLAY_FEED_PREVALENCE) < 1e-9) feed = [...run.events];
    const methods = METHOD_KEYS.map((key) => {
      const counts = run.counts[key];
      const cost = projectedCost(counts, pi, REPLAY_PENALTY);
      return {
        ...METHODS[key],
        counts,
        alerts: counts.TP + counts.FP,
        recall: counts.TP / (counts.TP + counts.FN || 1),
        fpr: counts.FP / (counts.FP + counts.TN || 1),
        missed: counts.FN,
        falseAlarms: counts.FP,
        cost,
      };
    });
    const best = methods.reduce((a, b) => (a.cost <= b.cost ? a : b));
    return {
      pi,
      label: fmtPct(pi, 0),
      expectedDefects: Math.round(pi * RUN_LENGTH),
      methods: methods.map((method) => ({ ...method, isBest: method.key === best.key })),
      bestKey: best.key,
    };
  });
  return {
    scenarios,
    feed,
    feedPi: REPLAY_FEED_PREVALENCE,
    feedLabel: fmtPct(REPLAY_FEED_PREVALENCE, 0),
    penalty: REPLAY_PENALTY,
    threshold: REFERENCE_THRESHOLD,
    seed: INITIAL_SEED,
    runLength: RUN_LENGTH,
  };
}

// 06 — Human review: 9 prevalence/penalty rows × 3 review fees, cost per 1 000.
export function buildReviewShowcase(data) {
  const review = Array.isArray(data?.review) ? data.review : [];
  const unique = (key) => [...new Set(review.map((row) => row[key]))].sort((a, b) => a - b);
  const pis = unique('pi');
  const ratios = unique('ratio');
  const fees = unique('C_review');
  const rows = [];
  pis.forEach((pi) => {
    ratios.forEach((ratio) => {
      const entries = review.filter((row) => row.pi === pi && row.ratio === ratio);
      if (!entries.length) return;
      const base = entries[0];
      const cells = fees.map((fee) => {
        const entry = entries.find((row) => row.C_review === fee);
        if (!entry) return null;
        return {
          fee,
          feeLabel: fmt2(fee),
          cost: entry.total_cost * 1000,
          delta: entry.delta * 1000,
          saving: entry.delta < 0,
        };
      }).filter(Boolean);
      const bestCost = Math.min(...cells.map((cell) => cell.cost));
      rows.push({
        pi,
        ratio,
        piLabel: fmtPct(pi, 0),
        ratioLabel: `×${ratio}`,
        reviewRate: base.review_rate,
        autoCoverage: base.auto_coverage,
        noReview: base.no_review_P95 * 1000,
        cells: cells.map((cell) => ({ ...cell, isBest: Math.abs(cell.cost - bestCost) < 1e-9 })),
      });
    });
  });
  const allCells = rows.flatMap((row) => row.cells);
  return {
    rows,
    fees,
    feeLabels: fees.map((fee) => fmt2(fee)),
    savingCount: allCells.filter((cell) => cell.saving).length,
    totalCount: allCells.length,
  };
}

// 08 — Computation cost per phase, plus the two end-to-end chains.
export function buildTimingShowcase(data) {
  const timing = Array.isArray(data?.timing) ? data.timing : [];
  const maxP90 = Math.max(1, ...timing.map((row) => row.p90_ms));
  const phases = timing.map((row) => ({
    phase: row.phase,
    label: TIMING_LABELS[row.phase] || row.phase,
    median: row.median_ms,
    p90: row.p90_ms,
    medianPct: (row.median_ms / maxP90) * 100,
    p90Pct: (row.p90_ms / maxP90) * 100,
  }));
  const medianOf = (phase) => timing.find((row) => row.phase === phase)?.median_ms ?? 0;
  const chainA = medianOf('A_extraction') + medianOf('A_score');
  const chainB = medianOf('B_extraction') + medianOf('B_score_et_ablation');
  return { phases, chainA, chainB, ratio: chainA ? chainB / chainA : null };
}

// 02 — ROC and precision-recall curves recomputed from the 200 frozen test scores.
export function buildCurves(data) {
  const predictions = Array.isArray(data?.predictions) ? data.predictions : [];
  return METHOD_KEYS.map((key) => {
    const meta = METHODS[key];
    const rows = thresholdRows(data, key);
    const reference = rows.find((row) => row.threshold_name === REFERENCE_THRESHOLD) || rows[0];
    const sorted = predictions
      .map((row) => ({ score: Number(row[key]), y: row.label === 'anomaly' ? 1 : 0 }))
      .filter((row) => Number.isFinite(row.score))
      .sort((a, b) => b.score - a.score);
    const positives = sorted.filter((row) => row.y === 1).length || 1;
    const negatives = sorted.length - positives || 1;
    const roc = [{ fpr: 0, tpr: 0 }];
    const pr = [{ recall: 0, precision: 1 }];
    let tp = 0;
    let fp = 0;
    let index = 0;
    while (index < sorted.length) {
      const score = sorted[index].score;
      while (index < sorted.length && sorted[index].score === score) {
        if (sorted[index].y === 1) tp += 1;
        else fp += 1;
        index += 1;
      }
      roc.push({ fpr: fp / negatives, tpr: tp / positives });
      pr.push({ recall: tp / positives, precision: tp / (tp + fp || 1) });
    }
    if (roc[roc.length - 1].fpr < 1) roc.push({ fpr: 1, tpr: 1 });
    if (pr[pr.length - 1].recall < 1) pr.push({ recall: 1, precision: tp / (tp + fp || 1) });
    const markers = rows.map((row) => ({
      name: row.threshold_name,
      label: THRESHOLD_LABELS[row.threshold_name] || row.threshold_name,
      value: row.threshold_value,
      fpr: row.FPR,
      tpr: 1 - row.FNR,
      precision: row.precision_test_composition,
      recall: 1 - row.FNR,
    }));
    return {
      ...meta,
      auroc: reference?.AUROC_image ?? 0,
      ap: reference?.AP_image ?? 0,
      roc,
      pr,
      markers,
    };
  });
}

// Live threshold evaluation on the 200 test scores (strictly above the threshold, like src/metrics.py).
export function evaluateThreshold(predictions, key, threshold) {
  let TP = 0;
  let FP = 0;
  let TN = 0;
  let FN = 0;
  for (const row of predictions || []) {
    const flagged = Number(row[key]) > threshold;
    const positive = row.label === 'anomaly';
    if (positive && flagged) TP += 1;
    else if (positive) FN += 1;
    else if (flagged) FP += 1;
    else TN += 1;
  }
  const recall = TP + FN ? TP / (TP + FN) : 0;
  const fpr = FP + TN ? FP / (FP + TN) : 0;
  const fnr = FN + TP ? FN / (FN + TP) : 0;
  return {
    TP,
    FP,
    TN,
    FN,
    recall,
    fpr,
    fnr,
    precision: TP + FP ? TP / (TP + FP) : null,
    alerts: TP + FP,
  };
}

// Flat list of the 12 calibrated policies with their error rates, ready for the cost lab.
export function buildCostPolicies(data) {
  return (data?.metrics || []).map((row) => ({
    ...METHODS[row.score],
    // METHODS[key].key is the bare method key; the cost lab needs one key per policy.
    key: `${row.score}|${row.threshold_name}`,
    method: row.score,
    threshold: row.threshold_name,
    thresholdLabel: THRESHOLD_LABELS[row.threshold_name] || row.threshold_name,
    thresholdValue: row.threshold_value,
    fnr: row.FNR,
    fpr: row.FPR,
    recall: 1 - row.FNR,
    precision: row.precision_test_composition,
    auroc: row.AUROC_image,
    ap: row.AP_image,
  }));
}

export const COST_PRESETS = {
  prevalence: [0.01, 0.05, 0.1, 0.2, 0.5],
  ratio: [1, 5, 20],
};
