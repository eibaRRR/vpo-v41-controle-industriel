import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../src/lib/showcase.js';
import { fmt1, fmt4, fmtPct, formatBytes } from '../src/lib/format.js';
import { NOTES } from '../src/slides/notes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const payload = JSON.parse(fs.readFileSync(path.join(root, 'public/data.json'), 'utf8'));
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(root, rel));
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

const SLIDE_FILES = Array.from({ length: 10 }, (_, index) => `src/slides/Slide${String(index + 1).padStart(2, '0')}.jsx`);

test('payload integrity: counts, freeze and splits', () => {
  assert.equal(payload.predictions.length, 200);
  assert.equal(payload.metrics.length, 12);
  assert.equal(payload.costs.length, 72);
  assert.equal(payload.review.length, 27);
  assert.equal(payload.cases.length, 10);
  assert.equal(payload.validation.length, 180);
  assert.equal(payload.pilot.length, 10);
  assert.equal(Object.keys(payload.imageAssets).length, 18);
  assert.equal(Object.keys(payload.pilotAssets).length, 10);
  assert.equal(payload.meta.frozenAt, '2026-12-14T12:18:34.235842+00:00');
  assert.equal(payload.meta.evaluatedAt, '2026-12-14T12:20:31.937536+00:00');
  assert.equal(payload.meta.seed, 42);
  assert.equal(payload.meta.referenceThreshold, 'P95');
  const s = payload.splits;
  assert.equal(s.learning + s.validation + s.testNormal + s.testAnomaly, 1100);
  assert.equal(s.learning, 720);
  assert.equal(s.validation, 180);
  assert.equal(s.testNormal, 100);
  assert.equal(s.testAnomaly, 100);
  assert.equal(s.officialTrain, 900);
  assert.equal(s.officialTest, 200);
});

test('P95 reference table matches results/metrics_by_threshold.csv', () => {
  const expected = {
    A_baseline: { threshold: 0.049089620448648896, TP: 40, FP: 7, TN: 93, FN: 60, precision: 0.851063829787234, FNR: 0.6, FPR: 0.07, AUROC: 0.8078, AP: 0.8216898240625996 },
    B_local: { threshold: 0.4803047925233841, TP: 44, FP: 2, TN: 98, FN: 56, precision: 0.9565217391304348, FNR: 0.56, FPR: 0.02, AUROC: 0.8489, AP: 0.8590186046643169 },
    B_mean: { threshold: 0.1722426913678646, TP: 77, FP: 8, TN: 92, FN: 23, precision: 0.9058823529411765, FNR: 0.23, FPR: 0.08, AUROC: 0.9308, AP: 0.9253213781466165 },
  };
  for (const key of S.METHOD_KEYS) {
    const row = S.findMetric(payload, key, 'P95');
    const want = expected[key];
    near(row.threshold_value, want.threshold);
    near(row.precision_test_composition, want.precision);
    near(row.AUROC_image, want.AUROC);
    near(row.AP_image, want.AP);
    for (const field of ['TP', 'FP', 'TN', 'FN', 'FNR', 'FPR']) {
      near(row[field], want[field]);
    }
    assert.equal(row.TP + row.FN, 100);
    assert.equal(row.TN + row.FP, 100);
  }
});

test('thresholds: FP never increases and FN never decreases when the threshold rises', () => {
  for (const key of S.METHOD_KEYS) {
    const rows = S.getThresholdRows(payload, key);
    assert.equal(rows.length, 4);
    for (let i = 1; i < rows.length; i += 1) {
      assert.ok(rows[i].threshold_value > rows[i - 1].threshold_value);
      assert.ok(rows[i].FN >= rows[i - 1].FN);
      assert.ok(rows[i].FP <= rows[i - 1].FP);
      assert.ok(rows[i].TP <= rows[i - 1].TP);
    }
  }
  const local = S.getThresholdRows(payload, 'B_local');
  const p975 = local.find((row) => row.threshold_name === 'P97.5');
  const p95 = local.find((row) => row.threshold_name === 'P95');
  assert.equal(p975.TP, 37);
  assert.equal(p95.TP, 44);
  assert.equal(p975.FP, 2);
  assert.equal(p95.FP, 2);
});

test('cost showcase: 6 scenarios, winners, 72 archived costs', () => {
  const showcase = S.buildCostShowcase(payload);
  assert.equal(showcase.scenarios.length, 6);
  assert.equal(showcase.groups.length, 3);
  assert.equal(showcase.groups.reduce((sum, group) => sum + group.rows.reduce((acc, row) => acc + row.cells.length, 0), 0), 72);
  const winners = showcase.scenarios.map((scenario) => [scenario.key, scenario.bestMethod, scenario.bestThreshold, Math.round(scenario.bestCost * 10) / 10]);
  assert.deepEqual(winners, [
    ['0.01|1', 'B_local', 'P99', 17.4],
    ['0.01|5', 'B_local', 'P99', 47.4],
    ['0.01|20', 'B_mean', 'P95', 125.2],
    ['0.1|1', 'B_local', 'P95', 74],
    ['0.1|5', 'B_mean', 'P95', 187],
    ['0.1|20', 'B_mean', 'P90', 448],
  ]);
  assert.deepEqual(showcase.wins, { A_baseline: 0, B_local: 3, B_mean: 3 });
  near(S.getCost(payload, 'B_local', 'P95', 0.1, 20), 1138);
  near(S.getCost(payload, 'B_mean', 'P95', 0.1, 20), 532);
  near(S.getCost(payload, 'B_local', 'P95', 0.01, 20), 131.8);
  for (const scenario of showcase.scenarios) {
    assert.ok(scenario.secondCost >= scenario.bestCost);
    assert.equal(scenario.margin, showcase.scenarios.find((s) => s.key === scenario.key).secondCost - scenario.bestCost);
  }
});

test('cost formula reproduces every archived cost', () => {
  for (const row of payload.costs) {
    const metric = S.findMetric(payload, row.score, row.threshold_name);
    const cost = row.prevalence_pi * row.C_FN * metric.FNR + (1 - row.prevalence_pi) * row.C_FP * metric.FPR;
    near(cost * 1000, row.expected_cost_per_1000_items, 1e-6);
  }
});

test('review showcase: 27 combinations, 23 favourable, 30 seats on the test', () => {
  const review = S.buildReviewShowcase(payload);
  assert.equal(review.rows.length, 9);
  assert.equal(review.totalCount, 27);
  assert.equal(review.savingCount, 23);
  const losing = review.rows.flatMap((row) => row.cells.filter((cell) => !cell.saving).map((cell) => `${row.key}@${cell.fee}`));
  assert.deepEqual(losing.sort(), ['0.01|1@0.5', '0.01|5@0.5', '0.1|1@0.5', '0.5|1@0.5']);

  const testRow = review.rows.find((row) => row.key === '0.5|1');
  assert.equal(testRow.reviewed, 30);
  assert.equal(testRow.N, 200);
  assert.equal(testRow.FP, 1);
  assert.equal(testRow.FN, 47);
  near(testRow.reviewRate, 0.15);
  near(testRow.noReview, 290);

  const simLow = review.rows.find((row) => row.key === '0.01|1');
  const simHigh = review.rows.find((row) => row.key === '0.1|1');
  near(simLow.reviewRate, 0.0427);
  near(simHigh.reviewRate, 0.067);
  assert.equal(simLow.reviewed, 427);
  assert.equal(simHigh.reviewed, 670);

  for (const [key, before, after] of [['0.1|20', 1138, 902.4], ['0.01|20', 131.8, 106.44]]) {
    const row = review.rows.find((item) => item.key === key);
    const cell = row.cells.find((item) => Math.abs(item.fee - 0.2) < 1e-9);
    near(row.noReview, before, 1e-6);
    near(cell.cost, after, 1e-6);
    near(cell.delta, after - before, 1e-6);
    assert.equal(cell.saving, true);
  }
});

test('ROC / PR curves are rebuilt from the 200 frozen scores', () => {
  const curves = S.buildCurves(payload);
  assert.deepEqual(curves.map((curve) => curve.key), S.METHOD_KEYS);
  for (const curve of curves) {
    assert.equal(curve.roc[0].fpr, 0);
    assert.equal(curve.roc[0].tpr, 0);
    near(curve.roc[curve.roc.length - 1].fpr, 1);
    near(curve.roc[curve.roc.length - 1].tpr, 1);
    assert.equal(curve.markers.length, 4);
    const marker = curve.markers.find((item) => item.name === 'P95');
    const row = S.findMetric(payload, curve.key, 'P95');
    near(marker.fpr, row.FPR);
    near(marker.tpr, 1 - row.FNR);
    near(marker.precision, row.precision_test_composition);
    for (let i = 1; i < curve.roc.length; i += 1) {
      assert.ok(curve.roc[i].fpr >= curve.roc[i - 1].fpr);
      assert.ok(curve.roc[i].tpr >= curve.roc[i - 1].tpr);
    }
  }
  near(curves.find((curve) => curve.key === 'B_mean').auroc, 0.9308);
  near(curves.find((curve) => curve.key === 'B_local').ap, 0.8590186046643169);
});

test('timing and resources', () => {
  const timing = S.buildTimingShowcase(payload);
  assert.equal(timing.phases.length, 4);
  near(timing.chainA, 2.44355, 1e-4);
  near(timing.chainB, 18.4611, 1e-4);
  near(timing.chainAP90, 3.06419, 1e-4);
  near(timing.chainBP90, 24.09651, 1e-4);
  near(timing.ratio, 7.555, 1e-3);
  assert.equal(fmt1(timing.ratio), '7,6');
  const res = payload.resources[0];
  assert.equal(res.cpu, 'Intel Core Ultra 7 155H');
  assert.equal(res.threads, 4);
  assert.equal(res.rss_after_bytes, 496164864);
  assert.equal(res.A_bytes, 149760);
  assert.equal(res.B_bytes, 4423680);
  assert.equal(formatBytes(res.A_bytes), '146,3 Kio');
  assert.equal(formatBytes(res.B_bytes), '4,22 Mio');
  assert.equal(formatBytes(res.ram_bytes), '31,6 Gio');
  near(res.B_bytes / res.A_bytes, 29.53, 1e-2);
});

test('pilot: five pairs, B_local jumps, A stays flat', () => {
  const pairs = S.pilotPairs(payload);
  assert.equal(pairs.length, 5);
  assert.deepEqual(pairs.map((pair) => pair.original.image_id), ['Normal_0714.JPG', 'Normal_0993.JPG', 'Normal_0182.JPG', 'Normal_0120.JPG', 'Normal_0067.JPG']);
  for (const pair of pairs) {
    assert.ok(pair.copie.B_local - pair.original.B_local > 0.36);
    assert.ok(pair.copie.B_local > 0.84 && pair.copie.B_local < 0.86);
    assert.ok(pair.original.A_baseline < 0.1 && pair.copie.A_baseline < 0.1);
    assert.ok(pair.copie.B_mean - pair.original.B_mean < 0.02);
  }
  const p = S.getPilot(payload, 'Normal_0714.JPG');
  near(p.original.A_baseline, 0.06393715739250183);
  near(p.copie.A_baseline, 0.06373928487300873);
  near(p.original.B_local, 0.4196499288082123);
  near(p.copie.B_local, 0.8591403961181641);
  near(p.copie.B_local / p.original.B_local, 2.0468, 1e-3);
  near(p.original.B_mean, 0.2444373220205307);
  near(p.copie.B_mean, 0.2578, 1e-4);
  assert.deepEqual(payload.pilotDefect.rgb, [22, 18, 15]);
  assert.equal(payload.pilotDefect.width, 16);
  assert.equal(payload.pilotDefect.x, 107);
  assert.equal(payload.pilotDefect.y, 100);
});

test('cases: 10 commented errors with assets and notes', () => {
  assert.equal(payload.cases.length, 10);
  assert.equal(payload.cases.filter((row) => row.error === 'FP').length, 2);
  assert.equal(payload.cases.filter((row) => row.error === 'FN').length, 8);
  for (const row of payload.cases) {
    const assets = S.getCaseAssets(payload, row.image_id);
    assert.ok(assets.image, `image asset for ${row.image_id}`);
    assert.ok(exists(`public/assets/${assets.image}`), `missing ${assets.image}`);
    if (row.label === 'anomaly') {
      assert.ok(assets.mask, `mask asset for ${row.image_id}`);
      assert.ok(exists(`public/assets/${assets.mask}`), `missing ${assets.mask}`);
    } else {
      assert.equal(assets.mask, null);
    }
    assert.ok(S.CASE_NOTES[row.image_id], `long note for ${row.image_id}`);
    assert.ok(S.SHORT_CASE_NOTES[row.image_id], `short note for ${row.image_id}`);
  }
  const closest = payload.cases.find((row) => row.image_id === 'Anomaly_007.JPG');
  near(closest.threshold - closest.value, 0.0026215761899948, 1e-9);
  const small = payload.cases.find((row) => row.image_id === 'Anomaly_000.JPG');
  assert.ok(small.surface_pct > 0.09 && small.surface_pct < 0.1);
});

test('every archived asset exists in public/assets', () => {
  const files = new Set(fs.readdirSync(path.join(root, 'public/assets')));
  for (const file of [...Object.values(payload.imageAssets), ...Object.values(payload.pilotAssets)]) {
    assert.ok(files.has(file), `missing public/assets/${file}`);
  }
  for (const pair of S.pilotPairs(payload)) {
    const assets = S.getPilotAssets(payload, pair.original.image_id);
    assert.ok(assets.original && assets.copie);
  }
  assert.equal(files.size, 28);
});

test('deck registry: 10 slides, 10 notes, imports resolve', () => {
  const registry = read('src/slides/index.jsx');
  const imported = [...registry.matchAll(/import Slide(\d\d) from '\.\/Slide(\d\d)\.jsx';/g)].map((m) => m[1]);
  assert.deepEqual(imported, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
  const components = [...registry.matchAll(/Component: Slide(\d\d)/g)].map((m) => m[1]);
  assert.deepEqual(components, imported);
  assert.equal(NOTES.length, 10);
  for (const file of SLIDE_FILES) {
    assert.ok(exists(file), `missing ${file}`);
    const source = read(file);
    assert.match(source, /export default function Slide\d\d\(/);
    assert.match(source, /SlideShell|SlideFooter/);
    assert.ok(!/TODO|FIXME|PLACEHOLDER/.test(source), `placeholder left in ${file}`);
  }
});

test('notes quote the archived figures', () => {
  const expected = [
    ['0,5023', '0,5777', '0,4777'],
    ['0,1318', '1,138', '98,4'],
    ['1 177', '582', '12:18:34', '12:20:31'],
    ['8 640', '784', '52'],
    ['0,4196', '0,8591', '16×16'],
    ['0,9308', '0,8489', '0,8078'],
    ['72', '532', '1 138'],
    ['30 places', '4,27', '6,70', '23 combinaisons'],
    ['683', '121', '0,0026'],
    ['18,461', '2,444', '496 164 864'],
  ];
  NOTES.forEach((note, index) => {
    assert.ok(note.title.length > 5);
    assert.ok(note.text.length > 200, `note ${index + 1} too short`);
    for (const token of expected[index]) {
      assert.ok(note.text.includes(token), `note ${index + 1} should mention ${token}`);
    }
  });
});

test('app shell: print deck, reduced motion and navigation exist', () => {
  const app = read('src/App.jsx');
  assert.match(app, /print-deck/);
  assert.match(app, /SLIDES\.map/);
  assert.match(app, /useReducedMotion/);
  assert.match(app, /DeckMotionContext\.Provider value=\{false\}/);
  for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End', 'Escape']) {
    assert.ok(app.includes(key), `keyboard handler for ${key}`);
  }
  assert.ok(app.includes('window.print()'));
  const html = read('index.html');
  assert.match(html, /<div id="root"><\/div>/);
  assert.match(html, /lang="fr"/);
});

test('French number formatting helpers', () => {
  assert.equal(fmt1(1138), '1\u202F138');
  assert.equal(fmt4(0.4803047925233841), '0,4803');
  assert.equal(fmtPct(0.56, 0), '56\u00A0%');
  assert.equal(fmt1(532), '532');
});

test('freeze chronology: 1 min 57 s derived from the payload timestamps', () => {
  const gap = S.getFreezeGap(payload);
  assert.equal(gap.seconds, 117);
  assert.equal(gap.minutes, 1);
  assert.equal(gap.rest, 57);
  assert.equal(gap.label, '1 min 57 s');
  const raw = (Date.parse(payload.meta.evaluatedAt) - Date.parse(payload.meta.frozenAt)) / 1000;
  // Date.parse keeps milliseconds: 117.702 s here, 117.701694 s on the raw timestamps.
  near(raw, 117.701694, 1e-3);
  const slide = read('src/slides/Slide03.jsx');
  assert.ok(slide.includes('FREEZE_GAP.label'));
  assert.ok(!slide.includes('2 min 57 s'));
  assert.equal(S.getFreezeGap({ meta: {} }), null);
});

test('editorial copy matches the archived results', () => {
  const showcase = S.buildCostShowcase(payload);
  for (const scenario of showcase.scenarios) {
    const stake = scenario.pi * scenario.ratio;
    assert.equal(scenario.bestMethod, stake >= 0.2 ? 'B_mean' : 'B_local', scenario.key);
  }
  const slide05 = read('src/slides/Slide05.jsx');
  assert.ok(slide05.includes('hors banque'));
  assert.ok(slide05.includes('32 autres références'));
  assert.ok(!slide05.includes('banque réduite de 32 images'));
  assert.ok(!slide05.includes('banque 32 images'));
  assert.ok(slide05.includes('entre 0,847 et 0,860'));
  assert.ok(NOTES[4].text.includes('32 autres références'));
  assert.ok(NOTES[4].text.includes('entre 0,847 et 0,860'));

  const slide07 = read('src/slides/Slide07.jsx');
  assert.ok(slide07.includes('π × r atteint 0,2'));
  assert.ok(slide07.includes("getCost('B_mean', 'P95', 0.1, 20)"));
  assert.ok(slide07.includes("getCost('B_local', 'P95', 0.1, 20)"));
  assert.ok(slide07.includes('scenarios.find'));
  assert.ok(slide07.includes('A_baseline n’est jamais optimal (0/6)'));
  assert.ok(!slide07.includes('bMeanWins'));
  assert.ok(!slide07.includes('bLocalWins'));
  assert.ok(!slide07.includes('P95 à 1 %, P90 à 10 % (448,0)'));
  assert.ok(!slide07.includes('Python stdlib'));

  const slide09 = read('src/slides/Slide09.jsx');
  assert.ok(slide09.includes('masque surtout sur le fond'));
  assert.ok(slide09.includes('contour inférieur irrégulier'));
  assert.ok(!slide09.includes('masque sur le fond ou le contour'));

  const slide10 = read('src/slides/Slide10.jsx');
  const registry = read('src/slides/index.jsx');
  const title = '7,6× plus lent, un gain à confirmer';
  assert.ok(slide10.includes(title));
  assert.ok(registry.includes(title));
  assert.ok(!slide10.includes('B_mean coûte 7,6×'));
  assert.ok(slide10.includes('4 threads CPU'));
  assert.ok(!slide10.includes('1 thread de mesure'));
  assert.ok(slide10.includes('B_mean quand π × r ≥ 0,2'));
  assert.ok(slide10.includes('3 décisions pour la suite'));
  assert.ok(slide10.includes('Le seuil est une décision économique'));
});

test('clarity pass: takeaways, scenario matrix and focused closing blocks', () => {
  for (let n = 2; n <= 7; n += 1) {
    const source = read(`src/slides/Slide${String(n).padStart(2, '0')}.jsx`);
    assert.ok(source.includes('<Takeaway'), `slide ${n} should close on a Takeaway bar`);
  }
  for (const n of [8, 9, 10]) {
    const source = read(`src/slides/Slide${String(n).padStart(2, '0')}.jsx`);
    assert.ok(!source.includes('<Takeaway'), `slide ${n} should not use a Takeaway bar`);
  }
  const slide08 = read('src/slides/Slide08.jsx');
  assert.ok(slide08.includes('<KeyFigure'));
  assert.ok(slide08.includes('<ReviewZoneDiagram'));
  const slide09 = read('src/slides/Slide09.jsx');
  assert.ok(slide09.includes('Défauts manqués'));
  assert.ok(slide09.includes('Fausses alertes'));
  const charts = read('src/components/charts.jsx');
  assert.ok(!charts.includes('CostHeatmap'));
  assert.ok(charts.includes('PilotPairsChart'));
  const diagrams = read('src/components/diagrams.jsx');
  assert.ok(diagrams.includes('data-arch-card'));
  assert.ok(diagrams.includes('ReviewZoneDiagram'));
  assert.ok(diagrams.includes('MiniPilotRing'));
  const slide07 = read('src/slides/Slide07.jsx');
  assert.ok(slide07.includes('COSTS'));
  assert.ok(!slide07.includes('Heatmap'));
});

test('visual typography scale: readable minimum sizes on the slide canvas', () => {
  const canvasFiles = [
    ...SLIDE_FILES,
    'src/components/ui.jsx',
    'src/components/charts.jsx',
    'src/components/diagrams.jsx',
  ];
  const classSizes = [];
  for (const file of canvasFiles) {
    const source = read(file);
    for (const match of source.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) {
      classSizes.push({ file, size: Number(match[1]) });
    }
  }
  assert.ok(classSizes.length > 100, 'expected sized text classes');
  for (const { file, size } of classSizes) {
    assert.ok(size >= 12, `${file}: text-[${size}px] below 12 px`);
    if (size < 13) {
      assert.equal(file, 'src/components/ui.jsx', `only the footer may use 12 px (${file})`);
      assert.equal(size, 12);
    }
  }
  const ui = read('src/components/ui.jsx');
  assert.match(ui, /<footer[^>]*text-\[12px\]/, 'footer uses 12 px');
  assert.match(ui, /<h2[^>]*text-\[46px\]/, 'slide titles use 46 px');
  assert.match(ui, /<p[^>]*text-\[19px\]/, 'lead uses 19 px');
  const slide01 = read('src/slides/Slide01.jsx');
  assert.match(slide01, /text-\[68px\]/, 'opening title uses 68 px');
  const css = read('src/index.css');
  assert.match(css, /\.kicker\s*\{[^}]*font-size:\s*13px/);
  for (const file of ['src/components/charts.jsx', 'src/components/diagrams.jsx']) {
    const source = read(file);
    for (const match of source.matchAll(/fontSize="(\d+(?:\.\d+)?)"/g)) {
      assert.ok(Number(match[1]) >= 13, `${file}: SVG fontSize ${match[1]} below 13 px`);
    }
  }
  const charts = read('src/components/charts.jsx');
  assert.match(charts, /strokeWidth="3"/, 'chart lines use 3 px strokes');
});

test('typography and dead code hygiene', () => {
  const files = [
    ...SLIDE_FILES,
    'src/App.jsx',
    'src/lib/data.js',
    'src/lib/format.js',
    'src/lib/showcase.js',
    'src/components/ui.jsx',
    'src/components/charts.jsx',
    'src/components/diagrams.jsx',
    'src/slides/index.jsx',
    'src/slides/notes.js',
    'index.html',
    'README.md',
    'scripts/export-pptx.mjs',
  ];
  for (const file of files) {
    const source = read(file);
    assert.ok(!source.includes('\u2014'), `em dash left in ${file}`);
    assert.ok(!/\d %|\} %/.test(source), `regular space before % in ${file}`);
    assert.ok(!/TODO|FIXME|PLACEHOLDER/.test(source), `placeholder left in ${file}`);
    assert.ok(!source.includes('4,42 Mio'), `wrong bank B size in ${file}`);
  }
  const html = read('index.html');
  assert.ok(html.includes('<title>V41 · Soutenance · Le coût des erreurs de contrôle</title>'));
  const ui = read('src/components/ui.jsx');
  for (const dead of ['CountUp', 'StatTile', 'StatBlock']) {
    assert.ok(!ui.includes(dead), `${dead} should be removed`);
  }
  const charts = read('src/components/charts.jsx');
  assert.ok(!charts.includes('export { Reveal }'));
  const data = read('src/lib/data.js');
  assert.ok(!/export const KEY\b/.test(data));
  const diagrams = read('src/components/diagrams.jsx');
  assert.ok(diagrams.includes('formatBytes(RESOURCES.B_bytes)'));
  assert.ok(diagrams.includes('P95.B_local.TP'));
});

test('app shell accessibility hooks', () => {
  const app = read('src/App.jsx');
  for (const token of [
    'aria-expanded={overview}',
    'aria-expanded={notesOpen}',
    'aria-expanded={helpOpen}',
    'aria-controls="overview-dialog"',
    'aria-controls="notes-panel"',
    'aria-controls="help-panel"',
    'id="overview-dialog"',
    'id="notes-panel"',
    'id="help-panel"',
    'aria-labelledby="notes-title"',
    'aria-modal="false"',
    'role="region"',
    'aria-roledescription="carrousel"',
    'inert={modalOpen ? true : undefined}',
    'notesButtonRef.current?.focus()',
    'helpButtonRef.current?.focus()',
    'overviewButtonRef.current?.focus()',
    "key === 'Tab' && modalOpen",
    "togglePanel('overview')",
    "togglePanel('notes')",
    "togglePanel('help')",
  ]) {
    assert.ok(app.includes(token), `missing ${token}`);
  }
  assert.ok(!app.includes('aria-pressed'));
  const slide01 = read('src/slides/Slide01.jsx');
  assert.ok(!/<main\b/.test(slide01), 'Slide01 should not nest a <main> inside the app main');
});

test('README stays in sync with the test suite and the assets', () => {
  const readme = read('README.md');
  const testCount = (read('tests/deck.test.mjs').match(/^test\(/gm) || []).length;
  assert.ok(testCount >= 20, `expected at least 20 tests, got ${testCount}`);
  assert.ok(readme.includes(`${testCount} tests Node`), `README should mention ${testCount} tests Node`);
  assert.ok(readme.includes('28 images (10 images de cas, 8 masques, 5 paires du pilote × 2)'));
  assert.ok(readme.includes('`O` ou `G`'));
  assert.ok(readme.includes('`PageUp`'));
  assert.ok(!readme.includes('aucune saisie manuelle'));
});
