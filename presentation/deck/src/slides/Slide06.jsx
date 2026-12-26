import React from 'react';
import { CURVES, METHODS, METHOD_KEYS, P95, fmt4, thresholdRows } from '../lib/data.js';
import { CurvesChart, TinyLegend } from '../components/charts.jsx';
import { Dot, GrowBar, Panel, PanelHeader, Reveal, SlideShell, Takeaway } from '../components/ui.jsx';

const LEGEND = METHOD_KEYS.map((key) => ({ color: METHODS[key].color, label: METHODS[key].key }));

const METHOD_ROLES = {
  A_baseline: 'Histogrammes RVB + texture',
  B_local: 'Top 5 des régions distantes',
  B_mean: 'Moyenne des 784 régions',
};

export default function Slide06() {
  const localRows = thresholdRows('B_local');
  const p975 = localRows.find((row) => row.threshold_name === 'P97.5');
  const p95 = P95.B_local;
  const gained = p95.TP - p975.TP;

  return (
    <SlideShell
      index={5}
      accent="#1f6b4a"
      kicker="Métriques & seuils"
      title="B_mean classe mieux, B_local alerte moins."
      footerNote="results/metrics_by_threshold.csv · results/predictions_test.csv · 200 scores d’image"
    >
      <div className="flex h-full flex-col gap-3">
        <div className="flex flex-col gap-2">
          {METHOD_KEYS.map((key, index) => {
            const method = METHODS[key];
            const ref = P95[key];
            return (
              <Reveal key={key} delay={0.04 + index * 0.05}>
                <div
                  className="grid grid-cols-[200px_minmax(0,1fr)_232px] items-center gap-4 rounded-xl border border-line bg-white px-4 py-1.5"
                  style={{ borderLeft: `4px solid ${method.color}` }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Dot color={method.color} size={8} />
                      <span className="font-mono text-[17px] font-semibold" style={{ color: method.text }}>
                        {method.key}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[14px] text-dim">{METHOD_ROLES[key]}</div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <div className="h-[10px] min-w-0 flex-1 overflow-hidden rounded-full bg-[#e9e6dd]">
                        <GrowBar pct={ref.TP} color={method.color} height={10} delay={0.16 + index * 0.06} />
                      </div>
                      <span className="w-[178px] shrink-0 whitespace-nowrap text-right font-mono text-[16px] tabular-nums text-cream">
                        {ref.TP} / 100 détectées
                      </span>
                    </div>
                    <div className="mt-1.5 whitespace-nowrap text-[14.5px] leading-tight text-dim">
                      <strong className="font-medium" style={{ color: '#94331f' }}>{ref.FN} manquées</strong> ·{' '}
                      <strong className="font-medium" style={{ color: '#7a4a06' }}>{ref.FP} fausses alertes</strong> · seuil P95{' '}
                      <span className="font-mono text-cream">{fmt4(ref.threshold_value)}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="flex items-baseline justify-end gap-2">
                      <span className="metric-xl text-[44px] text-cream">{fmt4(ref.AUROC_image)}</span>
                      <span className="text-[14px] text-dim">AUROC</span>
                    </div>
                    <div className="mt-0.5 text-[14px] text-dim">AP {fmt4(ref.AP_image)}</div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={0.2} className="min-h-0 flex-1">
          <Panel className="flex h-full flex-col px-4 py-2.5">
            <PanelHeader
              label="Courbes ROC et précision-rappel"
              color="#1f6b4a"
              right={
                <span className="font-medium" style={{ color: '#7a4a06' }}>
                  P97,5 → P95 : +{gained} détections, 0 fausse alerte en plus
                </span>
              }
            />
            <div className="mt-1 flex min-h-0 flex-1 items-center gap-4">
              <div className="min-w-0 flex-1">
                <CurvesChart kind="roc" curves={CURVES} width={550} height={154} delay={0.08} />
              </div>
              <div className="min-w-0 flex-1">
                <CurvesChart kind="pr" curves={CURVES} width={550} height={154} delay={0.16} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line-soft pt-1.5">
              <TinyLegend items={LEGEND} />
              <span className="inline-flex items-center gap-1.5 text-[14px] text-muted">
                <span className="inline-block h-[10px] w-[10px] rounded-full border-2 border-cream bg-white" aria-hidden="true" /> seuil P95
              </span>
            </div>
          </Panel>
        </Reveal>

        <Reveal delay={0.3}>
          <Takeaway color="#1f6b4a">
            L’AUROC mesure le classement, pas la facture : méthode et seuil se choisissent sur les coûts.
          </Takeaway>
        </Reveal>
      </div>
    </SlideShell>
  );
}
