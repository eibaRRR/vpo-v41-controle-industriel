import React, { useMemo, useState } from 'react';
import { fmt0, fmt1, fmtPct } from '../lib/format.js';
import { METHOD_KEYS } from '../lib/replay.js';
import {
  COST_PRESETS,
  METHODS,
  REFERENCE_THRESHOLD,
  THRESHOLD_LABELS,
  buildCostPolicies,
  buildCostShowcase,
} from '../lib/showcase.js';
import { Chip, Panel, Range, Reveal, Segmented } from './ui.jsx';

export default function CostsSection({ data }) {
  const policies = useMemo(() => buildCostPolicies(data), [data]);
  const matrix = useMemo(() => buildCostShowcase(data), [data]);
  const [method, setMethod] = useState('B_local');
  const [threshold, setThreshold] = useState(REFERENCE_THRESHOLD);
  const [prevalence, setPrevalence] = useState(0.1);
  const [ratio, setRatio] = useState(20);

  const live = useMemo(() => {
    const rows = policies.map((policy) => {
      const missed = 1000 * prevalence * policy.fnr * ratio;
      const falseAlarms = 1000 * (1 - prevalence) * policy.fpr;
      return { ...policy, missed, falseAlarms, total: missed + falseAlarms };
    });
    const ranked = [...rows].sort((a, b) => a.total - b.total);
    const best = ranked[0];
    const selected = rows.find((row) => row.method === method && row.threshold === threshold) || rows[0];
    const rank = ranked.findIndex((row) => row.key === selected.key) + 1;
    return { ranked, best, selected, rank };
  }, [policies, prevalence, ratio, method, threshold]);

  const wins = useMemo(() => {
    const result = Object.fromEntries(METHOD_KEYS.map((key) => [key, 0]));
    matrix.scenarios.forEach((scenario) => {
      if (scenario.bestMethod) result[scenario.bestMethod] += 1;
    });
    return result;
  }, [matrix]);

  const policyCount = policies.length;
  const scenarioCount = matrix.scenarios.length;
  const totalCosts = policyCount * scenarioCount;
  const winnersText = METHOD_KEYS.map((key) => {
    const won = matrix.scenarios.filter((scenario) => scenario.bestMethod === key);
    if (!won.length) return null;
    const where = won.map((scenario) => `${scenario.piLabel} ${scenario.ratioLabel}`).join(', ');
    return `${key} en remporte ${won.length} (${where})`;
  })
    .filter(Boolean)
    .join(' ; ');
  const scenarioPis = [...new Set(matrix.scenarios.map((scenario) => scenario.piLabel))];
  const scenarioRatios = [...new Set(matrix.scenarios.map((scenario) => scenario.ratioLabel))];

  const maxCost = Math.max(1, ...live.ranked.map((row) => row.total));
  const selected = live.selected;
  const missedShare = selected.total > 0 ? (selected.missed / selected.total) * 100 : 0;

  return (
    <div className="space-y-5">
      <Reveal>
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <p className="m-0 text-[12.5px] text-dim">Laboratoire de coût · formule du protocole</p>
            <h3 className="m-0 mt-1 text-[17px] font-semibold tracking-[-0.01em] text-cream">
              Le coût d’une erreur n’est pas symétrique.
            </h3>
            <p className="m-0 mt-2 max-w-[780px] text-[13px] leading-relaxed text-muted">
              Coût attendu pour 1 000 inspections :{' '}
              <span className="font-mono text-[12.5px] text-cream">1 000 × [π × FNR × C_FN + (1 − π) × FPR × 1]</span>.
              Réglez la prévalence, la pénalité d’un défaut manqué et la politique : les {fmt0(policyCount)} combinaisons
              méthode × percentile sont reclassées en direct.
            </p>
          </div>

          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div>
              <div>
                <span className="mb-2 block text-[12px] text-dim">Prévalence des défauts π</span>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {COST_PRESETS.prevalence.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPrevalence(value)}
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
                  label="Prévalence des défauts"
                  min={1}
                  max={50}
                  step={1}
                  value={Math.round(prevalence * 100)}
                  onChange={(value) => setPrevalence(value / 100)}
                />
                <div className="mt-2 flex justify-between font-mono text-[11px] text-dim">
                  <span>1 %</span>
                  <span>50 %</span>
                </div>
              </div>

              <div className="mt-5">
                <span className="mb-2 block text-[12px] text-dim">
                  Pénalité d’un défaut manqué C_FN (fausse alerte = 1)
                </span>
                <Segmented
                  label="Pénalité d’un défaut manqué"
                  value={ratio}
                  onChange={setRatio}
                  options={COST_PRESETS.ratio.map((value) => ({ value, label: `×${value}` }))}
                />
              </div>

              <div className="mt-5">
                <span className="mb-2 block text-[12px] text-dim">Politique évaluée</span>
                <div className="flex flex-wrap gap-2">
                  <Segmented
                    label="Méthode"
                    value={method}
                    onChange={setMethod}
                    size="sm"
                    options={METHOD_KEYS.map((key) => ({ value: key, label: METHODS[key].code }))}
                  />
                  <Segmented
                    label="Seuil"
                    value={threshold}
                    onChange={setThreshold}
                    size="sm"
                    options={['P90', 'P95', 'P97.5', 'P99'].map((name) => ({ value: name, label: THRESHOLD_LABELS[name] }))}
                  />
                </div>
              </div>

              <div className="mt-5 rounded-lg border border-line bg-panel-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: selected.color }} aria-hidden="true" />
                  <span className="font-mono text-[11.5px] font-semibold" style={{ color: selected.color }}>
                    {selected.code} · {THRESHOLD_LABELS[selected.threshold]}
                  </span>
                  <span className="text-[12.5px] text-muted">{selected.name}</span>
                  <span className="ml-auto text-[12px] text-dim">
                    Rang {live.rank} / {live.ranked.length}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                  <div>
                    <span className="block text-[12px] text-dim">Coût attendu pour 1 000 inspections</span>
                    <strong
                      key={selected.key + fmt1(selected.total)}
                      className="step-enter mt-0.5 block text-[clamp(2rem,4vw,2.5rem)] font-semibold leading-none tracking-[-0.025em] text-cream"
                    >
                      {fmt1(selected.total)}
                    </strong>
                  </div>
                  {live.best.key === selected.key ? (
                    <span className="text-[12px] font-medium text-sage">Meilleure politique ici</span>
                  ) : (
                    <span className="font-mono text-[11.5px] text-dim">
                      meilleur : {live.best.code} {THRESHOLD_LABELS[live.best.threshold]} · {fmt1(live.best.total)}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-selected" aria-hidden="true">
                  <span
                    className="block h-full transition-[width] duration-300 ease-out"
                    style={{ backgroundColor: 'var(--color-coral)', width: `${missedShare}%` }}
                  />
                  <span
                    className="block h-full transition-[width] duration-300 ease-out"
                    style={{ backgroundColor: 'var(--color-amber)', width: `${100 - missedShare}%` }}
                  />
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-4 text-[12px]">
                  <div>
                    <span className="block text-dim">Défauts manqués</span>
                    <strong className="text-coral">{fmt1(selected.missed)}</strong>
                    <span className="block text-[11px] text-dim">
                      π × {fmtPct(selected.fnr, 0)} × {ratio}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-dim">Fausses alertes</span>
                    <strong className="text-amber">{fmt1(selected.falseAlarms)}</strong>
                    <span className="block text-[11px] text-dim">(1 − π) × {fmtPct(selected.fpr, 0)} × 1</span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <span className="text-[12px] text-dim">
                  Classement des {fmt0(policyCount)} politiques · {fmtPct(prevalence, 0)} de défauts · ×{ratio}
                </span>
                <span className="font-mono text-[11px] text-dim">coût / 1 000</span>
              </div>
              <ol className="m-0 list-none space-y-0.5 p-0">
                {live.ranked.map((row, index) => {
                  const isSelected = row.key === selected.key;
                  return (
                    <li key={row.key}>
                      <button
                        type="button"
                        onClick={() => {
                          setMethod(row.method);
                          setThreshold(row.threshold);
                        }}
                        aria-pressed={isSelected}
                        className={`grid w-full grid-cols-[22px_100px_minmax(0,1fr)_58px] items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors ${
                          isSelected ? 'bg-selected' : 'hover:bg-hover'
                        }`}
                      >
                        <span className="font-mono text-[11px] tabular-nums text-dim">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span
                          className="flex items-center gap-1.5 whitespace-nowrap font-mono text-[11.5px] font-medium"
                          style={{ color: row.color }}
                        >
                          <i className="h-1.5 w-1.5 rounded-full" style={{ background: row.color }} aria-hidden="true" />
                          {row.code} {THRESHOLD_LABELS[row.threshold]}
                        </span>
                        <span className="relative block h-1.5 overflow-hidden rounded-full bg-selected" aria-hidden="true">
                          <span
                            className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-out"
                            style={{
                              backgroundColor: row.color,
                              opacity: isSelected ? 1 : 0.55,
                              width: `${Math.max(2, (row.total / maxCost) * 100)}%`,
                            }}
                          />
                        </span>
                        <span className="text-right font-mono text-[12px] font-medium tabular-nums text-cream">
                          {fmt1(row.total)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <p className="m-0 mt-3 text-[12px] leading-relaxed text-dim">
                Chaque barre est proportionnelle au coût attendu pour 1 000 inspections. La ligne surlignée est la
                politique sélectionnée.
              </p>
            </div>
          </div>
        </Panel>
      </Reveal>

      <Reveal>
        <Panel className="p-5 sm:p-6">
          <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="m-0 text-[12.5px] text-dim">
                Matrice archivée · {fmt0(policyCount)} politiques × {fmt0(scenarioCount)} scénarios = {fmt0(totalCosts)} coûts
              </p>
              <h3 className="m-0 mt-1 text-[17px] font-semibold tracking-[-0.01em] text-cream">
                Qui gagne, et dans quelles conditions.
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {METHOD_KEYS.map((key) => (
                <Chip key={key} tone="neutral">
                  <i className="h-1.5 w-1.5 rounded-full" style={{ background: METHODS[key].color }} aria-hidden="true" />
                  {METHODS[key].code} · {wins[key]} / {matrix.scenarios.length}
                </Chip>
              ))}
            </div>
          </header>

          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="data-table min-w-[760px]">
              <caption className="sr-only">
                Coût attendu pour 1 000 inspections des {policyCount} politiques sur les {scenarioCount} scénarios archivés. La
                cellule surlignée est la moins chère de chaque colonne.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Politique</th>
                  {matrix.scenarios.map((scenario) => {
                    const active = Math.abs(scenario.pi - prevalence) < 1e-9 && scenario.ratio === ratio;
                    return (
                      <th key={`${scenario.pi}-${scenario.ratio}`} scope="col" className="num">
                        <button
                          type="button"
                          onClick={() => {
                            setPrevalence(scenario.pi);
                            setRatio(scenario.ratio);
                          }}
                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] transition-colors ${
                            active ? 'bg-cream text-white' : 'text-muted hover:text-cream'
                          }`}
                          title={`Charger le scénario ${scenario.piLabel} · ${scenario.ratioLabel}`}
                        >
                          {scenario.piLabel} · {scenario.ratioLabel}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              {matrix.groups.map((group) => (
                <tbody key={group.key}>
                  {group.rows.map((row, rowIndex) => (
                    <tr key={row.threshold}>
                      <th scope="row" className="whitespace-nowrap font-normal">
                        {rowIndex === 0 ? (
                          <span
                            className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
                            style={{ background: group.color }}
                            aria-hidden="true"
                          />
                        ) : null}
                        <span
                          className="mr-1.5 font-mono text-[11px] font-semibold"
                          style={{ color: rowIndex === 0 ? group.color : undefined }}
                        >
                          {rowIndex === 0 ? group.code : ''}
                        </span>
                        <span className="font-mono text-[11.5px] text-muted">{row.label}</span>
                      </th>
                      {row.cells.map((cell, columnIndex) => {
                        const scenario = matrix.scenarios[columnIndex];
                        const isSelectedPolicy = group.key === method && row.threshold === threshold;
                        return (
                          <td
                            key={`${row.threshold}-${scenario.pi}-${scenario.ratio}`}
                            className="num"
                            style={{
                              backgroundColor: cell.isBest
                                ? 'var(--color-sage-soft)'
                                : `color-mix(in srgb, var(--color-coral) ${(1.2 + cell.intensity * 9).toFixed(1)}%, transparent)`,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setMethod(group.key);
                                setThreshold(row.threshold);
                                setPrevalence(scenario.pi);
                                setRatio(scenario.ratio);
                              }}
                              className={`inline-flex min-h-6 min-w-6 items-center justify-center gap-1 rounded px-1 py-0.5 font-mono text-[11.5px] transition-colors hover:bg-black/[0.04] ${
                                cell.isBest ? 'font-semibold text-cream' : 'text-muted'
                              } ${isSelectedPolicy ? 'ring-1 ring-cream' : ''}`}
                              title={`${group.code} ${row.label} · ${scenario.piLabel} · ${scenario.ratioLabel} : ${fmt1(cell.cost)} pour 1 000`}
                            >
                              {cell.isBest ? (
                                <>
                                  <span className="text-sage" aria-hidden="true">★</span>
                                  <span className="sr-only">meilleur coût</span>
                                </>
                              ) : null}
                              {fmt1(cell.cost)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
            <p className="m-0 max-w-[640px] text-[12.5px] leading-relaxed text-muted">
              <strong className="font-medium text-cream">Le gagnant dépend du contexte.</strong>{' '}
              {winnersText ? `Sur les ${scenarioCount} scénarios archivés, ${winnersText}.` : null} B_local l’emporte quand les
              fausses alertes pèsent lourd, B_mean dès qu’un défaut manqué coûte cher.
              {wins.A_baseline === 0
                ? ' A_baseline ne gagne aucun scénario.'
                : ` A_baseline en gagne ${wins.A_baseline}.`}{' '}
              Cliquez une colonne ou une cellule pour recharger le laboratoire ci-dessus.
            </p>
            <p className="m-0 font-mono text-[11px] leading-relaxed text-dim">
              Source : results/cost_scenarios.csv · contre-calcul automatisé (Python stdlib, tests/audit.py, même auteur)
              <br />
              C_FP = 1 · C_FN ∈ {'{'}
              {COST_PRESETS.ratio.join(', ')}
              {'}'} · π ∈ {'{'}
              {scenarioPis.join(', ')}
              {'}'} (archive) · {scenarioRatios.join(', ')}
            </p>
          </div>
        </Panel>
      </Reveal>
    </div>
  );
}
