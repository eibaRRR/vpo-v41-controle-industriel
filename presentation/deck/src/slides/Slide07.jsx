import React from 'react';
import { COSTS, METHODS, fmt1, fmtPct, getCost } from '../lib/data.js';
import { Dot, GrowWidth, Panel, PanelHeader, Reveal, SlideShell, Takeaway } from '../components/ui.jsx';

const trimStake = (value) => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export default function Slide07() {
  const { scenarios } = COSTS;
  const bMean = getCost('B_mean', 'P95', 0.1, 20);
  const bLocal = getCost('B_local', 'P95', 0.1, 20);
  const drop = (1 - bMean / bLocal) * 100;

  const pis = [...new Set(scenarios.map((scenario) => scenario.pi))].sort((a, b) => a - b);
  const ratios = [...new Set(scenarios.map((scenario) => scenario.ratio))].sort((a, b) => a - b);
  const grid = pis.map((pi) => ({
    pi,
    label: fmtPct(pi, 0),
    cells: ratios.map((ratio) => scenarios.find((scenario) => Math.abs(scenario.pi - pi) < 1e-9 && scenario.ratio === ratio)),
  }));

  return (
    <SlideShell
      index={6}
      accent="#b8432a"
      kicker="Coûts & scénarios"
      title="B_local ou B_mean : cela dépend du scénario."
      footerNote="results/cost_scenarios.csv · 72 coûts · 12 politiques × 6 scénarios"
    >
      <div className="flex h-full flex-col gap-3">
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_370px] grid-rows-[minmax(0,1fr)] gap-5">
          <Reveal delay={0.04} className="min-w-0">
            <Panel className="flex h-full flex-col px-4 py-3.5">
              <PanelHeader label="Vainqueur par scénario" color="#b8432a" right="coût pour 1 000 inspections" />

              <div className="mt-3 grid grid-cols-[128px_repeat(3,1fr)] gap-2">
                <span className="self-end pb-1 text-[14px] leading-tight text-dim">défaut manqué →</span>
                {ratios.map((ratio) => (
                  <div key={ratio} className="rounded-lg bg-panel-2 py-1.5 text-center font-mono text-[18px] font-semibold text-cream">
                    ×{ratio}
                  </div>
                ))}
              </div>

              <div className="mt-2 grid min-h-0 flex-1 grid-rows-2 gap-2.5">
                {grid.map((row) => (
                  <div key={row.label} className="grid grid-cols-[128px_repeat(3,1fr)] gap-2">
                    <div className="flex flex-col justify-center">
                      <div className="metric-xl text-[27px] text-cream">π = {row.label}</div>
                      <div className="mt-1 text-[14px] leading-snug text-dim">
                        π × r : {trimStake(row.pi * ratios[0])} → {trimStake(row.pi * ratios[ratios.length - 1])}
                      </div>
                    </div>
                    {row.cells.map((scenario) => {
                      const method = METHODS[scenario.bestMethod];
                      return (
                        <div
                          key={scenario.key}
                          className="flex flex-col justify-center rounded-xl border px-4 py-2.5"
                          style={{ backgroundColor: method.soft, borderColor: method.edge }}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              <Dot color={method.color} size={8} />
                              <span className="font-mono text-[17px] font-semibold" style={{ color: method.text }}>
                                {scenario.bestMethod}
                              </span>
                            </span>
                            <span className="font-mono text-[14px] font-medium" style={{ color: method.text }}>
                              {scenario.bestThreshold === 'P97.5' ? 'P97,5' : scenario.bestThreshold}
                            </span>
                          </div>
                          <div className="mt-1 metric-xl text-[56px] text-cream">{fmt1(scenario.bestCost)}</div>
                          <div className="mt-1 font-mono text-[14px] text-dim">π × r = {trimStake(scenario.pi * scenario.ratio)}</div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </Panel>
          </Reveal>

          <div className="flex min-w-0 flex-col gap-3">
            <Reveal delay={0.12}>
              <Panel className="px-4 py-3.5">
                <PanelHeader label="Règle de décision" color="#b8432a" right="issue des 6 scénarios" />
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-baseline justify-between gap-3 rounded-lg border border-[#e8c3b6] bg-[#f7e7e1] px-3.5 py-2.5">
                    <span className="font-mono text-[17px] text-[#94331f]">π × r ≤ 0,1</span>
                    <span className="font-mono text-[20px] font-semibold text-[#94331f]">B_local</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 rounded-lg border border-[#bcd8c9] bg-[#e4efe9] px-3.5 py-2.5">
                    <span className="font-mono text-[17px] text-[#17543a]">π × r atteint 0,2</span>
                    <span className="font-mono text-[20px] font-semibold text-[#17543a]">B_mean</span>
                  </div>
                  <div className="text-[15px] leading-snug text-muted">
                    <strong className="font-medium text-cream">A_baseline n’est jamais optimal (0/6).</strong>
                  </div>
                </div>
              </Panel>
            </Reveal>

            <Reveal delay={0.2} className="min-h-0 flex-1">
              <Panel className="flex h-full flex-col justify-center px-4 py-3">
                <PanelHeader label={'À 10\u00A0% et ×20'} color="#1f6b4a" right="B_local vs B_mean, P95" />
                <div className="mt-2.5 space-y-2.5">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-mono text-[16px] text-[#94331f]">B_local P95</span>
                      <span className="font-mono text-[40px] font-semibold leading-none tabular-nums text-cream">{fmt1(bLocal)}</span>
                    </div>
                    <div className="mt-1.5 h-[28px] overflow-hidden rounded-md bg-[#e9e6dd]">
                      <GrowWidth pct={100} color="#b8432a" delay={0.28} className="h-full rounded-md" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-mono text-[16px] text-[#17543a]">B_mean P95</span>
                      <span className="font-mono text-[40px] font-semibold leading-none tabular-nums text-cream">{fmt1(bMean)}</span>
                    </div>
                    <div className="mt-1.5 h-[28px] overflow-hidden rounded-md bg-[#e9e6dd]">
                      <GrowWidth pct={(bMean / bLocal) * 100} color="#1f6b4a" delay={0.4} className="h-full rounded-md" />
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-3 border-t border-line-soft pt-2">
                  <span className="metric-xl shrink-0 text-[56px]" style={{ color: '#1f6b4a' }}>
                    −{fmtPct(drop / 100, 0)}
                  </span>
                  <p className="m-0 text-[15px] leading-snug text-muted">
                    pour B_mean : {fmt1(bMean)} au lieu de {fmt1(bLocal)} pour 1 000 inspections.
                  </p>
                </div>
              </Panel>
            </Reveal>
          </div>
        </div>

        <Reveal delay={0.3}>
          <Takeaway color="#b8432a">
            B_local pour les pièces saines, B_mean pour les défauts manqués : mesurez C_FN et C_FP avant de choisir.
          </Takeaway>
        </Reveal>
      </div>
    </SlideShell>
  );
}
