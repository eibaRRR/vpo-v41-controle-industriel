import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const data = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url), 'utf8'));

function readCsv(name) {
  const text = readFileSync(new URL(`../../results/${name}.csv`, import.meta.url), 'utf8').replace(/^\uFEFF/, '');
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const keys = header.split(',');
  return lines.map((line) => {
    const values = line.split(',');
    return Object.fromEntries(keys.map((key, index) => [key, values[index] ?? '']));
  });
}

function close(actual, expected, label) {
  const tolerance = Math.max(1e-9, Math.abs(expected) * 1e-9);
  assert.ok(typeof actual === 'number' && Math.abs(actual - expected) <= tolerance, `${label}: ${actual} != ${expected}`);
}

function assertMatchesCsv(rows, csvName, label) {
  const source = readCsv(csvName);
  assert.equal(rows.length, source.length, `${label}: row count`);
  source.forEach((expectedRow, rowIndex) => {
    const row = rows[rowIndex];
    for (const [key, raw] of Object.entries(expectedRow)) {
      const where = `${label}[${rowIndex}].${key}`;
      assert.ok(Object.hasOwn(row, key), `${where}: missing key`);
      if (raw === '') {
        assert.equal(row[key], null, where);
      } else if (Number.isFinite(Number(raw)) && /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(raw)) {
        close(row[key], Number(raw), where);
      } else {
        assert.equal(String(row[key]), raw, where);
      }
    }
  });
}

test('payload has the complete frozen experiment size and class balance', () => {
  assert.equal(data.meta.testSize, 200);
  assert.equal(data.meta.normalCount, 100);
  assert.equal(data.meta.anomalyCount, 100);
  assert.equal(data.metrics.length, 12);
  assert.equal(data.costs.length, 72);
  assert.equal(data.review.length, 27);
  assert.equal(data.cases.length, 10);
});

test('threshold counts reconcile and anomaly is positive', () => {
  for (const row of data.metrics) {
    assert.equal(row.TP + row.FP + row.TN + row.FN, 200);
    assert.equal(row.TP + row.FN, 100);
    assert.equal(row.FP + row.TN, 100);
    assert.ok(Math.abs(row.FPR - row.FP / 100) < 1e-12);
    assert.ok(Math.abs(row.FNR - row.FN / 100) < 1e-12);
  }
});

test('scenario and human review controls have every expected combination', () => {
  const unique = (rows, key) => new Set(rows.map((row) => row[key]));
  assert.deepEqual([...unique(data.costs, 'prevalence_pi')].sort(), [0.01, 0.1]);
  assert.deepEqual([...unique(data.costs, 'C_FN')].sort((a, b) => a - b), [1, 5, 20]);
  assert.deepEqual([...unique(data.review, 'C_review')].sort((a, b) => a - b), [0.05, 0.2, 0.5]);
  for (const row of data.review) {
    assert.ok(row.review_rate <= 0.15);
    assert.ok(row.reviewed <= Math.floor(row.N * 0.15));
  }
});

test('case images and masks are packaged locally for all displayed records', () => {
  for (const row of data.cases) {
    const imageKey = row.label === 'normal'
      ? `candle/Data/Images/Normal/${row.image_id.replace('Normal_', '')}`
      : `candle/Data/Images/Anomaly/${row.image_id.replace('Anomaly_', '')}`;
    assert.ok(data.imageAssets[imageKey], `missing image: ${imageKey}`);
    if (row.label === 'anomaly') {
      const number = row.image_id.match(/Anomaly_(\d+)/)[1].padStart(3, '0');
      assert.ok(data.imageAssets[`candle/Data/Masks/Anomaly/${number}.png`], `missing mask: ${number}`);
    }
  }
});

test('payload tables match the archived results CSV files exactly', () => {
  assertMatchesCsv(data.predictions, 'predictions_test', 'predictions');
  assertMatchesCsv(data.metrics, 'metrics_by_threshold', 'metrics');
  assertMatchesCsv(data.costs, 'cost_scenarios', 'costs');
  assertMatchesCsv(data.review, 'human_zone', 'review');
  assertMatchesCsv(data.cases, 'cases', 'cases');
  assertMatchesCsv(data.timing, 'timing', 'timing');
  assertMatchesCsv(data.validation, 'validation', 'validation');
  assertMatchesCsv(data.pilot, 'pilot', 'pilot');
  assertMatchesCsv(data.resources, 'resources', 'resources');
});

test('every indexed asset exists, file count matches 28 and nothing is orphaned', () => {
  assert.equal(Object.keys(data.imageAssets).length, 18);
  assert.equal(Object.keys(data.pilotAssets).length, 10);
  const files = readdirSync(new URL('../public/assets/', import.meta.url)).sort();
  assert.equal(files.length, 28);
  const referenced = new Set();
  for (const [key, file] of Object.entries(data.imageAssets)) {
    assert.ok(existsSync(new URL(`../public/assets/${file}`, import.meta.url)), `missing image asset for ${key}: ${file}`);
    referenced.add(file);
  }
  for (const [key, file] of Object.entries(data.pilotAssets)) {
    assert.ok(existsSync(new URL(`../public/assets/${file}`, import.meta.url)), `missing pilot asset for ${key}: ${file}`);
    referenced.add(file);
  }
  assert.deepEqual([...referenced].sort(), files);
});

test('pilot thumbnails and defect geometry are packaged and consistent', () => {
  assert.equal(data.pilot.length, 10);
  const ids = [...new Set(data.pilot.map((row) => row.image_id))];
  assert.equal(ids.length, 5);
  for (const id of ids) {
    for (const kind of ['original', 'copie']) {
      const asset = data.pilotAssets[`${id}|${kind}`];
      assert.ok(asset, `missing pilot asset: ${id} ${kind}`);
      assert.ok(existsSync(new URL(`../public/assets/${asset}`, import.meta.url)), `missing file: ${asset}`);
    }
  }
  const defect = data.pilotDefect;
  assert.deepEqual(defect, {
    x: 107,
    y: 100,
    width: 16,
    height: 16,
    cx: 114.5,
    cy: 107.5,
    imageSize: 224,
    rgb: [22, 18, 15],
  });
  assert.equal(defect.cx, defect.x + (defect.width - 1) / 2);
  assert.equal(defect.cy, defect.y + (defect.height - 1) / 2);
  assert.ok(defect.x >= 0 && defect.y >= 0);
  assert.ok(defect.x + defect.width <= defect.imageSize);
  assert.ok(defect.y + defect.height <= defect.imageSize);
});
