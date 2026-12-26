import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  METHOD_KEYS,
  RUN_LENGTH,
  advance,
  computeCalibration,
  createInitialRun,
  parseCalibrationCsv,
  parseDelimitedRows,
  parseScoreCsv,
  projectedCost,
  toCsv,
} from '../src/lib/replay.js';

const data = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url), 'utf8'));
const reportCalibration = Object.fromEntries(data.metrics.map((row) => [`${row.score}|${row.threshold_name}`, row.threshold_value]));

function settingsFor(rows, overrides = {}) {
  return {
    prevalence: 0.05,
    threshold: 'P95',
    drift: 0,
    calibration: reportCalibration,
    normalItems: rows.filter((row) => row.label === 'normal'),
    defectItems: rows.filter((row) => row.label === 'anomaly'),
    ...overrides,
  };
}

// Build a valid evaluation file with at least 20 normals and one anomaly.
function evaluationCsv({ normals = 20, anomalies = 1, delimiter = ',', decimal = '.' } = {}) {
  const d = decimal;
  const header = ['image_id', 'label', 'A_baseline', 'B_local', 'B_mean'].join(delimiter);
  const lines = [header];
  for (let index = 0; index < normals; index += 1) {
    lines.push([`n-${index}`, 'normal', `0${d}03`, `0${d}25`, `0${d}14`].join(delimiter));
  }
  for (let index = 0; index < anomalies; index += 1) {
    lines.push([`a-${index}`, 'anomaly', `0${d}08`, `0${d}61`, `0${d}19`].join(delimiter));
  }
  return lines.join('\n');
}

test('parseScoreCsv accepts comma CSV with BOM, quoted ids and alias labels', () => {
  const rows = Array.from({ length: 20 }, (_, index) => `piece-${index},normal,0.03,0.25,0.14`);
  rows[0] = '"piece,001",OK,0.03,0.25,0.14';
  const text = `\uFEFFimage_id,label,A_baseline,B_local,B_mean\r\n${rows.join('\r\n')}\r\npiece-x,defect,0.08,0.61,0.19\r\n`;
  const result = parseScoreCsv(text);
  assert.equal(result.rows.length, 21);
  assert.equal(result.normalCount, 20);
  assert.equal(result.anomalyCount, 1);
  assert.equal(result.skipped, 0);
  assert.equal(result.rows[0].image_id, 'piece,001');
  assert.equal(result.rows[0].label, 'normal');
  assert.equal(result.rows[20].label, 'anomaly');
  assert.equal(result.smallSample, true);
});

test('parseScoreCsv accepts semicolon and TSV files with French decimal commas', () => {
  const semi = parseScoreCsv(evaluationCsv({ delimiter: ';', decimal: ',' }));
  assert.equal(semi.rows.length, 21);
  assert.equal(semi.normalCount, 20);
  assert.ok(Math.abs(semi.rows[0].B_local - 0.25) < 1e-12);
  assert.ok(Math.abs(semi.rows[20].A_baseline - 0.08) < 1e-12);

  const tsv = parseScoreCsv(evaluationCsv({ delimiter: '\t', decimal: ',' }));
  assert.equal(tsv.rows.length, 21);
  assert.equal(tsv.anomalyCount, 1);
  assert.ok(Math.abs(tsv.rows[20].B_local - 0.61) < 1e-12);
});

test('parseScoreCsv rejects comma-separated files with decimal commas instead of mangling scores', () => {
  const text = 'image_id,label,A_baseline,B_local,B_mean\n'
    + 'p1,normal,0,03,0,25,0,14\n';
  assert.throws(() => parseScoreCsv(text), /Ligne 2 : 8 colonne\(s\) au lieu de 5/);
  assert.throws(() => parseScoreCsv(text), /point-virgule \(;\) ou une tabulation/);
});

test('parseScoreCsv rejects invalid rows, missing columns, too few normals and unclosed quotes', () => {
  const invalid = 'image_id,label,A_baseline,B_local,B_mean\n'
    + 'p1,normal,0.03,0.25,0.14\n'
    + 'p2,anomaly,abc,0.6,0.2\n'
    + 'p3,peut-etre,0.04,0.3,0.15\n'
    + ',normal,0.05,0.31,0.16\n';
  assert.throws(() => parseScoreCsv(invalid), /3 ligne\(s\) d’évaluation invalide\(s\)/);

  assert.throws(() => parseScoreCsv('image_id,label,A_baseline,B_local\np1,normal,0.03,0.25\np2,anomaly,0.07,0.66\n'), /Colonnes manquantes : B_mean/);

  // A single normal is not enough to recalibrate P90..P99.
  assert.throws(() => parseScoreCsv(evaluationCsv({ normals: 1, anomalies: 1 })), /au moins 20 produits normaux/);
  assert.throws(() => parseScoreCsv(evaluationCsv({ normals: 19, anomalies: 1 })), /au moins 20 produits normaux/);
  assert.throws(() => parseScoreCsv(evaluationCsv({ normals: 20, anomalies: 0 })), /au moins une anomalie/);

  assert.throws(() => parseScoreCsv('image_id,label,A_baseline,B_local,B_mean\n"p1,normal,0.03,0.25,0.14\n'), /guillemet ouvrant sans fermeture/);
});

test('parseScoreCsv flags small samples under 100 rows but not larger ones', () => {
  const small = parseScoreCsv(evaluationCsv({ normals: 20, anomalies: 1 }));
  assert.equal(small.smallSample, true);
  const large = parseScoreCsv(evaluationCsv({ normals: 100, anomalies: 10 }));
  assert.equal(large.rows.length, 110);
  assert.equal(large.smallSample, false);
});

test('parseCalibrationCsv requires at least 20 valid normal rows without a label column', () => {
  const header = 'image_id,A_baseline,B_local,B_mean';
  const rows = (count, value = '0.25') => Array.from({ length: count }, (_, index) => `cal-${index},0.03,${value},0.14`);
  assert.equal(parseCalibrationCsv([header, ...rows(20)].join('\n')).rows.length, 20);
  assert.throws(() => parseCalibrationCsv([header, ...rows(19)].join('\n')), /au moins 20 lignes/);
  assert.throws(() => parseCalibrationCsv([header, ...rows(20), 'cal-x,0.03,NaN,0.14'].join('\n')), /1 ligne\(s\) de calibration invalide\(s\)/);
});

test('computeCalibration interpolates percentiles on the normal scores', () => {
  const rows = Array.from({ length: 21 }, (_, index) => ({ A_baseline: index, B_local: index * 2, B_mean: index / 10 }));
  const calibration = computeCalibration(rows);
  // 21 values 0..20: P90 -> rank 18, P95 -> rank 19, P99 -> rank 19.8
  assert.equal(calibration['A_baseline|P90'], 18);
  assert.equal(calibration['A_baseline|P95'], 19);
  assert.ok(Math.abs(calibration['A_baseline|P99'] - 19.8) < 1e-12);
  assert.equal(calibration['B_local|P95'], 38);
  // 101 values 0..100: P97.5 -> position 97.5 -> halfway between 97 and 98
  const fine = Array.from({ length: 101 }, (_, index) => ({ A_baseline: index, B_local: index, B_mean: index }));
  assert.equal(computeCalibration(fine)['A_baseline|P97.5'], 97.5);
});

test('advance is deterministic and reconciles counts on the 5 000-product replay', () => {
  const settings = settingsFor(data.predictions);
  let run = createInitialRun();
  for (let batch = 0; batch < 250; batch += 1) run = advance(run, 20, settings);

  assert.equal(run.seen, RUN_LENGTH);
  assert.equal(run.events.length, 14);
  assert.equal(run.latest.id, 'Normal_0297.JPG');
  assert.deepEqual(run.counts, {
    A_baseline: { TP: 94, FP: 315, TN: 4446, FN: 145 },
    B_local: { TP: 115, FP: 77, TN: 4684, FN: 124 },
    B_mean: { TP: 190, FP: 362, TN: 4399, FN: 49 },
  });
  for (const key of METHOD_KEYS) {
    const counts = run.counts[key];
    assert.equal(counts.TP + counts.FP + counts.TN + counts.FN, RUN_LENGTH);
    assert.equal(counts.TP + counts.FN, 239, 'same simulated defect draws for every method');
  }
  // Replaying past the end is a no-op.
  assert.equal(advance(run, 10, settings), run);
});

test('advance flags strictly above the threshold, never at equality', () => {
  const calibration = { 'A_baseline|P95': 0.5, 'B_local|P95': 0.5, 'B_mean|P95': 0.5 };
  const normal = { image_id: 'n1', label: 'normal', A_baseline: 0.5, B_local: 0.5, B_mean: 0.5 };
  const defect = { image_id: 'd1', label: 'anomaly', A_baseline: 0.5, B_local: 0.9, B_mean: 0.9 };
  const base = { threshold: 'P95', drift: 0, calibration, normalItems: [normal], defectItems: [defect] };

  const atThreshold = advance(createInitialRun(), 1, { ...base, prevalence: 0 });
  assert.equal(atThreshold.latest.label, 'normal');
  for (const key of METHOD_KEYS) {
    assert.equal(atThreshold.latest.decisions[key].flagged, false, `${key} equal to threshold must not alert`);
    assert.equal(atThreshold.counts[key].FP, 0);
    assert.equal(atThreshold.counts[key].TN, 1);
  }

  const above = advance(createInitialRun(), 1, { ...base, prevalence: 0, drift: 1 });
  for (const key of METHOD_KEYS) {
    assert.equal(above.latest.decisions[key].flagged, true);
    assert.equal(above.counts[key].FP, 1);
  }

  // A defect exactly at the threshold is missed (FN), not detected.
  const defectAtThreshold = { ...defect, A_baseline: 0.5, B_local: 0.5, B_mean: 0.5 };
  const missed = advance(createInitialRun(), 1, { ...base, prevalence: 1, defectItems: [defectAtThreshold] });
  assert.equal(missed.latest.label, 'anomaly');
  for (const key of METHOD_KEYS) {
    assert.equal(missed.latest.decisions[key].flagged, false);
    assert.equal(missed.counts[key].FN, 1);
    assert.equal(missed.counts[key].TP, 0);
  }
});

test('advance applies prevalence, threshold, drift and penalty consistently', () => {
  const calibration = computeCalibration(data.predictions.filter((row) => row.label === 'normal'));
  const settings = settingsFor(data.predictions, { prevalence: 0.5, threshold: 'P99', drift: 10, penalty: 20, calibration });
  const run = advance(createInitialRun(), 30, settings);
  assert.deepEqual(run.counts, {
    A_baseline: { TP: 1, FP: 0, TN: 15, FN: 14 },
    B_local: { TP: 8, FP: 0, TN: 15, FN: 7 },
    B_mean: { TP: 13, FP: 2, TN: 13, FN: 2 },
  });
  assert.equal(run.latest.id, 'Anomaly_068.JPG');
  assert.ok(Math.abs(run.latest.decisions.B_local.adjusted - 0.892) < 0.001);
  assert.equal(run.latest.decisions.B_local.flagged, true);
  assert.equal(run.latest.decisions.A_baseline.flagged, false);
  assert.ok(Math.abs(projectedCost(run.counts.B_mean, 0.5, 20) - 1400) < 1e-9);
  assert.ok(Math.abs(projectedCost(run.counts.A_baseline, 0.5, 20) - 9333.333333333334) < 1e-6);
});

test('projectedCost returns null until both classes have been observed', () => {
  assert.equal(projectedCost({ TP: 1, FN: 0, FP: 0, TN: 0 }, 0.05, 5), null);
  assert.equal(projectedCost({ TP: 0, FN: 0, FP: 0, TN: 1 }, 0.05, 5), null);
  assert.equal(projectedCost({ TP: 0, FN: 1, FP: 1, TN: 3 }, 0.05, 5), 487.5);
});

test('parseDelimitedRows enforces the 5 MiB and 50 000-row limits', () => {
  assert.throws(() => parseDelimitedRows('a'.repeat(MAX_CSV_BYTES + 1)), /limite de 5 Mo/);
  assert.throws(() => parseScoreCsv('a'.repeat(MAX_CSV_BYTES + 1)), /limite de 5 Mo/);
  const overflow = `h1,h2\n${'a,b\n'.repeat(MAX_CSV_ROWS + 1)}`;
  assert.throws(() => parseDelimitedRows(overflow), /limite de 50\s000 lignes de données/);
  // Exactly MAX_CSV_ROWS data rows plus the header remain accepted.
  const atLimit = parseDelimitedRows(`h1,h2\n${'a,b\n'.repeat(MAX_CSV_ROWS)}`);
  assert.equal(atLimit.rows.length, MAX_CSV_ROWS);
  assert.deepEqual(atLimit.rows[atLimit.rows.length - 1], ['a', 'b']);
});

test('parseDelimitedRows rejects duplicate headers, ragged rows, empty text and blank-only content', () => {
  assert.throws(() => parseDelimitedRows('image_id,label,IMAGE_ID\np1,normal,0.03\n'), /Colonnes en double dans l’en-tête : image_id/);
  assert.throws(() => parseDelimitedRows('a,b\n1,2,3\n'), /Ligne 2 : 3 colonne\(s\) au lieu de 2/);
  const header = 'image_id,label,A_baseline,B_local,B_mean';
  assert.throws(() => parseScoreCsv(`${header}\np1,normal,0.03,0.25\n`), /Ligne 2 : 4 colonne\(s\) au lieu de 5/);
  assert.throws(() => parseScoreCsv(`${header}\np1,normal,0.03,0.25,0.14,9\n`), /Ligne 2 : 6 colonne\(s\) au lieu de 5/);
  assert.throws(() => parseDelimitedRows(''), /au moins une ligne de données/);
  assert.throws(() => parseDelimitedRows('a,b\n'), /au moins une ligne de données/);
  assert.throws(() => parseDelimitedRows('\n \n\n'), /au moins une ligne de données/);
  // Blank lines are skipped, whitespace around cells is trimmed.
  assert.deepEqual(parseDelimitedRows(' a , b \n\n 1 , 2 \n\n').rows, [['1', '2']]);
  // Delimiter detection ignores separators inside quoted cells and quoted cells may contain them.
  const quoted = parseDelimitedRows('"x;y";z\n"1;2";"3"\n');
  assert.deepEqual(quoted.headers, ['x;y', 'z']);
  assert.deepEqual(quoted.rows, [['1;2', '3']]);
  // A header-only line with a trailing delimiter still counts as a header, not as data.
  assert.deepEqual(parseDelimitedRows('a,b,\n1,2,3\n').rows, [['1', '2', '3']]);
});

test('CSV parsers reject duplicate image ids and malformed rows with actionable counts', () => {
  const header = 'image_id,label,A_baseline,B_local,B_mean';
  const normals = Array.from({ length: 20 }, (_, index) => `n-${index},normal,0.03,0.25,0.14`);
  const anomaly = 'a-0,anomaly,0.08,0.61,0.19';
  assert.throws(
    () => parseScoreCsv([header, ...normals, anomaly, 'a-0,normal,0.04,0.26,0.15'].join('\n')),
    /Identifiants image_id en double : a-0\. Chaque produit/
  );
  assert.throws(
    () => parseScoreCsv([header, ...normals, 'a-0,anomaly,0.08,,0.19'].join('\n')),
    /1 ligne\(s\) d’évaluation invalide\(s\)/
  );

  const calHeader = 'image_id,A_baseline,B_local,B_mean';
  const calibration = Array.from({ length: 20 }, (_, index) => `c-${index},0.03,0.25,0.14`);
  assert.throws(
    () => parseCalibrationCsv([calHeader, ...calibration, 'c-0,0.04,0.26,0.15'].join('\n')),
    /Identifiants image_id en double : c-0/
  );
  assert.throws(
    () => parseCalibrationCsv([calHeader, ...calibration, 'c-x,0.03,,0.14'].join('\n')),
    /1 ligne\(s\) de calibration invalide\(s\)/
  );
  // Non-decimal numeric syntaxes are rejected rather than coerced.
  assert.throws(
    () => parseCalibrationCsv([calHeader, ...calibration, 'c-x,0x10,0.25,0.14'].join('\n')),
    /1 ligne\(s\) de calibration invalide\(s\)/
  );
});

test('calibration refuses a label column and evaluation requires one', () => {
  assert.throws(
    () => parseCalibrationCsv('image_id,label,A_baseline,B_local,B_mean\np1,normal,0.03,0.25,0.14\n'),
    /ne doit pas contenir de colonne label/
  );
  assert.throws(
    () => parseCalibrationCsv('image_id,A_baseline,B_local,B_mean,LABEL\np1,0.03,0.25,0.14,normal\n'),
    /ne doit pas contenir de colonne label/
  );
  assert.throws(
    () => parseScoreCsv('image_id,A_baseline,B_local,B_mean\np1,0.03,0.25,0.14\n'),
    /Colonnes manquantes : label/
  );
  assert.throws(
    () => parseScoreCsv('image_id,label,A_baseline,B_mean\np1,normal,0.03,0.25\n'),
    /Colonnes manquantes : B_local/
  );
  // Headers are matched case-insensitively and tolerate surrounding spaces.
  const rows = Array.from({ length: 20 }, (_, index) => `n-${index},normal,0.03,0.25,0.14`);
  const parsed = parseScoreCsv(['image_id, label, a_baseline, B_LOCAL, b_mean', ...rows, 'a-0,anomaly,0.08,0.61,0.19'].join('\n'));
  assert.equal(parsed.rows.length, 21);
  assert.equal(parsed.rows[20].label, 'anomaly');
});

test('toCsv writes a BOM, CRLF line endings and RFC 4180 escaping with a formula guard', () => {
  const csv = toCsv([
    { image_id: 'Normal_0001.JPG', note: 'y,z', quote: 'he said "hi"', score: 0.50231218, missing: null },
    { image_id: '-cmd', note: '=1+2', quote: '@SUM(A1:A2)', score: -12.5, missing: 'line1\nline2' },
  ]);
  assert.equal(
    csv,
    '\uFEFFimage_id,note,quote,score,missing\r\n'
      + 'Normal_0001.JPG,"y,z","he said ""hi""",0.50231218,\r\n'
      + '\'-cmd,\'=1+2,\'@SUM(A1:A2),-12.5,"line1\nline2"'
  );
  // Formula-looking text is neutralised, but plain signed numbers stay numeric.
  assert.equal(
    toCsv([{ a: ' =SUM(A1)', b: '+1', c: '\t=1', d: 'safe', e: '-1,5', f: -3.5 }]),
    '\uFEFFa,b,c,d,e,f\r\n\' =SUM(A1),\'+1,\'\t=1,safe,"\'-1,5",-3.5'
  );
  // Every footer export starts with the same BOM and a CRLF header.
  const payload = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url), 'utf8'));
  const exported = toCsv(payload.predictions);
  assert.ok(exported.startsWith('\uFEFFimage_id,label,A_baseline,B_local,B_mean\r\n'));
  assert.equal(exported.split('\r\n').length, payload.predictions.length + 1);
  assert.equal(toCsv([]), '');
  assert.equal(toCsv(null), '');
});
