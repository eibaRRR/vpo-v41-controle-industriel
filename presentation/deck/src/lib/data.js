// Deck-facing data module: binds the frozen payload to the pure derivations.
import raw from '../../public/data.json';
import {
  METHOD_KEYS,
  THRESHOLDS,
  THRESHOLD_LABELS,
  REFERENCE_THRESHOLD,
  METHODS,
  COST_SCENARIOS,
  TIMING_LABELS,
  CASE_NOTES,
  SHORT_CASE_NOTES,
  findMetric,
  getThresholdRows,
  getCost as findCost,
  buildCostShowcase,
  buildCurves,
  buildReviewShowcase,
  buildTimingShowcase,
  getFreezeGap,
  getPilot as findPilot,
  pilotPairs,
  getCaseAssets as findCaseAssets,
  getPilotAssets as findPilotAssets,
} from './showcase.js';
import { fmt0, fmt1, fmt2, fmt3, fmt4, fmtPct, formatBytes } from './format.js';

export { fmt0, fmt1, fmt2, fmt3, fmt4, fmtPct, formatBytes };
export const data = raw;

export {
  METHOD_KEYS,
  THRESHOLDS,
  THRESHOLD_LABELS,
  REFERENCE_THRESHOLD,
  METHODS,
  COST_SCENARIOS,
  TIMING_LABELS,
  CASE_NOTES,
  SHORT_CASE_NOTES,
  buildCostShowcase,
  buildCurves,
  buildReviewShowcase,
  buildTimingShowcase,
  getFreezeGap,
  pilotPairs,
};

export const getCaseAssets = (imageId) => findCaseAssets(raw, imageId);
export const getPilotAssets = (imageId = 'Normal_0714.JPG') => findPilotAssets(raw, imageId);
export const getMetric = (score, threshold = REFERENCE_THRESHOLD) => findMetric(raw, score, threshold);
export const thresholdRows = (score) => getThresholdRows(raw, score);
export const getCost = (score, threshold, pi, ratio) => findCost(raw, score, threshold, pi, ratio);
export const getPilot = (imageId = 'Normal_0714.JPG') => findPilot(raw, imageId);

export const P95 = Object.fromEntries(METHOD_KEYS.map((key) => [key, getMetric(key, 'P95')]));

export const TIMING = buildTimingShowcase(raw);
export const FREEZE_GAP = getFreezeGap(raw);
export const COSTS = buildCostShowcase(raw);
export const REVIEW = buildReviewShowcase(raw);
export const CURVES = buildCurves(raw);
export const PILOT_PAIRS = pilotPairs(raw);
export const PILOT_0714 = getPilot('Normal_0714.JPG');
export const RESOURCES = raw.resources[0];
export const DEFECT = raw.pilotDefect;

// Case list used by slides 1 and 9, enriched with assets and notes.
export const CASES = (raw.cases || []).map((row) => ({
  ...row,
  shortId: row.image_id.replace(/\.JPG$/i, ''),
  assets: getCaseAssets(row.image_id),
  note: CASE_NOTES[row.image_id] || '',
  shortNote: SHORT_CASE_NOTES[row.image_id] || '',
}));

export const CASE_BY_ID = Object.fromEntries(CASES.map((row) => [row.image_id, row]));
