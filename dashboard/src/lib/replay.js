// Pure replay, calibration and CSV logic for the production replay simulator.
// Kept free of React and DOM APIs so it can be unit-tested with `node --test`.

export const METHOD_KEYS = ['A_baseline', 'B_local', 'B_mean'];
export const THRESHOLDS = ['P90', 'P95', 'P97.5', 'P99'];
export const RUN_LENGTH = 5000;
export const INITIAL_SEED = 41;
export const MAX_EVENTS = 14;
export const MAX_CSV_BYTES = 5 * 1024 * 1024;
export const MAX_CSV_ROWS = 50000;

const NORMAL_LABELS = ['normal', 'n', 'ok'];
const ANOMALY_LABELS = ['anomaly', 'defect', 'ng'];
const SCORE_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

export function nextRandom(seed) {
  const value = (seed * 48271) % 2147483647;
  return { seed: value, value: value / 2147483647 };
}

export function createInitialRun() {
  const counts = Object.fromEntries(METHOD_KEYS.map((key) => [key, { TP: 0, FP: 0, TN: 0, FN: 0 }]));
  return { seen: 0, seed: INITIAL_SEED, counts, events: [], latest: null };
}

// Percentile thresholds (P90..P99) calibrated on a set of normal-product scores,
// using linear interpolation between ranks like NumPy's default `linear` method.
export function computeCalibration(rows) {
  const result = {};
  METHOD_KEYS.forEach((key) => {
    const sorted = rows.map((item) => Number(item[key])).filter(Number.isFinite).sort((a, b) => a - b);
    if (!sorted.length) {
      THRESHOLDS.forEach((name) => { result[`${key}|${name}`] = NaN; });
      return;
    }
    THRESHOLDS.forEach((name) => {
      const position = (sorted.length - 1) * (Number(name.slice(1)) / 100);
      const lower = Math.floor(position);
      const upper = Math.ceil(position);
      result[`${key}|${name}`] = sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
    });
  });
  return result;
}

// Advance the replay by `count` products at most, stopping at RUN_LENGTH.
// Each product is drawn with replacement: first draw decides the label from the
// simulated prevalence, second draw picks a measured score row from that pool.
export function advance(previous, count, settings) {
  if (previous.seen >= RUN_LENGTH) return previous;
  const next = { ...previous, counts: { ...previous.counts }, events: [...previous.events] };
  for (let index = 0; index < count && next.seen < RUN_LENGTH; index += 1) {
    let random = nextRandom(next.seed);
    next.seed = random.seed;
    const isDefect = random.value < settings.prevalence;
    const pool = isDefect ? settings.defectItems : settings.normalItems;
    if (!pool.length) break;
    random = nextRandom(next.seed);
    next.seed = random.seed;
    const item = pool[Math.floor(random.value * pool.length)];
    const decisions = {};
    METHOD_KEYS.forEach((key) => {
      const baseThreshold = settings.calibration[`${key}|${settings.threshold}`];
      const score = Number(item[key]);
      const adjusted = score * (1 + settings.drift / 100);
      const flagged = Number.isFinite(baseThreshold) && adjusted > baseThreshold;
      decisions[key] = { score, adjusted, flagged };
      const kind = isDefect ? (flagged ? 'TP' : 'FN') : (flagged ? 'FP' : 'TN');
      next.counts[key] = { ...next.counts[key], [kind]: next.counts[key][kind] + 1 };
    });
    next.seen += 1;
    const event = { id: item.image_id, label: item.label, decisions, number: next.seen };
    next.latest = event;
    next.events.push(event);
    if (next.events.length > MAX_EVENTS) next.events.shift();
  }
  return next;
}

// Projected cost per 1 000 inspections: a missed defect costs `penalty` times a
// false alarm (which triggers one human review).
export function projectedCost(counts, prevalence, penalty) {
  const positiveTotal = counts.TP + counts.FN;
  const normalTotal = counts.TN + counts.FP;
  if (!positiveTotal || !normalTotal) return null;
  return 1000 * (prevalence * (counts.FN / positiveTotal) * penalty + (1 - prevalence) * (counts.FP / normalTotal));
}

export function parseDelimitedRows(text) {
  if (typeof text !== 'string') throw new Error('Fichier CSV illisible : contenu texte attendu.');
  if (text.length > MAX_CSV_BYTES) {
    throw new Error('Fichier trop volumineux : limite de 5 Mo. Découpez ou échantillonnez vos données avant import.');
  }
  const delimiters = [',', ';', '\t'];
  let delimiter = ',';
  let bestCount = -1;
  let quoted = false;
  const counts = new Map(delimiters.map((item) => [item, 0]));
  for (let index = 0; index < text.length && text[index] !== '\n' && text[index] !== '\r'; index += 1) {
    if (text[index] === '"') {
      if (quoted && text[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && counts.has(text[index])) counts.set(text[index], counts.get(text[index]) + 1);
  }
  for (const [candidate, count] of counts) if (count > bestCount) { delimiter = candidate; bestCount = count; }
  const rows = [];
  let cells = [];
  let cell = '';
  quoted = false;
  const pushRow = () => {
    cells.push(cell.trim());
    if (cells.some((value) => value !== '')) {
      rows.push(cells);
      if (rows.length > MAX_CSV_ROWS + 1) {
        throw new Error(`Fichier trop volumineux : limite de ${MAX_CSV_ROWS.toLocaleString('fr-FR')} lignes de données.`);
      }
    }
    cells = [];
    cell = '';
  };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { cell += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell.length === 0) quoted = true;
    else if (char === delimiter) { cells.push(cell.trim()); cell = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      pushRow();
    } else cell += char;
  }
  if (quoted) throw new Error('Fichier délimité invalide : guillemet ouvrant sans fermeture.');
  if (cell.length || cells.length) pushRow();
  if (rows.length < 2) throw new Error('Le fichier doit contenir une ligne d’en-tête et au moins une ligne de données.');
  const headers = rows[0].map((value) => value.replace(/^\uFEFF/, '').trim());
  if (headers.length < 2) throw new Error('La ligne d’en-tête doit contenir au moins deux colonnes.');
  const seenHeaders = new Map();
  for (const header of headers) {
    const key = header.toLowerCase();
    seenHeaders.set(key, (seenHeaders.get(key) || 0) + 1);
  }
  const duplicateHeaders = [...seenHeaders].filter(([, count]) => count > 1).map(([header]) => header);
  if (duplicateHeaders.length) {
    throw new Error(`Colonnes en double dans l’en-tête : ${duplicateHeaders.join(', ')}.`);
  }
  rows.slice(1).forEach((values, index) => {
    if (values.length !== headers.length) {
      throw new Error(
        `Ligne ${index + 2} : ${values.length} colonne(s) au lieu de ${headers.length}. ` +
          'Si les décimales utilisent la virgule, séparez les colonnes par un point-virgule (;) ou une tabulation ; ' +
          'sinon écrivez les décimales avec un point.'
      );
    }
  });
  return { headers, rows: rows.slice(1) };
}

function parseScore(raw) {
  const text = String(raw ?? '').trim().replace(',', '.');
  if (!text || !SCORE_PATTERN.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function readScoreColumns(rows, headers, includeLabel) {
  const normalizedHeaders = headers.map((header) => header.toLowerCase());
  const required = includeLabel ? ['image_id', 'label', 'A_baseline', 'B_local', 'B_mean'] : ['image_id', 'A_baseline', 'B_local', 'B_mean'];
  const indices = Object.fromEntries(required.map((key) => [key, normalizedHeaders.indexOf(key.toLowerCase())]));
  const missing = required.filter((key) => indices[key] < 0);
  if (missing.length) throw new Error(`Colonnes manquantes : ${missing.join(', ')}.`);
  let skipped = 0;
  const seenIds = new Map();
  const result = [];
  for (const values of rows) {
    const rawId = String(values[indices.image_id] ?? '').trim();
    const rawLabel = includeLabel ? String(values[indices.label] ?? '').trim().toLowerCase() : 'normal';
    const label = NORMAL_LABELS.includes(rawLabel) ? 'normal' : ANOMALY_LABELS.includes(rawLabel) ? 'anomaly' : rawLabel;
    const scores = METHOD_KEYS.map((key) => parseScore(values[indices[key]]));
    if (!rawId || (includeLabel && !['normal', 'anomaly'].includes(label)) || scores.some((value) => value === null)) {
      skipped += 1;
      continue;
    }
    seenIds.set(rawId, (seenIds.get(rawId) || 0) + 1);
    result.push({ image_id: rawId, label, A_baseline: scores[0], B_local: scores[1], B_mean: scores[2] });
  }
  const duplicates = [...seenIds].filter(([, count]) => count > 1).map(([id]) => id);
  return { rows: result, skipped, duplicates };
}

function assertNoDuplicates(duplicates) {
  if (!duplicates.length) return;
  const shown = duplicates.slice(0, 5).join(', ');
  const more = duplicates.length > 5 ? ` (+${duplicates.length - 5} autre${duplicates.length - 5 > 1 ? 's' : ''})` : '';
  throw new Error(`Identifiants image_id en double : ${shown}${more}. Chaque produit doit apparaître une seule fois.`);
}

export function parseScoreCsv(text) {
  const parsed = parseDelimitedRows(text);
  const result = readScoreColumns(parsed.rows, parsed.headers, true);
  if (result.skipped > 0) throw new Error(`${result.skipped} ligne(s) d’évaluation invalide(s). Corrigez les scores manquants, l’identifiant ou l’étiquette puis réimportez.`);
  assertNoDuplicates(result.duplicates);
  const normalCount = result.rows.filter((row) => row.label === 'normal').length;
  const anomalyCount = result.rows.length - normalCount;
  if (normalCount < 20 || anomalyCount < 1) {
    throw new Error(
      'Le jeu d’évaluation doit contenir au moins 20 produits normaux (pour recalculer les seuils) et au moins une anomalie.'
    );
  }
  return { ...result, normalCount, anomalyCount, smallSample: result.rows.length < 100 };
}

export function parseCalibrationCsv(text) {
  const parsed = parseDelimitedRows(text);
  if (parsed.headers.some((header) => header.toLowerCase() === 'label')) {
    throw new Error(
      'La calibration ne doit pas contenir de colonne label : fournissez uniquement des produits normaux (image_id, A_baseline, B_local, B_mean).'
    );
  }
  const result = readScoreColumns(parsed.rows, parsed.headers, false);
  if (result.skipped > 0) throw new Error(`${result.skipped} ligne(s) de calibration invalide(s). Corrigez les valeurs puis réimportez.`);
  assertNoDuplicates(result.duplicates);
  if (result.rows.length < 20) throw new Error('Le jeu de calibration doit contenir au moins 20 lignes de produits normaux.');
  return result;
}

const NUMERIC_TEXT = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

// Spreadsheet formula injection guard: neutralise text cells beginning with
// =, +, @ or a non-numeric minus, without touching plain signed numbers.
function guardFormula(text) {
  const head = text.replace(/^[\s\u0000-\u001f]+/, '');
  const guarded = /^[=+@]/.test(head)
    || (head.startsWith('-') && !NUMERIC_TEXT.test(text.trim()))
    || /^[\t\r\n]/.test(text);
  return guarded ? `'${text}` : text;
}

function escapeCsvCell(value) {
  const text = guardFormula(value === null || value === undefined ? '' : String(value));
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// UTF-8 BOM + CRLF RFC 4180-style CSV, used by every footer export.
export function toCsv(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(','), ...rows.map((row) => headers.map((key) => escapeCsvCell(row[key])).join(','))];
  return `\uFEFF${lines.join('\r\n')}`;
}
