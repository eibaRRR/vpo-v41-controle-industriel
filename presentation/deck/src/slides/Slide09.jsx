import React from 'react';
import { assetUrl } from '../lib/assets.js';
import { CASES, fmt4, fmtPct } from '../lib/data.js';
import { Reveal, SlideShell } from '../components/ui.jsx';

const FP_COLOR = '#a16207';
const FN_COLOR = '#b8432a';

const signedGap = (gap) => `${gap >= 0 ? '+' : '−'}${fmt4(Math.abs(gap))}`;

const FP_COUNT = CASES.filter((item) => item.error === 'FP').length;
const FN_COUNT = CASES.filter((item) => item.error === 'FN').length;

export default function Slide09() {
  return (
    <SlideShell
      index={8}
      accent="#b8432a"
      kicker="Erreurs & cas"
      title="Ce que le score rate : dix erreurs relues."
      footerNote="results/errors.csv · 683 erreurs sur 121 images · masques VisA ouverts après l’évaluation"
    >
      <div className="flex h-full flex-col gap-3">
        <div className="grid auto-rows-fr grid-cols-5 gap-3">
          {CASES.map((item, index) => {
            const isMiss = item.error === 'FN';
            const accent = isMiss ? FN_COLOR : FP_COLOR;
            const gap = item.value - item.threshold;
            return (
              <Reveal key={item.image_id} delay={0.05 + index * 0.03} className="h-full">
                <figure
                  className="m-0 flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white"
                  title={`${item.image_id} · ${item.note}`}
                >
                  <div className="relative flex h-[134px] items-center justify-center bg-[#f4f2ec]">
                    <div className="relative h-[134px] w-[160px]">
                      <img
                        src={assetUrl(item.assets.image)}
                        alt={`Bougie ${item.label === 'anomaly' ? 'avec anomalie' : 'normale'} ${item.image_id}, cas ${item.error}`}
                        className="absolute inset-0 block h-full w-full object-cover"
                        draggable="false"
                      />
                      {item.assets.mask ? (
                        <img
                          src={assetUrl(item.assets.mask)}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                          draggable="false"
                        />
                      ) : null}
                      <span
                        className="absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 font-mono text-[13px] font-semibold leading-none text-white"
                        style={{ backgroundColor: accent }}
                      >
                        {item.error}
                      </span>
                    </div>
                  </div>
                  <figcaption className="flex flex-1 flex-col justify-center px-2.5 py-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[14px] font-semibold leading-tight text-cream">{item.shortId}</span>
                      <span className="font-mono text-[15px] leading-tight tabular-nums text-cream">{fmt4(item.value)}</span>
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[13.5px] leading-tight">
                      <span className="font-mono tabular-nums" style={{ color: accent }}>
                        {signedGap(gap)}
                      </span>
                      {item.surface_pct !== null && item.surface_pct !== undefined ? (
                        <span className="text-dim">surface {fmtPct(item.surface_pct / 100, 3)}</span>
                      ) : null}
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={0.42} className="min-h-0 flex-1">
          <div className="flex h-full flex-col justify-center rounded-xl border border-line bg-white px-5 py-3">
            <div className="grid grid-cols-2 gap-8">
              <div className="min-w-0 border-l-4 pl-4" style={{ borderColor: FN_COLOR }}>
                <div className="text-[17px] font-semibold leading-tight text-cream">Défauts manqués · {FN_COUNT}</div>
                <p className="m-0 mt-1 text-[15.5px] leading-[1.42] text-muted">
                  <strong className="font-mono font-medium text-cream">000</strong> : moins de 0,1{'\u00A0'}% de la surface ·{' '}
                  <strong className="font-mono font-medium text-cream">007</strong> : 0,0026 sous le seuil ·{' '}
                  <strong className="font-mono font-medium text-cream">010</strong> : masque surtout sur le fond ·{' '}
                  <strong className="font-mono font-medium text-cream">011</strong> : contour inférieur irrégulier.
                </p>
              </div>
              <div className="min-w-0 border-l-4 pl-4" style={{ borderColor: FP_COLOR }}>
                <div className="text-[17px] font-semibold leading-tight text-cream">Fausses alertes · {FP_COUNT}</div>
                <p className="m-0 mt-1 text-[15.5px] leading-[1.42] text-muted">
                  <strong className="font-mono font-medium text-cream">0811</strong> : grandes ombres autour d’une cire conforme
                  (0,5023) · <strong className="font-mono font-medium text-cream">0488</strong> : arcs sombres près des mèches
                  (0,5777).
                </p>
              </div>
            </div>
            <p className="m-0 mt-2 border-t border-line-soft pt-1.5 text-[14px] leading-snug text-dim">
              <strong className="font-medium text-cream">Causes = hypothèses.</strong> Les cadres viennent des masques VisA officiels,
              ouverts après l’évaluation, jamais du modèle.
            </p>
          </div>
        </Reveal>
      </div>
    </SlideShell>
  );
}
