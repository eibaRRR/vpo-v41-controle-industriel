// Pure derivations from the frozen payload. No JSON import here, so Node tests
// can feed public/data.json directly and check every number shown on screen.
import { fmt2, fmtPct } from './format.js';

export const METHOD_KEYS = ['A_baseline', 'B_local', 'B_mean'];
export const THRESHOLDS = ['P90', 'P95', 'P97.5', 'P99'];
export const THRESHOLD_LABELS = { P90: 'P90', P95: 'P95', 'P97.5': 'P97,5', P99: 'P99' };
export const REFERENCE_THRESHOLD = 'P95';

export const METHODS = {
  A_baseline: {
    key: 'A_baseline',
    code: 'A',
    name: 'Texture classique',
    short: 'A · baseline',
    color: '#4a6785',
    soft: '#e8eef4',
    edge: '#c9d6e3',
    text: '#2f4b66',
  },
  B_local: {
    key: 'B_local',
    code: 'Bₗ',
    name: 'Score local par régions',
    short: 'B_local',
    color: '#a8472a',
    soft: '#f4e4dd',
    edge: '#e7c6b8',
    text: '#84351e',
  },
  B_mean: {
    key: 'B_mean',
    code: 'Bₘ',
    name: 'Moyenne des régions',
    short: 'B_mean',
    color: '#256349',
    soft: '#e2eee7',
    edge: '#bfd9cb',
    text: '#1f5140',
  },
};

export const COST_SCENARIOS = [
  { pi: 0.01, ratio: 1 },
  { pi: 0.01, ratio: 5 },
  { pi: 0.01, ratio: 20 },
  { pi: 0.1, ratio: 1 },
  { pi: 0.1, ratio: 5 },
  { pi: 0.1, ratio: 20 },
].map((scenario) => ({
  ...scenario,
  key: `${scenario.pi}|${scenario.ratio}`,
  piLabel: fmtPct(scenario.pi, 0),
  ratioLabel: `×${scenario.ratio}`,
}));

export function findMetric(source, score, threshold = REFERENCE_THRESHOLD) {
  return (source.metrics || []).find((row) => row.score === score && row.threshold_name === threshold);
}

export function getThresholdRows(source, score) {
  return THRESHOLDS.map((name) => findMetric(source, score, name)).filter(Boolean);
}

export function getCost(source, score, threshold, pi, ratio) {
  const row = (source.costs || []).find(
    (item) =>
      item.score === score &&
      item.threshold_name === threshold &&
      Math.abs(item.prevalence_pi - pi) < 1e-9 &&
      Number(item.C_FN) === ratio,
  );
  return row ? Number(row.expected_cost_per_1000_items) : null;
}

// --- Cost showcase: 12 policies × 6 scenarios -------------------------------
export function buildCostShowcase(source) {
  const costs = Array.isArray(source.costs) ? source.costs : [];
  const scenarios = COST_SCENARIOS.map((scenario) => {
    const cells = costs
      .filter((row) => Math.abs(row.prevalence_pi - scenario.pi) < 1e-9 && Number(row.C_FN) === scenario.ratio)
      .sort((a, b) => a.expected_cost_per_1000_items - b.expected_cost_per_1000_items);
    const max = Math.max(1, ...cells.map((row) => Number(row.expected_cost_per_1000_items) || 0));
    const best = cells[0] || null;
    const second = cells[1] || null;
    return {
      ...scenario,
      max,
      best,
      second,
      bestKey: best ? `${best.score}|${best.threshold_name}` : null,
      bestMethod: best?.score ?? null,
      bestThreshold: best?.threshold_name ?? null,
      bestCost: best?.expected_cost_per_1000_items ?? null,
      secondCost: second?.expected_cost_per_1000_items ?? null,
      margin: best && second ? second.expected_cost_per_1000_items - best.expected_cost_per_1000_items : null,
    };
  });

  const groups = METHOD_KEYS.map((key) => ({
    ...METHODS[key],
    rows: THRESHOLDS.map((threshold) => ({
      threshold,
      label: THRESHOLD_LABELS[threshold],
      cells: scenarios.map((scenario) => {
        const row = costs.find(
          (item) =>
            item.score === key &&
            item.threshold_name === threshold &&
            Math.abs(item.prevalence_pi - scenario.pi) < 1e-9 &&
            Number(item.C_FN) === scenario.ratio,
        );
        const cost = row ? Number(row.expected_cost_per_1000_items) : null;
        return {
          cost,
          isBest: `${key}|${threshold}` === scenario.bestKey,
          intensity: cost === null ? 0 : Math.min(1, Math.max(0, cost / scenario.max)),
        };
      }),
    })),
  }));

  const wins = Object.fromEntries(METHOD_KEYS.map((key) => [key, 0]));
  scenarios.forEach((scenario) => {
    if (scenario.bestMethod) wins[scenario.bestMethod] += 1;
  });

  return { scenarios, groups, wins };
}

// --- ROC / PR curves recomputed from the 200 frozen test scores -------------
export function buildCurves(source) {
  const predictions = Array.isArray(source.predictions) ? source.predictions : [];
  return METHOD_KEYS.map((key) => {
    const meta = METHODS[key];
    const rows = getThresholdRows(source, key);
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
    const reference = rows.find((row) => row.threshold_name === REFERENCE_THRESHOLD) || rows[0];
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

// --- Human review showcase: 9 (π × ratio) rows × 3 fees ---------------------
export function buildReviewShowcase(source) {
  const review = Array.isArray(source.review) ? source.review : [];
  const unique = (key) => [...new Set(review.map((row) => row[key]))].sort((a, b) => a - b);
  const pis = unique('pi');
  const ratios = unique('ratio');
  const fees = unique('C_review');
  const rows = [];
  pis.forEach((pi) => {
    ratios.forEach((ratio) => {
      const entries = review.filter((row) => Math.abs(row.pi - pi) < 1e-9 && row.ratio === ratio);
      if (!entries.length) return;
      const base = entries[0];
      const cells = fees
        .map((fee) => {
          const entry = entries.find((row) => Math.abs(row.C_review - fee) < 1e-9);
          if (!entry) return null;
          return {
            fee,
            feeLabel: fmt2(fee),
            cost: entry.total_cost * 1000,
            delta: entry.delta * 1000,
            saving: entry.delta < 0,
            reviewed: entry.reviewed,
            reviewRate: entry.review_rate,
            N: entry.N,
            FP: entry.FP,
            FN: entry.FN,
            autoCoverage: entry.auto_coverage,
          };
        })
        .filter(Boolean);
      const bestCost = Math.min(...cells.map((cell) => cell.cost));
      rows.push({
        pi,
        ratio,
        key: `${pi}|${ratio}`,
        piLabel: fmtPct(pi, 0),
        ratioLabel: `×${ratio}`,
        isTest: Math.abs(pi - 0.5) < 1e-9,
        reviewRate: base.review_rate,
        autoCoverage: base.auto_coverage,
        reviewed: base.reviewed,
        N: base.N,
        FP: base.FP,
        FN: base.FN,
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

// --- Computation timing ------------------------------------------------------
export const TIMING_LABELS = {
  A_extraction: 'A · Extraction de caractéristiques',
  A_score: 'A · Calcul du score',
  B_extraction: 'B · Extraction par régions',
  B_score_et_ablation: 'B · Score et ablation',
};

export function buildTimingShowcase(source) {
  const timing = Array.isArray(source.timing) ? source.timing : [];
  const maxP90 = Math.max(1, ...timing.map((row) => row.p90_ms));
  const phases = timing.map((row) => ({
    phase: row.phase,
    label: TIMING_LABELS[row.phase] || row.phase,
    short: row.phase.startsWith('A') ? 'A' : 'B',
    median: row.median_ms,
    p90: row.p90_ms,
    medianPct: (row.median_ms / maxP90) * 100,
    p90Pct: (row.p90_ms / maxP90) * 100,
  }));
  const medianOf = (phase) => timing.find((row) => row.phase === phase)?.median_ms ?? 0;
  const p90Of = (phase) => timing.find((row) => row.phase === phase)?.p90_ms ?? 0;
  const chainA = medianOf('A_extraction') + medianOf('A_score');
  const chainB = medianOf('B_extraction') + medianOf('B_score_et_ablation');
  const chainAP90 = p90Of('A_extraction') + p90Of('A_score');
  const chainBP90 = p90Of('B_extraction') + p90Of('B_score_et_ablation');
  return {
    phases,
    maxP90,
    chainA,
    chainB,
    chainAP90,
    chainBP90,
    ratio: chainA ? chainB / chainA : null,
  };
}

// --- Pilot rows ---------------------------------------------------------------
export function getPilot(source, imageId = 'Normal_0714.JPG') {
  const all = Array.isArray(source.pilot) ? source.pilot : [];
  const rows = all.filter((row) => row.image_id === imageId);
  return {
    original: rows.find((row) => row.type === 'original') || null,
    copie: rows.find((row) => row.type === 'copie') || null,
    ids: [...new Set(all.map((row) => row.image_id))],
  };
}

export function pilotPairs(source) {
  return [...new Set((source.pilot || []).map((row) => row.image_id))].map((id) => getPilot(source, id));
}

// --- Case gallery -------------------------------------------------------------
export const CASE_NOTES = {
  'Normal_0811.JPG': 'Grandes ombres autour d’une cire conforme : le score de patch dépasse P95.',
  'Normal_0488.JPG': 'Arcs sombres près des mèches, proches d’une variation locale normale.',
  'Anomaly_000.JPG': 'Marque discrète près de la mèche : moins de 0,1 % de la surface.',
  'Anomaly_003.JPG': 'Zone irrégulière à la base de la mèche, aspect déjà variable sur les normales.',
  'Anomaly_005.JPG': 'Fine marque brune près du bord, atténuée par le moyennage local.',
  'Anomaly_007.JPG': 'Tache sombre sur une mèche : 0,0026 sous le seuil P95.',
  'Anomaly_008.JPG': 'Tache diffuse près de la mèche, texture proche de la cire environnante.',
  'Anomaly_010.JPG': 'Marques le long du bord gauche ; le masque couvre surtout du fond normal.',
  'Anomaly_011.JPG': 'Contour inférieur irrégulier, confondu avec l’ombre et la silhouette.',
  'Anomaly_012.JPG': 'Petite encoche contre le fond sombre, difficile à distinguer.',
};

export const SHORT_CASE_NOTES = {
  'Normal_0811.JPG': 'Ombres sur cire conforme',
  'Normal_0488.JPG': 'Arcs sombres près des mèches',
  'Anomaly_000.JPG': 'Marque < 0,1 % de l’image',
  'Anomaly_003.JPG': 'Base de mèche irrégulière',
  'Anomaly_005.JPG': 'Fine marque brune au bord',
  'Anomaly_007.JPG': 'À 0,0026 sous le seuil P95',
  'Anomaly_008.JPG': 'Tache diffuse, texture proche',
  'Anomaly_010.JPG': 'Bord gauche, masque sur le fond',
  'Anomaly_011.JPG': 'Contour bas irrégulier',
  'Anomaly_012.JPG': 'Encoche contre fond sombre',
};

export function getCaseAssets(source, imageId) {
  const map = source.imageAssets || {};
  const isAnomaly = /^Anomaly/i.test(imageId);
  const folder = isAnomaly ? 'Anomaly' : 'Normal';
  const stem = imageId.replace(/^(Anomaly|Normal)_/i, '').replace(/\.JPG$/i, '');
  const image = map[`candle/Data/Images/${folder}/${stem}.JPG`] || null;
  const mask = isAnomaly ? map[`candle/Data/Masks/Anomaly/${stem}.png`] || null : null;
  return { image, mask };
}

export function getPilotAssets(source, imageId = 'Normal_0714.JPG') {
  const map = source.pilotAssets || {};
  return {
    original: map[`${imageId}|original`] || null,
    copie: map[`${imageId}|copie`] || null,
  };
}

// --- Freeze chronology --------------------------------------------------------
// Floor to whole seconds so the label matches the two displayed UTC timestamps
// (12:18:34 -> 12:20:31 = 1 min 57 s).
export function getFreezeGap(source) {
  const meta = source.meta || {};
  const start = Date.parse(meta.frozenAt);
  const end = Date.parse(meta.evaluatedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  const seconds = Math.floor((end - start) / 1000);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return {
    seconds,
    minutes,
    rest,
    label: minutes > 0 ? `${minutes} min ${String(rest).padStart(2, '0')} s` : `${rest} s`,
  };
}
