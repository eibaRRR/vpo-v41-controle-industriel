import React from 'react';
import { RESOURCES, TIMING, fmt0, fmt1, fmt3, fmtPct, formatBytes } from '../lib/data.js';
import { Dot, GrowWidth, Panel, PanelHeader, Reveal, SlideShell } from '../components/ui.jsx';

const LIMITS = [
  ['Test 50/50', 'Prévalence réelle à mesurer.'],
  ['Revue idéalisée', 'Inspecteur parfait, quota de 15\u00A0%.'],
  ['ResNet-18 figé', 'Aucun apprentissage des défauts.'],
  ['Paires proches', 'Deux similarités inter-lots.'],
  ['Causes = hypothèses', 'Dix cas relus, pas de vérité causale.'],
  ['Contre-calcul', 'Même auteur, non indépendant.'],
];

const DECISIONS = [
  ['01', 'Mesurer C_FN et C_FP en atelier.'],
  ['02', 'B_mean quand π × r ≥ 0,2 ; B_local sinon.'],
  ['03', 'Valider sur une autre ligne ou un autre lot.'],
];

const fmtMs = (value) => (value >= 10 ? fmt1(value) : fmt3(value));

const phase = (name) => TIMING.phases.find((item) => item.phase === name);

export default function Slide10() {
  const aExtract = phase('A_extraction');
  const aScore = phase('A_score');
  const bExtract = phase('B_extraction');
  const bScore = phase('B_score_et_ablation');
  const bankRatio = RESOURCES.B_bytes / RESOURCES.A_bytes;
  const aBarPct = (TIMING.chainA / TIMING.chainB) * 100;
  const bExtractShare = (bExtract.median / TIMING.chainB) * 100;

  const resources = [
    [formatBytes(RESOURCES.rss_after_bytes), 'RSS après évaluation', `${fmt0(RESOURCES.rss_after_bytes)} octets`],
    [formatBytes(RESOURCES.ram_bytes), 'RAM de la machine', RESOURCES.cpu],
    [formatBytes(RESOURCES.B_bytes), 'banque B · 8 640 × 128', `×${fmt1(bankRatio)} la banque A`],
  ];

  return (
    <SlideShell
      index={9}
      accent="#141413"
      kicker="Vitesse, limites & conclusion"
      title="7,6× plus lent, un gain à confirmer."
      footerNote={`results/timing.csv · results/resources.csv · RSS ${fmt0(RESOURCES.rss_after_bytes)} octets`}
    >
      <div className="grid h-full grid-cols-[minmax(0,1fr)_480px] grid-rows-[minmax(0,1fr)] gap-5">
        <div className="flex min-w-0 flex-col gap-3">
          <Reveal delay={0.04} className="min-h-0 flex-1">
            <Panel className="flex h-full flex-col px-5 py-3.5">
              <PanelHeader label="Temps par image · médiane" color="#b8432a" right="200 images · P90 sous la valeur" />

              <div className="mt-3 flex flex-1 flex-col justify-center gap-5">
                <div>
                  <div className="grid grid-cols-[92px_minmax(0,1fr)_164px] items-center gap-3">
                    <span className="font-mono text-[17px] font-semibold text-[#274a68]">Chaîne A</span>
                    <div className="flex h-[36px] items-stretch overflow-hidden rounded-md bg-[#e9e6dd]">
                      <GrowWidth pct={aBarPct} color="transparent" delay={0.16} duration={0.6} className="flex h-full overflow-hidden rounded-md">
                        <GrowWidth pct={(aExtract.median / TIMING.chainA) * 100} color="#335c81" delay={0.26} duration={0.45} className="h-full" />
                        <GrowWidth pct={(aScore.median / TIMING.chainA) * 100} color="#8aa6c0" delay={0.32} duration={0.45} className="h-full" />
                      </GrowWidth>
                    </div>
                    <div className="whitespace-nowrap text-right">
                      <div className="font-mono text-[26px] font-semibold leading-none tabular-nums text-cream">
                        {fmt3(TIMING.chainA)} <span className="text-[15px] font-medium text-dim">ms</span>
                      </div>
                      <div className="mt-1.5 text-[14px] leading-none tabular-nums text-dim">P90 {fmtMs(TIMING.chainAP90)} ms</div>
                    </div>
                  </div>
                  <div className="ml-[104px] mt-2 text-[14px] leading-snug text-dim">
                    Extraction {fmt3(aExtract.median)} ms + score {fmt3(aScore.median)} ms
                  </div>
                </div>

                <div>
                  <div className="grid grid-cols-[92px_minmax(0,1fr)_164px] items-center gap-3">
                    <span className="font-mono text-[17px] font-semibold text-[#94331f]">Chaîne B</span>
                    <div className="flex h-[36px] items-stretch overflow-hidden rounded-md bg-[#e9e6dd]">
                      <GrowWidth pct={100} color="transparent" delay={0.3} duration={0.6} className="flex h-full overflow-hidden rounded-md">
                        <GrowWidth pct={bExtractShare} color="#b8432a" delay={0.4} duration={0.45} className="h-full" />
                        <GrowWidth pct={(bScore.median / TIMING.chainB) * 100} color="#1f6b4a" delay={0.46} duration={0.45} className="h-full" />
                      </GrowWidth>
                    </div>
                    <div className="whitespace-nowrap text-right">
                      <div className="font-mono text-[26px] font-semibold leading-none tabular-nums text-cream">
                        {fmt3(TIMING.chainB)} <span className="text-[15px] font-medium text-dim">ms</span>
                      </div>
                      <div className="mt-1.5 text-[14px] leading-none tabular-nums text-dim">P90 {fmtMs(TIMING.chainBP90)} ms</div>
                    </div>
                  </div>
                  <div className="ml-[104px] mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] leading-snug text-dim">
                    <span className="inline-flex items-center gap-1.5">
                      <Dot color="#b8432a" size={8} /> Extraction {fmt3(bExtract.median)} ms
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Dot color="#1f6b4a" size={8} /> Score et ablation {fmt3(bScore.median)} ms
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-4 border-t border-line-soft pt-3">
                <span className="metric-xl shrink-0 text-[64px] leading-none" style={{ color: '#b8432a' }}>
                  ×{fmt1(TIMING.ratio)}
                </span>
                <p className="m-0 text-[16px] leading-[1.4] text-muted">
                  plus lent que la chaîne A. L’extraction B pèse{' '}
                  <strong className="font-medium text-cream">{fmtPct(bExtractShare / 100, 0)}</strong> de son temps.
                </p>
              </div>
            </Panel>
          </Reveal>

          <Reveal delay={0.16}>
            <Panel className="px-5 py-3">
              <PanelHeader label="Ressources mesurées" color="#141413" right="4 threads CPU · évaluation unique" />
              <div className="mt-2.5 grid grid-cols-3 gap-4">
                {resources.map(([value, label, sub], index) => (
                  <div key={label} className={`min-w-0 ${index > 0 ? 'border-l border-line pl-4' : ''}`}>
                    <div className="whitespace-nowrap font-mono text-[34px] font-semibold leading-none tracking-[-0.02em] text-cream">{value}</div>
                    <div className="mt-2 text-[15px] font-medium leading-tight text-cream">{label}</div>
                    <div className="mt-0.5 text-[14px] leading-snug text-dim">{sub}</div>
                  </div>
                ))}
              </div>
            </Panel>
          </Reveal>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <Reveal delay={0.1} className="min-h-0 flex-1">
            <Panel className="flex h-full flex-col px-4 py-3">
              <PanelHeader label="Limites de portée" color="#b8432a" right="à dire avant les questions" />
              <div className="mt-2 grid flex-1 grid-cols-2 gap-2">
                {LIMITS.map(([title, body], index) => (
                  <div key={title} className="flex flex-col justify-center rounded-lg border border-line bg-panel-2 px-3 py-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[13px] text-dim">{String(index + 1).padStart(2, '0')}</span>
                      <span className="text-[16px] font-semibold leading-tight text-cream">{title}</span>
                    </div>
                    <p className="m-0 mt-1 text-[14.5px] leading-[1.35] text-muted">{body}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </Reveal>

          <Reveal delay={0.2}>
            <div className="rounded-xl bg-cream px-4 py-3.5 text-white">
              <div className="flex items-baseline justify-between gap-3">
                <span className="kicker text-white/55">Conclusion</span>
                <span className="text-[14px] text-white/50">3 décisions pour la suite</span>
              </div>
              <div className="mt-2.5 space-y-2">
                {DECISIONS.map(([number, text]) => (
                  <div key={number} className="flex items-baseline gap-2.5">
                    <span className="font-mono text-[17px] font-semibold leading-none" style={{ color: '#e0a83c' }}>
                      {number}
                    </span>
                    <p className="m-0 text-[15px] leading-[1.35] text-white/90">{text}</p>
                  </div>
                ))}
              </div>
              <p className="m-0 mt-3 border-t border-white/15 pt-2.5 text-[17px] font-medium leading-snug text-white">
                Le seuil est une décision économique, pas seulement statistique.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </SlideShell>
  );
}
