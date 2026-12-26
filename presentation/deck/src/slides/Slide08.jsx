import React from 'react';
import { P95, REVIEW, fmt1, fmt4, fmtPct } from '../lib/data.js';
import { ReviewZoneDiagram } from '../components/diagrams.jsx';
import { GrowWidth, KeyFigure, Reveal, SlideShell } from '../components/ui.jsx';

const findRow = (pi, ratio) =>
  REVIEW.rows.find((row) => Math.abs(row.pi - pi) < 1e-9 && row.ratio === ratio);

const findCell = (row, fee) => row.cells.find((cell) => Math.abs(cell.fee - fee) < 1e-9);

const fmtCost = (value) => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export default function Slide08() {
  const testRow = findRow(0.5, 1);
  const simLow = findRow(0.01, 1);
  const simHigh = findRow(0.1, 1);
  const fee = 0.2;
  const headline = [findRow(0.1, 20), findRow(0.01, 20)].map((row) => {
    const cell = findCell(row, fee);
    return {
      row,
      cell,
      keepPct: (cell.cost / row.noReview) * 100,
      dropPct: (1 - cell.cost / row.noReview) * 100,
    };
  });
  const remaining = testRow.FP + testRow.FN;
  const before = P95.B_local.FP + P95.B_local.FN;

  return (
    <SlideShell
      index={7}
      accent="#a16207"
      kicker="Revue humaine"
      title={'30 places de revue, 15\u00A0% du lot.'}
      footerNote="results/human_zone.csv · 27 combinaisons · opérateur supposé infaillible"
    >
      <div className="flex h-full flex-col gap-2.5">
        <Reveal delay={0.04}>
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="kicker" style={{ color: '#a16207' }}>
                Zone de revue sur le score B_local
              </span>
              <span className="font-mono text-[14px] text-dim">P95 B_local = {fmt4(P95.B_local.threshold_value)}</span>
            </div>
            <div className="mt-1">
              <ReviewZoneDiagram />
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.12}>
          <div className="grid grid-cols-3 gap-6 rounded-xl border border-line bg-white px-5 py-2.5">
            <KeyFigure
              value={`${testRow.reviewed} / ${testRow.N}`}
              label="places de contrôle utilisées"
              sub={`${fmtPct(testRow.reviewRate, 0)} du lot · plafond atteint`}
              color="#a16207"
              size={56}
            />
            <KeyFigure
              value={String(remaining)}
              label="erreurs restantes après revue"
              sub={`${testRow.FP} FP + ${testRow.FN} FN, contre ${before} sans revue`}
              color="#94331f"
              size={56}
            />
            <KeyFigure
              value={`${REVIEW.savingCount} / ${REVIEW.totalCount}`}
              label="combinaisons où la revue réduit le coût"
              sub="4 perdantes, toutes à 0,50 par contrôle"
              color="#17543a"
              size={56}
            />
          </div>
        </Reveal>

        <Reveal delay={0.2} className="min-h-0 flex-1">
          <div className="flex h-full flex-col rounded-xl border border-line bg-white px-5 py-2.5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="kicker" style={{ color: '#1f6b4a' }}>
                Effet sur le coût · tarif 0,20
              </span>
              <span className="text-[14px] text-dim">B_local P95 · pour 1 000 inspections</span>
            </div>

            <div className="mt-2 grid flex-1 grid-cols-2 gap-8">
              {headline.map(({ row, cell, keepPct, dropPct }) => (
                <div key={row.key} className="flex min-w-0 flex-col justify-center">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[15px] font-medium text-cream">π = {row.piLabel} · défaut manqué ×{row.ratio}</span>
                    <span className="text-[14px] text-dim">−{fmtPct(dropPct / 100, 1)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-[16px] tabular-nums text-dim">{fmt1(row.noReview)}</span>
                    <span className="text-[16px] text-dim">→</span>
                    <span className="font-mono text-[28px] font-semibold tabular-nums text-cream">{fmtCost(cell.cost)}</span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-[96px] shrink-0 whitespace-nowrap text-[14px] text-dim">Sans revue</span>
                      <div className="h-[12px] flex-1 overflow-hidden rounded-full bg-[#e9e6dd]">
                        <GrowWidth pct={100} color="#cfcbc0" delay={0.26} duration={0.55} className="h-full rounded-full" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="w-[96px] shrink-0 whitespace-nowrap text-[14px] text-cream">Avec revue</span>
                      <div className="h-[12px] flex-1 overflow-hidden rounded-full bg-[#e9e6dd]">
                        <GrowWidth pct={keepPct} color="#1f6b4a" delay={0.36} duration={0.65} className="h-full rounded-full" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <p className="m-0 mt-2 border-t border-line-soft pt-1.5 text-[14px] leading-snug text-dim">
              <strong className="font-medium text-cream">Limites :</strong> inspecteur parfait supposé, sans erreur de revue ni temps d’attente ;
              15{'\u00A0'}% est un budget, pas une mesure. Sur les mélanges simulés, {fmtPct(simLow.reviewRate, 2)} du lot est contrôlé à 1{'\u00A0'}%, {fmtPct(simHigh.reviewRate, 2)} à 10{'\u00A0'}%.
            </p>
          </div>
        </Reveal>
      </div>
    </SlideShell>
  );
}
