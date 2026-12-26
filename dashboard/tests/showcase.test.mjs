import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { fmt2, fmtPct } from '../src/lib/format.js';
import { INITIAL_SEED, MAX_EVENTS, METHOD_KEYS, RUN_LENGTH, THRESHOLDS, projectedCost } from '../src/lib/replay.js';
import {
  COST_PRESETS,
  METHODS,
  REFERENCE_THRESHOLD,
  THRESHOLD_LABELS,
  buildCostPolicies,
  buildCostShowcase,
  buildCurves,
  buildLandscape,
  buildLeaderboard,
  buildReplayShowcase,
  buildReviewShowcase,
  buildTimingShowcase,
  evaluateThreshold,
  thresholdRows,
} from '../src/lib/showcase.js';

const data = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url), 'utf8'));

function readCsv(name) {
  const text = readFileSync(new URL(`../../results/${name}.csv`, import.meta.url), 'utf8').replace(/^\uFEFF/, '').trim();
  const [header, ...lines] = text.split(/\r?\n/);
  const keys = header.split(',');
  return lines.map((line) => {
    const values = line.split(',');
    return Object.fromEntries(keys.map((key, index) => [key, values[index] ?? '']));
  });
}

function close(actual, expected, label, tolerance = 1e-9) {
  const limit = tolerance * Math.max(1, Math.abs(expected));
  assert.ok(
    typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) <= limit,
    `${label}: ${actual} != ${expected}`
  );
}

test('evaluateThreshold reproduces all 12 archived metric rows and errors.csv', () => {
  const archive = readCsv('metrics_by_threshold');
  const errors = readCsv('errors');
  assert.equal(archive.length, 12);
  assert.equal(errors.length, 683);
  for (const row of archive) {
    const name = `${row.score} ${row.threshold_name}`;
    const live = evaluateThreshold(data.predictions, row.score, Number(row.threshold_value));
    for (const key of ['TP', 'FP', 'TN', 'FN']) assert.equal(live[key], Number(row[key]), `${name} ${key}`);
    assert.equal(live.TP + live.FP + live.TN + live.FN, 200);
    close(live.fpr, Number(row.FPR), `${name} fpr`);
    close(live.fnr, Number(row.FNR), `${name} fnr`);
    close(live.precision, Number(row.precision_test_composition), `${name} precision`);
    const policyErrors = errors.filter((item) => item.score === row.score && item.threshold_name === row.threshold_name);
    assert.equal(policyErrors.filter((item) => item.error === 'FP').length, live.FP, `${name} FP errors`);
    assert.equal(policyErrors.filter((item) => item.error === 'FN').length, live.FN, `${name} FN errors`);
    for (const item of policyErrors) {
      const value = Number(item.value);
      const threshold = Number(item.threshold);
      close(threshold, Number(row.threshold_value), `${name} error threshold`);
      if (item.error === 'FP') {
        assert.equal(item.label, 'normal');
        assert.equal(item.decision, 'alerte');
        assert.ok(value > threshold, `${name} FP score must exceed threshold`);
      } else {
        assert.equal(item.label, 'anomaly');
        assert.equal(item.decision, 'OK');
        assert.ok(value <= threshold, `${name} FN score must not exceed threshold`);
      }
    }
  }
  const reference = data.metrics.find((row) => row.score === 'B_local' && row.threshold_name === REFERENCE_THRESHOLD);
  const { TP, FP, TN, FN } = evaluateThreshold(data.predictions, 'B_local', reference.threshold_value);
  assert.deepEqual({ TP, FP, TN, FN }, { TP: 44, FP: 2, TN: 98, FN: 56 });
});

test('thresholdRows and buildCostPolicies expose the 12 calibrated policies', () => {
  const metrics = readCsv('metrics_by_threshold');
  const policies = buildCostPolicies(data);
  assert.equal(policies.length, 12);
  assert.deepEqual(policies.map((policy) => policy.key), metrics.map((row) => `${row.score}|${row.threshold_name}`));
  assert.deepEqual(THRESHOLDS, ['P90', 'P95', 'P97.5', 'P99']);
  assert.equal(REFERENCE_THRESHOLD, 'P95');
  assert.deepEqual(COST_PRESETS, { prevalence: [0.01, 0.05, 0.1, 0.2, 0.5], ratio: [1, 5, 20] });
  for (const key of METHOD_KEYS) {
    const rows = thresholdRows(data, key);
    assert.deepEqual(rows.map((row) => row.threshold_name), THRESHOLDS);
    for (const row of rows) {
      const policy = policies.find((item) => item.key === `${key}|${row.threshold_name}`);
      assert.ok(policy, `missing policy ${key} ${row.threshold_name}`);
      assert.equal(policy.method, key);
      assert.equal(policy.threshold, row.threshold_name);
      assert.equal(policy.thresholdLabel, THRESHOLD_LABELS[row.threshold_name]);
      assert.equal(policy.color, METHODS[key].color);
      close(policy.thresholdValue, row.threshold_value, `${key} ${row.threshold_name} threshold`);
      close(policy.fnr, row.FNR, 'fnr');
      close(policy.fpr, row.FPR, 'fpr');
      close(policy.recall, 1 - row.FNR, 'recall');
      close(policy.precision, row.precision_test_composition, 'precision');
      close(policy.auroc, row.AUROC_image, 'auroc');
      close(policy.ap, row.AP_image, 'ap');
    }
  }
});

test('buildLeaderboard matches the archived cost winners and reference metrics', () => {
  const costs = readCsv('cost_scenarios');
  const metrics = readCsv('metrics_by_threshold');
  const board = buildLeaderboard(data);
  assert.equal(board.scenarioCount, 6);
  assert.deepEqual(board.ranking.map((method) => method.key), ['B_mean', 'B_local', 'A_baseline']);
  for (const entry of board.ranking) {
    const reference = metrics.find((row) => row.score === entry.key && row.threshold_name === REFERENCE_THRESHOLD);
    close(entry.auroc, Number(reference.AUROC_image), `${entry.key} auroc`);
    close(entry.ap, Number(reference.AP_image), `${entry.key} ap`);
    assert.equal(entry.rows.length, 4);
    assert.equal(entry.reference.threshold_name, REFERENCE_THRESHOLD);
  }
  // Independently recompute the archived argmin for each prevalence × penalty scenario.
  const expected = { A_baseline: [], B_local: [], B_mean: [] };
  for (const pi of [0.01, 0.1]) {
    for (const ratio of [1, 5, 20]) {
      const cells = costs.filter((row) => Number(row.prevalence_pi) === pi && Number(row.C_FN) === ratio);
      assert.equal(cells.length, 12);
      const best = cells.reduce((a, b) =>
        Number(a.expected_cost_per_1000_items) <= Number(b.expected_cost_per_1000_items) ? a : b
      );
      expected[best.score].push({
        label: `${fmtPct(pi, 0)} · ×${ratio}`,
        policy: THRESHOLD_LABELS[best.threshold_name],
        cost: Number(best.expected_cost_per_1000_items),
      });
    }
  }
  assert.equal(expected.A_baseline.length, 0);
  assert.equal(expected.B_local.length, 3);
  assert.equal(expected.B_mean.length, 3);
  for (const entry of board.ranking) {
    const actual = entry.wins.map((win) => `${win.label} ${win.policy}`).sort();
    const wanted = expected[entry.key].map((win) => `${win.label} ${win.policy}`).sort();
    assert.deepEqual(actual, wanted);
    for (const win of entry.wins) {
      const match = expected[entry.key].find((item) => item.label === win.label && item.policy === win.policy);
      assert.ok(match, `unexpected win ${win.label} ${win.policy}`);
      close(win.cost, match.cost, `${entry.key} win cost`);
    }
    for (const policy of entry.rows) {
      assert.equal(policy.score, entry.key);
    }
  }
});

test('buildCostShowcase lays out 12 policies × 6 scenarios = 72 archived costs with one winner per column', () => {
  const costs = readCsv('cost_scenarios');
  const matrix = buildCostShowcase(data);
  assert.equal(matrix.scenarios.length, 6);
  assert.equal(matrix.groups.length, 3);
  assert.deepEqual(matrix.scenarios.map((scenario) => [scenario.pi, scenario.ratio]), [
    [0.01, 1],
    [0.01, 5],
    [0.01, 20],
    [0.1, 1],
    [0.1, 5],
    [0.1, 20],
  ]);
  assert.deepEqual(matrix.scenarios.map((scenario) => scenario.bestKey), [
    'B_local|P99',
    'B_local|P99',
    'B_mean|P95',
    'B_local|P95',
    'B_mean|P95',
    'B_mean|P90',
  ]);
  for (const scenario of matrix.scenarios) {
    assert.equal(scenario.bestMethod, scenario.bestKey.split('|')[0]);
    assert.equal(scenario.piLabel, fmtPct(scenario.pi, 0));
    assert.equal(scenario.ratioLabel, `×${scenario.ratio}`);
  }
  let totalCells = 0;
  const columnBest = new Map();
  matrix.groups.forEach((group) => {
    assert.equal(group.rows.length, 4);
    group.rows.forEach((row, rowIndex) => {
      assert.equal(row.threshold, THRESHOLDS[rowIndex]);
      assert.equal(row.label, THRESHOLD_LABELS[row.threshold]);
      assert.equal(row.cells.length, 6);
      row.cells.forEach((cell, column) => {
        const scenario = matrix.scenarios[column];
        const archived = costs.find((item) =>
          item.score === group.key
          && item.threshold_name === row.threshold
          && Number(item.prevalence_pi) === scenario.pi
          && Number(item.C_FN) === scenario.ratio
        );
        assert.ok(archived, `missing archive row ${group.key} ${row.threshold} ${scenario.pi} ${scenario.ratio}`);
        close(cell.cost, Number(archived.expected_cost_per_1000_items), 'cell cost');
        assert.ok(cell.intensity >= 0 && cell.intensity <= 1);
        assert.equal(cell.isBest, `${group.key}|${row.threshold}` === scenario.bestKey);
        totalCells += 1;
        const current = columnBest.get(column);
        if (!current || cell.cost < current.cost) columnBest.set(column, { cost: cell.cost, key: `${group.key}|${row.threshold}` });
      });
    });
  });
  assert.equal(totalCells, 72);
  for (const [column, best] of columnBest) {
    assert.equal(best.key, matrix.scenarios[column].bestKey, `column ${column} best`);
    close(best.cost, matrix.scenarios[column].bestCost, 'bestCost');
  }
});

test('buildLandscape and buildCurves reconcile with the frozen test scores and thresholds', () => {
  const metrics = readCsv('metrics_by_threshold');
  const landscape = buildLandscape(data);
  const curves = buildCurves(data);
  assert.deepEqual(landscape.map((model) => model.key), METHOD_KEYS);
  assert.deepEqual(curves.map((curve) => curve.key), METHOD_KEYS);
  for (const [index, key] of METHOD_KEYS.entries()) {
    const model = landscape[index];
    assert.equal(model.bins.length, 40);
    assert.equal(model.normalCount, 100);
    assert.equal(model.anomalyCount, 100);
    const up = model.bins.map((bin) => bin.up);
    const down = model.bins.map((bin) => bin.down);
    assert.ok(Math.max(...up) === 100 || Math.max(...down) === 100);
    assert.ok(up.every((value) => value >= 0 && value <= 100) && down.every((value) => value >= 0 && value <= 100));
    assert.deepEqual(model.thresholds.map((threshold) => threshold.name), THRESHOLDS);
    for (const threshold of model.thresholds) {
      const archived = metrics.find((row) => row.score === key && row.threshold_name === threshold.name);
      close(threshold.value, Number(archived.threshold_value), `${key} ${threshold.name} threshold`);
      assert.equal(threshold.label, THRESHOLD_LABELS[threshold.name]);
      assert.ok(threshold.pct > 0 && threshold.pct < 100);
    }
    for (let i = 1; i < model.thresholds.length; i += 1) {
      assert.ok(model.thresholds[i].value > model.thresholds[i - 1].value, `${key} thresholds increasing`);
      assert.ok(model.thresholds[i].pct > model.thresholds[i - 1].pct);
    }
    const reference = metrics.find((row) => row.score === key && row.threshold_name === REFERENCE_THRESHOLD);
    close(model.auroc, Number(reference.AUROC_image), `${key} landscape auroc`);

    const curve = curves[index];
    assert.equal(curve.color, METHODS[key].color);
    close(curve.auroc, Number(reference.AUROC_image), `${key} curve auroc`);
    close(curve.ap, Number(reference.AP_image), `${key} curve ap`);
    assert.equal(curve.roc.length, 201);
    assert.equal(curve.pr.length, 201);
    assert.deepEqual(curve.roc[0], { fpr: 0, tpr: 0 });
    assert.deepEqual(curve.roc[curve.roc.length - 1], { fpr: 1, tpr: 1 });
    assert.deepEqual(curve.pr[0], { recall: 0, precision: 1 });
    assert.equal(curve.pr[curve.pr.length - 1].recall, 1);
    for (let i = 1; i < curve.roc.length; i += 1) {
      assert.ok(curve.roc[i].fpr >= curve.roc[i - 1].fpr);
      assert.ok(curve.roc[i].tpr >= curve.roc[i - 1].tpr);
      assert.ok(curve.pr[i].recall >= curve.pr[i - 1].recall);
    }
    for (const point of curve.pr) assert.ok(point.precision >= 0 && point.precision <= 1);
    let auc = 0;
    for (let i = 1; i < curve.roc.length; i += 1) {
      auc += ((curve.roc[i].fpr - curve.roc[i - 1].fpr) * (curve.roc[i].tpr + curve.roc[i - 1].tpr)) / 2;
    }
    close(auc, curve.auroc, `${key} trapezoid AUC`);
    assert.deepEqual(curve.markers.map((marker) => marker.name), THRESHOLDS);
    for (const marker of curve.markers) {
      const archived = metrics.find((row) => row.score === key && row.threshold_name === marker.name);
      close(marker.value, Number(archived.threshold_value), `${key} marker threshold`);
      close(marker.fpr, Number(archived.FPR), `${key} marker fpr`);
      close(marker.tpr, 1 - Number(archived.FNR), `${key} marker tpr`);
      close(marker.recall, 1 - Number(archived.FNR), `${key} marker recall`);
      close(marker.precision, Number(archived.precision_test_composition), `${key} marker precision`);
      const live = evaluateThreshold(data.predictions, key, marker.value);
      close(live.fpr, marker.fpr, `${key} ${marker.name} live fpr`);
      close(live.fnr, 1 - marker.tpr, `${key} ${marker.name} live fnr`);
      close(live.precision, marker.precision, `${key} ${marker.name} live precision`);
    }
  }
});

test('buildReplayShowcase reproduces the archived replay costs, winners and feed', () => {
  const showcase = buildReplayShowcase(data);
  assert.equal(showcase.runLength, RUN_LENGTH);
  assert.equal(showcase.runLength, 5000);
  assert.equal(showcase.seed, INITIAL_SEED);
  assert.equal(showcase.seed, 41);
  assert.equal(showcase.threshold, 'P95');
  assert.equal(showcase.penalty, 5);
  assert.deepEqual(showcase.scenarios.map((scenario) => scenario.pi), [0.01, 0.05, 0.1, 0.5]);
  const expected = {
    0.01: { A_baseline: 87.63581053508051, B_local: 40.28660464387735, B_mean: 82.12770868799954 },
    0.05: { A_baseline: 214.52808251140937, B_local: 145.07153221036683, B_mean: 123.48795434312436 },
    0.1: { A_baseline: 359.57349076561576, B_local: 284.5749547980002, B_mean: 171.5895365605487 },
    0.5: { A_baseline: 1536.8543446636754, B_local: 1383.883203229045, B_mean: 566.8167475976807 },
  };
  const expectedBest = { 0.01: 'B_local', 0.05: 'B_mean', 0.1: 'B_mean', 0.5: 'B_mean' };
  for (const scenario of showcase.scenarios) {
    assert.equal(scenario.label, fmtPct(scenario.pi, 0));
    assert.equal(scenario.expectedDefects, Math.round(scenario.pi * RUN_LENGTH));
    assert.equal(scenario.bestKey, expectedBest[scenario.pi]);
    assert.equal(scenario.methods.length, 3);
    assert.equal(scenario.methods.filter((method) => method.isBest).length, 1);
    const defectDraws = new Set(scenario.methods.map((method) => method.counts.TP + method.counts.FN));
    assert.equal(defectDraws.size, 1, 'every method sees the same simulated defect draws');
    for (const size of defectDraws) assert.ok(size > 0 && size <= RUN_LENGTH);
    for (const method of scenario.methods) {
      const counts = method.counts;
      assert.equal(counts.TP + counts.FP + counts.TN + counts.FN, RUN_LENGTH);
      close(method.cost, expected[scenario.pi][method.key], `${scenario.pi} ${method.key} cost`);
      close(method.cost, projectedCost(counts, scenario.pi, showcase.penalty), 'projected cost');
      assert.equal(method.alerts, counts.TP + counts.FP);
      assert.equal(method.missed, counts.FN);
      assert.equal(method.falseAlarms, counts.FP);
      close(method.recall, counts.TP / (counts.TP + counts.FN), 'recall');
      close(method.fpr, counts.FP / (counts.FP + counts.TN), 'fpr');
    }
    const cheapest = scenario.methods.reduce((a, b) => (a.cost <= b.cost ? a : b));
    assert.equal(cheapest.isBest, true);
    assert.equal(cheapest.key, scenario.bestKey);
  }
  assert.equal(showcase.feedPi, 0.05);
  assert.equal(showcase.feedLabel, fmtPct(0.05, 0));
  assert.equal(showcase.feed.length, MAX_EVENTS);
  assert.equal(showcase.feed[showcase.feed.length - 1].number, RUN_LENGTH);
  assert.deepEqual(
    showcase.feed.map((event) => event.number),
    Array.from({ length: MAX_EVENTS }, (_, index) => RUN_LENGTH - MAX_EVENTS + 1 + index)
  );
  for (const event of showcase.feed) {
    assert.ok(event.id && ['normal', 'anomaly'].includes(event.label));
    assert.deepEqual(Object.keys(event.decisions), METHOD_KEYS);
    for (const key of METHOD_KEYS) {
      const decision = event.decisions[key];
      const threshold = data.metrics.find((row) => row.score === key && row.threshold_name === REFERENCE_THRESHOLD).threshold_value;
      close(decision.adjusted, decision.score, 'zero drift');
      assert.equal(decision.flagged, decision.score > threshold, `${key} strict threshold`);
    }
  }
});

test('buildReviewShowcase reconciles the 27 archived review costs and savings', () => {
  const review = readCsv('human_zone');
  const showcase = buildReviewShowcase(data);
  assert.deepEqual(showcase.fees, [0.05, 0.2, 0.5]);
  assert.deepEqual(showcase.feeLabels, ['0,05', '0,20', '0,50']);
  assert.equal(review.length, 27);
  assert.equal(showcase.rows.length, 9);
  assert.equal(showcase.rows.flatMap((row) => row.cells).length, 27);
  assert.equal(showcase.totalCount, 27);
  assert.equal(showcase.savingCount, 23);
  const seen = new Set();
  for (const row of showcase.rows) {
    assert.equal(row.piLabel, fmtPct(row.pi, 0));
    assert.equal(row.ratioLabel, `×${row.ratio}`);
    const base = review.find((item) =>
      Number(item.pi) === row.pi && Number(item.ratio) === row.ratio && Number(item.C_review) === showcase.fees[0]
    );
    assert.ok(base, `missing review base ${row.pi} ${row.ratio}`);
    close(row.reviewRate, Number(base.review_rate), 'review rate');
    assert.ok(row.reviewRate <= 0.15);
    close(row.autoCoverage, Number(base.auto_coverage), 'auto coverage');
    close(row.noReview, Number(base.no_review_P95) * 1000, 'no-review baseline');
    assert.equal(row.cells.length, 3);
    const costs = row.cells.map((cell) => cell.cost);
    assert.equal(row.cells.filter((cell) => cell.isBest).length, 1);
    const best = row.cells.find((cell) => cell.isBest);
    close(best.cost, Math.min(...costs), 'best review cell');
    for (const cell of row.cells) {
      const archived = review.find((item) =>
        Number(item.pi) === row.pi && Number(item.ratio) === row.ratio && Math.abs(Number(item.C_review) - cell.fee) < 1e-12
      );
      assert.ok(archived, `missing review row ${row.pi} ${row.ratio} ${cell.fee}`);
      seen.add(`${row.pi}|${row.ratio}|${cell.fee}`);
      assert.equal(cell.feeLabel, fmt2(cell.fee));
      close(cell.cost, Number(archived.total_cost) * 1000, 'review cost');
      close(cell.delta, Number(archived.delta) * 1000, 'review delta');
      assert.equal(cell.saving, Number(archived.delta) < 0);
    }
  }
  assert.equal(seen.size, 27);
});

test('buildTimingShowcase matches the timing archive and derives both chains', () => {
  const timing = readCsv('timing');
  const showcase = buildTimingShowcase(data);
  assert.deepEqual(showcase.phases.map((phase) => phase.phase), timing.map((row) => row.phase));
  assert.deepEqual(showcase.phases.map((phase) => phase.phase), [
    'A_extraction',
    'A_score',
    'B_extraction',
    'B_score_et_ablation',
  ]);
  const maxP90 = Math.max(...timing.map((row) => Number(row.p90_ms)));
  showcase.phases.forEach((phase, index) => {
    close(phase.median, Number(timing[index].median_ms), 'median');
    close(phase.p90, Number(timing[index].p90_ms), 'p90');
    assert.ok(phase.label.length > 0);
    close(phase.p90Pct, (Number(timing[index].p90_ms) / maxP90) * 100, 'p90Pct');
    close(phase.medianPct, (Number(timing[index].median_ms) / maxP90) * 100, 'medianPct');
  });
  const byPhase = Object.fromEntries(showcase.phases.map((phase) => [phase.phase, phase]));
  close(showcase.chainA, byPhase.A_extraction.median + byPhase.A_score.median, 'chain A');
  close(showcase.chainB, byPhase.B_extraction.median + byPhase.B_score_et_ablation.median, 'chain B');
  close(showcase.ratio, showcase.chainB / showcase.chainA, 'ratio');
  close(showcase.chainA, 2.443549999497918, 'chain A value');
  close(showcase.chainB, 18.461099999512953, 'chain B value');
  assert.ok(showcase.ratio > 7.55 && showcase.ratio < 7.56);
});
