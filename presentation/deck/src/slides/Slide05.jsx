import React from 'react';
import { assetUrl } from '../lib/assets.js';
import { DEFECT, METHODS, PILOT_0714, PILOT_PAIRS, fmt4, getPilotAssets } from '../lib/data.js';
import { MiniPilotRing } from '../components/diagrams.jsx';
import { PilotPairsChart } from '../components/charts.jsx';
import { Dot, GrowBar, Panel, PanelHeader, Reveal, SlideShell, Takeaway } from '../components/ui.jsx';

const METHOD_ORDER = ['A_baseline', 'B_local', 'B_mean'];

export default function Slide05() {
  const assets = getPilotAssets('Normal_0714.JPG');
  const orig = PILOT_0714.original;
  const copie = PILOT_0714.copie;
  const rows = METHOD_ORDER.map((key) => {
    const method = METHODS[key];
    const before = orig[key];
    const after = copie[key];
    return { key, method, before, after, delta: after - before, ratio: after / before };
  });

  return (
    <SlideShell
      index={4}
      accent="#a16207"
      kicker="Pilote"
      title="Une tache de 16 pixels change tout."
      footerNote="results/pilot.csv · figures/pilote.png · tache 16 × 16 px, centre (114,5 ; 107,5)"
    >
      <div className="flex h-full flex-col gap-3">
        <div className="grid min-h-0 flex-1 grid-cols-[500px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-5">
          <div className="flex min-w-0 flex-col gap-3">
            <Reveal delay={0.05}>
              <div className="grid grid-cols-2 gap-3">
                <figure className="m-0 min-w-0">
                  <div className="relative h-[158px] overflow-hidden rounded-xl bg-[#efede6]">
                    <img
                      src={assetUrl(assets.original)}
                      alt="Bougie normale Normal_0714 originale, sans tache"
                      className="block h-full w-full object-cover"
                      draggable="false"
                    />
                  </div>
                  <figcaption className="mt-1.5">
                    <div className="text-[17px] font-medium text-cream">Original</div>
                    <div className="text-[14px] leading-snug text-dim">hors banque · 32 autres références</div>
                  </figcaption>
                </figure>
                <figure className="m-0 min-w-0">
                  <div className="relative h-[158px] overflow-hidden rounded-xl bg-[#efede6]">
                    <img
                      src={assetUrl(assets.copie)}
                      alt="Copie de Normal_0714 avec une tache sombre synthétique de 16 pixels"
                      className="block h-full w-full object-cover"
                      draggable="false"
                    />
                    <MiniPilotRing defect={DEFECT} />
                  </div>
                  <figcaption className="mt-1.5">
                    <div className="text-[17px] font-medium text-cream">Copie + tache</div>
                    <div className="text-[14px] leading-snug text-dim">tache 16 px, à x = 107, y = 100</div>
                  </figcaption>
                </figure>
              </div>
            </Reveal>

            <Reveal delay={0.16} className="min-h-0 flex-1">
              <Panel className="flex h-full flex-col px-4 py-2">
                <PanelHeader label="Cinq paires · B_local" color="#b8432a" right="original → copie" />
                <div className="mt-0.5 min-h-0 flex-1">
                  <PilotPairsChart pairs={PILOT_PAIRS} width={466} height={156} />
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-line-soft pt-1.5">
                  <div className="flex items-center gap-4 text-[14px] text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-[9px] w-[9px] rounded-full border-2 border-[#8f8b82] bg-white" aria-hidden="true" /> original
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block h-[10px] w-[10px] rounded-full bg-[#b8432a]" aria-hidden="true" /> copie + tache
                    </span>
                  </div>
                  <span className="text-[13.5px] text-dim">échelle 0 → 1</span>
                </div>
                <p className="m-0 mt-1 text-[14px] leading-snug text-dim">
                  Les cinq copies montent entre 0,847 et 0,860 ; pour A_baseline, les dix scores restent entre 0,021 et 0,097.
                </p>
              </Panel>
            </Reveal>
          </div>

          <Reveal delay={0.1} className="min-w-0">
            <Panel className="flex h-full flex-col px-5 py-4">
              <PanelHeader label="Score sur Normal_0714" color="#a16207" right="échelle 0 → 1" />

              <div className="mt-3 flex flex-1 flex-col justify-center gap-3.5">
                {rows.map((row, index) => {
                  const hero = row.key === 'B_local';
                  return (
                    <div key={row.key} className="border-t border-line-soft pt-3 first:border-t-0 first:pt-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="flex items-baseline gap-2">
                          <Dot color={row.method.color} size={8} />
                          <span className="font-mono text-[17px] font-semibold" style={{ color: row.method.text }}>
                            {row.key}
                          </span>
                          <span className="text-[14px] text-dim">{row.method.name}</span>
                        </div>
                        <span
                          className="font-mono font-semibold tabular-nums"
                          style={{
                            color: hero ? '#94331f' : row.method.text,
                            fontSize: hero ? 56 : 30,
                            lineHeight: 1,
                          }}
                        >
                          ×{row.ratio.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-1.5">
                        <div className="grid grid-cols-[52px_minmax(0,1fr)_68px] items-center gap-2.5">
                          <span className="text-[14px] text-dim">avant</span>
                          <div className="h-[10px] w-full overflow-hidden rounded-full bg-[#e9e6dd]">
                            <GrowBar pct={row.before * 100} color={row.method.color} height={10} delay={0.24 + index * 0.08} style={{ opacity: 0.32 }} />
                          </div>
                          <span className="text-right font-mono text-[15px] tabular-nums text-muted">{fmt4(row.before)}</span>
                        </div>
                        <div className="grid grid-cols-[52px_minmax(0,1fr)_68px] items-center gap-2.5">
                          <span className="text-[14px] font-medium text-cream">après</span>
                          <div className="h-[10px] w-full overflow-hidden rounded-full bg-[#e9e6dd]">
                            <GrowBar pct={row.after * 100} color={row.method.color} height={10} delay={0.3 + index * 0.08} />
                          </div>
                          <span className="text-right font-mono text-[15px] font-medium tabular-nums text-cream">{fmt4(row.after)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 border-t border-line pt-2.5 text-[15px] leading-snug text-muted">
                <strong className="font-medium text-cream">B_local réagit à la variation locale.</strong> A, qui résume l’image entière,
                ne bouge presque pas. Le pilote valide l’implémentation, pas la performance.
              </div>
            </Panel>
          </Reveal>
        </div>

        <Reveal delay={0.3}>
          <Takeaway color="#a16207">
            B_local voit la tache locale, A ne voit rien : le pilote vérifie le code, pas la performance.
          </Takeaway>
        </Reveal>
      </div>
    </SlideShell>
  );
}
