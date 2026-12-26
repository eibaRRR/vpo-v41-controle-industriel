import React from 'react';
import { P95, fmt1, fmtPct } from '../lib/data.js';
import { Dot, GrowWidth, Reveal, SlideShell, Takeaway } from '../components/ui.jsx';

const CORAL = '#b8432a';
const AMBER = '#d9a441';
const AMBER_TEXT = '#7a4a06';

const trim = (value, maxDigits = 4) =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: maxDigits });

function buildCase(pi, ratio) {
  const fnr = P95.B_local.FNR;
  const fpr = P95.B_local.FPR;
  const fnPart = pi * fnr * ratio;
  const fpPart = (1 - pi) * fpr;
  const total = fnPart + fpPart;
  return {
    pi,
    ratio,
    total,
    cost: total * 1000,
    fnCost: fnPart * 1000,
    fpCost: fpPart * 1000,
    fnShare: (fnPart / total) * 100,
    fpShare: (fpPart / total) * 100,
  };
}

const TERMS = [
  { symbol: 'π', label: 'prévalence', detail: '1\u00A0% ou 10\u00A0% de défauts', color: '#141413' },
  { symbol: 'FNR', label: 'défauts manqués', detail: '56 sur 100 anomalies', color: CORAL },
  { symbol: 'FPR', label: 'fausses alertes', detail: '2 sur 100 pièces saines', color: AMBER_TEXT },
  { symbol: 'r', label: 'coût relatif', detail: 'défaut manqué ÷ fausse alerte', color: '#141413' },
];

export default function Slide02() {
  const low = buildCase(0.01, 20);
  const high = buildCase(0.1, 20);
  const ratio = high.cost / low.cost;
  const rows = [
    { data: low, tag: 'π = 1\u00A0% · ×20', delay: 0.22 },
    { data: high, tag: 'π = 10\u00A0% · ×20', delay: 0.34 },
  ];

  return (
    <SlideShell
      index={1}
      accent="#a16207"
      kicker="Cadre économique"
      title="Toutes les erreurs ne coûtent pas pareil."
      footerNote="src/metrics.py · cost(pi, r, fpr, fnr) · results/cost_scenarios.csv"
    >
      <div className="flex h-full flex-col gap-2.5">
        <Reveal delay={0.04}>
          <div className="rounded-xl border border-line bg-panel-2 px-6 py-2.5">
            <div className="kicker" style={{ color: AMBER_TEXT }}>
              Coût espéré par image
            </div>
            <div className="mt-1.5 text-center font-mono text-[42px] font-semibold leading-none tracking-[-0.02em] text-cream">
              E = π × FNR × r + (1 − π) × FPR
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="grid grid-cols-4 gap-6">
            {TERMS.map((term) => (
              <div key={term.symbol} className="min-w-0 border-t-2 border-line pt-2.5" style={{ borderTopColor: term.color }}>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[24px] font-semibold leading-none" style={{ color: term.color }}>
                    {term.symbol}
                  </span>
                  <span className="text-[16px] font-medium leading-tight text-cream">{term.label}</span>
                </div>
                <div className="mt-1.5 text-[14px] leading-snug text-dim">{term.detail}</div>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.16} className="min-h-0 flex-1">
          <div className="flex h-full flex-col justify-center">
            <div className="flex items-baseline justify-between gap-4">
              <span className="kicker" style={{ color: CORAL }}>
                Deux exemples · B_local au seuil P95
              </span>
              <span className="flex items-baseline gap-2">
                <span className="metric-xl text-[36px]" style={{ color: CORAL }}>
                  ×{fmt1(ratio)}
                </span>
                <span className="text-[14px] text-dim">quand π passe de 1{'\u00A0'}% à 10{'\u00A0'}%</span>
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-4">
              {rows.map(({ data, tag, delay }) => (
                <div key={tag} className="border-t border-line-soft pt-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[18px] font-medium text-cream">{tag}</span>
                    <span className="flex items-baseline gap-2">
                      <span className="metric-xl text-[56px] text-cream">{fmt1(data.cost)}</span>
                      <span className="text-[14px] text-dim">/ 1 000 inspections</span>
                    </span>
                  </div>
                  <div className="mt-2.5 flex h-[26px] w-full overflow-hidden rounded-md bg-[#e9e6dd]">
                    <GrowWidth pct={data.fnShare} color={CORAL} delay={delay} duration={0.7} className="flex h-full items-center justify-center overflow-hidden">
                      {data.fnShare > 24 ? (
                        <span className="whitespace-nowrap px-2 text-[14px] font-semibold text-white">{fmt1(data.fnCost)}</span>
                      ) : null}
                    </GrowWidth>
                    <GrowWidth pct={data.fpShare} color={AMBER} delay={delay + 0.1} duration={0.7} className="flex h-full items-center justify-center overflow-hidden">
                      {data.fpShare > 24 ? (
                        <span className="whitespace-nowrap px-2 text-[14px] font-semibold text-[#2a2010]">{fmt1(data.fpCost)}</span>
                      ) : null}
                    </GrowWidth>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px]">
                    <span className="inline-flex items-center gap-2 text-muted">
                      <Dot color={CORAL} size={8} /> Défauts manqués
                      <strong className="font-mono font-medium text-cream">{fmt1(data.fnCost)}</strong>
                      <span className="text-dim">({fmtPct(data.fnShare / 100, 1)})</span>
                    </span>
                    <span className="inline-flex items-center gap-2 text-muted">
                      <Dot color={AMBER} size={8} /> Fausses alertes
                      <strong className="font-mono font-medium text-cream">{fmt1(data.fpCost)}</strong>
                      <span className="text-dim">({fmtPct(data.fpShare / 100, 1)})</span>
                    </span>
                    <span className="ml-auto font-mono text-[13.5px] text-dim">
                      {trim(data.pi, 2)} × 0,56 × 20 + {trim(1 - data.pi, 2)} × 0,02 = {trim(data.total)} / image
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.3}>
          <Takeaway color="#a16207">
            À 1{'\u00A0'}%, 1 000 inspections comptent 10 défauts et 990 pièces saines : le FNR porte sur 10 images, le FPR sur 990.
          </Takeaway>
        </Reveal>
      </div>
    </SlideShell>
  );
}
