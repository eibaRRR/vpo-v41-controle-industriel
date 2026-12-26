import React from 'react';
import { assetUrl } from '../lib/assets.js';
import { CASE_BY_ID, fmt4 } from '../lib/data.js';
import { Reveal, SlideFooter } from '../components/ui.jsx';

const HERO_IDS = ['Normal_0811.JPG', 'Normal_0488.JPG', 'Anomaly_000.JPG', 'Anomaly_007.JPG'];

const FN = '#b8432a';
const FP = '#a16207';

function HeroTile({ imageId, delay }) {
  const item = CASE_BY_ID[imageId];
  if (!item) return null;
  const isMiss = item.error === 'FN';
  const accent = isMiss ? FN : FP;
  return (
    <Reveal delay={delay} y={10} className="min-w-0">
      <figure
        className="relative m-0 h-[232px] overflow-hidden rounded-xl bg-[#efede6]"
        title={`${item.image_id} · ${item.note}`}
      >
        <img
          src={assetUrl(item.assets.image)}
          alt={`Bougie ${item.label === 'anomaly' ? 'avec anomalie' : 'normale'} ${item.image_id}, cas ${item.error} au seuil P95`}
          className="absolute inset-0 block h-full w-full object-cover"
          draggable="false"
        />
        <span
          className="absolute left-3 top-3 rounded-md px-2 py-1 text-[13px] font-semibold leading-none text-white"
          style={{ backgroundColor: accent }}
        >
          {isMiss ? 'Défaut manqué' : 'Fausse alerte'}
        </span>
        <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-white px-3 py-2">
          <span className="font-mono text-[13px] text-cream">{item.shortId}</span>
          <span className="font-mono text-[13px] tabular-nums text-dim">{fmt4(item.value)}</span>
        </figcaption>
      </figure>
    </Reveal>
  );
}

export default function Slide01() {
  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden px-16 pb-6 pt-8">
      <div className="paper-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />

      <header className="relative flex shrink-0 items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-11 items-center justify-center rounded-md bg-cream font-mono text-[13px] font-semibold tracking-[0.06em] text-white">
            V41
          </span>
          <span className="text-[15px] font-medium text-cream">Contrôle industriel · VisA candle</span>
        </div>
        <span className="kicker text-dim">Soutenance 2026</span>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col justify-center">
        <Reveal delay={0.04}>
          <p className="kicker m-0" style={{ color: '#a16207' }}>
            Soutenance de fin d’études · EMSI Tanger
          </p>
        </Reveal>

        <Reveal delay={0.1} y={12}>
          <h1 className="m-0 mt-2 text-[68px] font-semibold leading-[1.02] tracking-[-0.04em] text-cream">
            Le coût des erreurs de contrôle.
          </h1>
        </Reveal>

        <Reveal delay={0.16}>
          <div className="mt-3 flex items-end justify-between gap-8">
            <p className="m-0 max-w-[780px] text-[21px] leading-[1.42] text-muted">
              Une image, une décision. Ce que coûte vraiment une erreur dépend de la prévalence et du prix du défaut manqué.
            </p>
            <p className="m-0 shrink-0 text-[16px] leading-snug text-muted">
              <strong className="font-semibold text-cream">Maaroufi Rabie</strong>
              <br />
              EMSI Tanger · Décembre 2026
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.2} className="mt-5">
          <div className="grid grid-cols-4 gap-4">
            {HERO_IDS.map((id, index) => (
              <HeroTile key={id} imageId={id} delay={0.24 + index * 0.05} />
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.42} className="mt-5 border-t border-line pt-4">
          <div className="grid grid-cols-3 gap-8">
            <div>
              <div className="metric-xl text-[56px] text-cream">1 100</div>
              <div className="mt-1.5 text-[17px] font-medium leading-tight text-cream">images VisA · candle</div>
              <div className="mt-0.5 text-[15px] leading-snug text-dim">900 normales officielles + 200 images de test</div>
            </div>
            <div>
              <div className="metric-xl text-[56px]" style={{ color: '#b8432a' }}>
                3
              </div>
              <div className="mt-1.5 text-[17px] font-medium leading-tight text-cream">méthodes comparées</div>
              <div className="mt-0.5 text-[15px] leading-snug text-dim">A · B_local · B_mean, même protocole</div>
            </div>
            <div>
              <div className="metric-xl text-[56px] text-cream">6</div>
              <div className="mt-1.5 text-[17px] font-medium leading-tight text-cream">scénarios économiques</div>
              <div className="mt-0.5 text-[15px] leading-snug text-dim">π 1{'\u00A0'}% ou 10{'\u00A0'}% · défaut manqué ×1, ×5, ×20</div>
            </div>
          </div>
        </Reveal>
      </div>

      <SlideFooter index={0} footerNote="Soutenance · Maaroufi Rabie · EMSI Tanger · 14 décembre 2026" />
    </div>
  );
}
