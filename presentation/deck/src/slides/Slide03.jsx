import React from 'react';
import { FREEZE_GAP, data, fmt0 } from '../lib/data.js';
import { Dot, GrowWidth, Panel, PanelHeader, Reveal, SlideShell, Takeaway } from '../components/ui.jsx';

const shortId = (imageId) => imageId.replace(/^Normal_|\.JPG$/g, '');

const SPLITS = [
  { key: 'learning', label: 'Apprentissage', value: data.splits.learning, color: '#335c81', note: 'banques A et B' },
  { key: 'validation', label: 'Validation', value: data.splits.validation, color: '#a16207', note: 'calibration des seuils' },
  { key: 'testNormal', label: 'Test · normales', value: data.splits.testNormal, color: '#5e5b54', note: 'pièces saines' },
  { key: 'testAnomaly', label: 'Test · anomalies', value: data.splits.testAnomaly, color: '#b8432a', note: 'défauts' },
].map((row) => ({ ...row, pct: (row.value / 1100) * 100 }));

const PAIR_SIDES = {
  '0470|0469': 'validation ↔ test',
  '0171|0172': 'apprentissage ↔ test',
};

const CLOSE_PAIRS = data.near.close.map((pair) => {
  const left = shortId(pair.left);
  const right = shortId(pair.right);
  return {
    key: `${left} ↔ ${right}`,
    side: PAIR_SIDES[`${left}|${right}`] || 'inter-lots',
    rmse: pair.rmse.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  };
});

const [SWAPPED_IN, SWAPPED_OUT] = data.near.swapped.map(shortId);

export default function Slide03() {
  return (
    <SlideShell
      index={2}
      accent="#a16207"
      kicker="Données & protocole"
      title="1 100 images, un protocole gelé."
      footerNote="splits_manifest.csv · results/near_all.csv · configs/frozen_protocol.yaml"
    >
      <div className="flex h-full flex-col gap-3">
        <Reveal delay={0.04}>
          <Panel className="px-5 py-3">
            <PanelHeader label="Découpage officiel VisA · candle" color="#a16207" right="1 100 images · 1 100 empreintes SHA-256 distinctes" />
            <div className="mt-2.5 flex h-[50px] w-full overflow-hidden rounded-lg border border-line bg-white">
              {SPLITS.map((split, index) => (
                <GrowWidth
                  key={split.key}
                  pct={split.pct}
                  color={split.color}
                  delay={0.12 + index * 0.07}
                  duration={0.6}
                  className="flex h-full items-center justify-center overflow-hidden border-r border-white/40 last:border-r-0"
                >
                  <span className="whitespace-nowrap font-mono text-[22px] font-semibold text-white">{split.value}</span>
                </GrowWidth>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-4">
              {SPLITS.map((split) => (
                <div key={split.key} className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Dot color={split.color} size={8} />
                    <span className="truncate text-[16px] font-medium text-cream">{split.label}</span>
                    <span className="ml-auto font-mono text-[16px] text-cream">{split.value}</span>
                  </div>
                  <div className="mt-0.5 truncate pl-4 text-[14px] text-dim">{split.note}</div>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] gap-5">
          <Reveal delay={0.16} className="min-w-0">
            <Panel className="flex h-full flex-col px-5 py-3.5">
              <PanelHeader label="Chronologie du gel" color="#a16207" right="14 décembre 2026 · UTC" />

              <div className="mt-2 grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Dot color="#a16207" size={9} />
                    <span className="font-mono text-[30px] font-semibold tracking-[-0.02em] text-cream">12:18:34</span>
                  </div>
                  <div className="mt-1.5 text-[17px] font-medium text-cream">Gel SHA-256</div>
                  <p className="m-0 mt-1 text-[14px] leading-snug text-dim">Seuils, banques et code scellés.</p>
                </div>

                <div className="flex flex-col items-center px-2">
                  <span className="whitespace-nowrap font-mono text-[26px] font-semibold" style={{ color: '#a16207' }}>
                    {FREEZE_GAP.label}
                  </span>
                  <div className="mt-2 flex items-center" aria-hidden="true">
                    <span className="block h-[2px] w-14 bg-line-strong" />
                    <span className="block h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-[#b9b4a8]" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <Dot color="#b8432a" size={9} />
                    <span className="font-mono text-[30px] font-semibold tracking-[-0.02em] text-cream">12:20:31</span>
                  </div>
                  <div className="mt-1.5 text-[17px] font-medium text-cream">Évaluation unique</div>
                  <p className="m-0 mt-1 text-[14px] leading-snug text-dim">Un seul passage sur les 200 images.</p>
                </div>
              </div>

              <p className="m-0 mt-2 border-t border-line-soft pt-2 text-[14.5px] leading-[1.45] text-dim">
                <strong className="font-medium text-cream">Avant :</strong> tirage PCG64(42), échange préventif {SWAPPED_IN} → apprentissage / {SWAPPED_OUT} → validation.{' '}
                <strong className="font-medium text-cream">Après :</strong> aucun réglage ; masques ouverts après l’évaluation.
              </p>
            </Panel>
          </Reveal>

          <Reveal delay={0.22} className="min-w-0">
            <Panel className="flex h-full flex-col px-5 py-3.5">
              <PanelHeader label="Paires proches" color="#a16207" right="pHash DCT 32×32 · Hamming ≤ 4" />

              <div className="mt-2 flex items-end gap-3">
                <span className="metric-xl text-[56px]" style={{ color: '#94331f' }}>
                  {CLOSE_PAIRS.length}
                </span>
                <div className="pb-1.5">
                  <div className="text-[17px] font-medium leading-tight text-cream">paires à RMSE &lt; 6</div>
                  <div className="mt-1 text-[14px] text-dim">
                    sur {fmt0(data.near.candidates)} candidates · {fmt0(data.near.cross)} inter-lots
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex flex-1 flex-col justify-center gap-2">
                {CLOSE_PAIRS.map((pair) => (
                  <div key={pair.key} className="rounded-lg border border-line bg-panel-2 px-3.5 py-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-mono text-[16px] font-medium text-cream">{pair.key}</span>
                      <span className="font-mono text-[15px] tabular-nums text-muted">RMSE {pair.rmse}</span>
                    </div>
                    <div className="mt-0.5 text-[14px] text-dim">{pair.side}</div>
                  </div>
                ))}
              </div>

              <p className="m-0 mt-2 border-t border-line-soft pt-2 text-[14px] leading-snug text-dim">
                Documentées sans exclusion ; le test reste inchangé. 0172 et 0469 ont une normale très similaire : portée réduite.
              </p>
            </Panel>
          </Reveal>
        </div>

        <Reveal delay={0.3}>
          <Takeaway color="#a16207">
            Seuils, banques et code sont figés avant le test : aucun réglage après avoir vu les scores.
          </Takeaway>
        </Reveal>
      </div>
    </SlideShell>
  );
}
