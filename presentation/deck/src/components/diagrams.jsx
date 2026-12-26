import React from 'react';
import { m } from 'motion/react';
import { DrawPath, EASE, Reveal, useDeckMotion } from './ui.jsx';
import { fmt0, fmt3, fmt4, formatBytes } from '../lib/format.js';
import { METHOD_KEYS, P95, RESOURCES, THRESHOLDS, data, getMetric } from '../lib/data.js';

// ---------------------------------------------------------------------------
// Slide 4: end-to-end architecture in five stages
// Entrée -> branches A/B -> banques et scores -> calibration -> décision
// ---------------------------------------------------------------------------
function Arrow({ delay = 0 }) {
  return (
    <div className="flex w-9 shrink-0 items-center justify-center" aria-hidden="true">
      <svg width="28" height="18" viewBox="0 0 28 18" className="block">
        <DrawPath d="M2 9 H20" stroke="#8f8b82" strokeWidth="2.5" delay={delay} duration={0.45} />
        <path d="M19 3 L27 9 L19 15 Z" fill="#8f8b82" />
      </svg>
    </div>
  );
}

function StepCard({ step, kicker, title, accent, children, delay }) {
  return (
    <Reveal delay={delay} y={8} data-arch-card={kicker} className="min-w-0 flex-1">
      <div
        className="flex h-[400px] flex-col rounded-xl border border-line bg-white px-4 pb-5 pt-4"
        style={{ borderTop: `4px solid ${accent}` }}
      >
        <div className="flex items-center gap-2">
          <span className="font-mono text-[13px] leading-none text-dim">{step}</span>
          <span className="kicker whitespace-nowrap" style={{ color: accent, letterSpacing: '0.06em' }}>
            {kicker}
          </span>
        </div>
        <div className="mt-2 text-[20px] font-semibold leading-tight text-cream">{title}</div>
        <div className="mt-5 flex flex-1 flex-col justify-center gap-5">{children}</div>
      </div>
    </Reveal>
  );
}

function Big({ value, unit, color = '#141413', size = 38 }) {
  return (
    <div className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="metric-xl" style={{ color, fontSize: size }}>
        {value}
      </span>
      {unit ? <span className="text-[15px] leading-none text-dim">{unit}</span> : null}
    </div>
  );
}

function Small({ children, strong = false }) {
  return <div className={`text-[15.5px] leading-snug ${strong ? 'font-medium text-cream' : 'text-dim'}`}>{children}</div>;
}

function MatrixCell({ code, value, color }) {
  return (
    <div className="rounded-lg bg-panel-2 px-2 py-1.5">
      <div className="text-[13px] font-semibold leading-none" style={{ color }}>
        {code}
      </div>
      <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums text-cream">{value}</div>
    </div>
  );
}

export function ArchitectureDiagram() {
  const thresholdCount = METHOD_KEYS.length * THRESHOLDS.length;
  const validationCount = data.validation.length;
  const total = data.splits.learning + data.splits.validation + data.splits.testNormal + data.splits.testAnomaly;

  return (
    <div className="flex h-full items-center">
      <StepCard step="01" kicker="Entrée" title="Image RVB" accent="#141413" delay={0.05}>
        <Big value={fmt0(total)} unit="images" size={48} />
        <div className="space-y-2">
          <Small>1 284 × 1 168 px</Small>
          <Small>900 normales officielles + 200 images de test</Small>
          <Small strong>1 décision par image</Small>
        </div>
      </StepCard>

      <Arrow delay={0.2} />

      <StepCard step="02" kicker="Représentations" title="Deux lectures" accent="#335c81" delay={0.12}>
        <div>
          <Big value="52" unit="valeurs" color="#335c81" size={38} />
          <Small>Histogrammes RVB + texture</Small>
        </div>
        <div className="border-t border-line-soft pt-4">
          <Big value="784" unit="régions" color="#b8432a" size={38} />
          <Small>ResNet-18 figé, 28 × 28 × 128</Small>
        </div>
      </StepCard>

      <Arrow delay={0.3} />

      <StepCard step="03" kicker="Banques" title="Deux banques" accent="#b8432a" delay={0.2}>
        <div>
          <Big value={formatBytes(RESOURCES.A_bytes)} color="#335c81" size={34} />
          <Small>720 vecteurs · A_baseline</Small>
        </div>
        <div className="border-t border-line-soft pt-4">
          <Big value={formatBytes(RESOURCES.B_bytes)} color="#b8432a" size={34} />
          <Small>8 640 vecteurs · B_local, B_mean</Small>
        </div>
      </StepCard>

      <Arrow delay={0.4} />

      <StepCard step="04" kicker="Calibration" title="Seuils figés" accent="#a16207" delay={0.28}>
        <Big value={thresholdCount} unit="seuils" color="#a16207" size={48} />
        <div className="space-y-2">
          <Small>P90 → P99, sur {validationCount} normales</Small>
          <Small strong>P95 B_local = {fmt4(P95.B_local.threshold_value)}</Small>
        </div>
      </StepCard>

      <Arrow delay={0.5} />

      <StepCard step="05" kicker="Décision" title="Matrice B_local" accent="#1f6b4a" delay={0.36}>
        <div className="grid grid-cols-2 gap-2">
          <MatrixCell code="TP" value={P95.B_local.TP} color="#1f6b4a" />
          <MatrixCell code="FN" value={P95.B_local.FN} color="#b8432a" />
          <MatrixCell code="FP" value={P95.B_local.FP} color="#a16207" />
          <MatrixCell code="TN" value={P95.B_local.TN} color="#335c81" />
        </div>
        <Small strong>Coût & revue humaine</Small>
      </StepCard>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Slide 8: human review zone on the B_local score axis
// ---------------------------------------------------------------------------
export function ReviewZoneDiagram() {
  const animated = useDeckMotion();
  const W = 1152;
  const H = 138;
  const left = 8;
  const right = 1144;
  const min = 0.42;
  const max = 0.55;
  const px = (value) => left + ((value - min) / (max - min)) * (right - left);
  const p90Value = getMetric('B_local', 'P90').threshold_value;
  const p95Value = getMetric('B_local', 'P95').threshold_value;
  const p99Value = getMetric('B_local', 'P99').threshold_value;
  const p90 = px(p90Value);
  const p95 = px(p95Value);
  const p99 = px(p99Value);
  const zoneY = 22;
  const zoneH = 56;
  const axisY = 100;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Zone de revue humaine sur le score B_local, entre P90 et P99, plafonnée à 15\u00A0% du lot"
    >
      {animated ? (
        <>
          <m.rect x={left} y={zoneY} height={zoneH} rx={8} fill="#e4efe9" initial={{ width: 0 }} animate={{ width: p90 - left }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }} />
          <m.rect x={p90} y={zoneY} height={zoneH} rx={8} fill="#f6ecd7" initial={{ width: 0 }} animate={{ width: p99 - p90 }} transition={{ duration: 0.6, ease: EASE, delay: 0.24 }} />
          <m.rect x={p99} y={zoneY} height={zoneH} rx={8} fill="#f7e7e1" initial={{ width: 0 }} animate={{ width: right - p99 }} transition={{ duration: 0.6, ease: EASE, delay: 0.38 }} />
        </>
      ) : (
        <>
          <rect x={left} y={zoneY} width={p90 - left} height={zoneH} rx={8} fill="#e4efe9" />
          <rect x={p90} y={zoneY} width={p99 - p90} height={zoneH} rx={8} fill="#f6ecd7" />
          <rect x={p99} y={zoneY} width={right - p99} height={zoneH} rx={8} fill="#f7e7e1" />
        </>
      )}

      <text x={(left + p90) / 2} y={zoneY + 23} textAnchor="middle" fill="#17543a" fontSize="17" fontWeight="600" fontFamily="Inter, sans-serif">
        Accepter
      </text>
      <text x={(left + p90) / 2} y={zoneY + 43} textAnchor="middle" fill="#17543a" fontSize="14" fontFamily="Inter, sans-serif">
        score ≤ P90
      </text>

      <text x={(p90 + p99) / 2} y={zoneY + 20} textAnchor="middle" fill="#7a4a06" fontSize="17" fontWeight="600" fontFamily="Inter, sans-serif">
        Revue humaine
      </text>
      <text x={(p90 + p99) / 2} y={zoneY + 38} textAnchor="middle" fill="#7a4a06" fontSize="14" fontFamily="Inter, sans-serif">
        P90 → P99 · plafond 15{'\u00A0'}% du lot
      </text>
      <text x={(p90 + p99) / 2} y={zoneY + 53} textAnchor="middle" fill="#7a4a06" fontSize="13" fontFamily="Inter, sans-serif">
        tri par score décroissant
      </text>

      <text x={(p99 + right) / 2} y={zoneY + 23} textAnchor="middle" fill="#94331f" fontSize="17" fontWeight="600" fontFamily="Inter, sans-serif">
        Alerte auto
      </text>
      <text x={(p99 + right) / 2} y={zoneY + 43} textAnchor="middle" fill="#94331f" fontSize="14" fontFamily="Inter, sans-serif">
        score &gt; P99
      </text>

      <DrawPath d={`M${left} ${axisY} L${right} ${axisY}`} stroke="#8f8b82" strokeWidth="2" delay={0.45} duration={0.5} />
      {[
        [p90, 'P90', fmt3(p90Value)],
        [p95, 'P95', fmt3(p95Value)],
        [p99, 'P99', fmt3(p99Value)],
      ].map(([x, name, value]) => (
        <g key={name}>
          <line x1={x} x2={x} y1={zoneY + zoneH} y2={axisY + 6} stroke="#8f8b82" strokeWidth="1.5" strokeDasharray={name === 'P95' ? '3 4' : undefined} />
          <circle cx={x} cy={axisY} r={name === 'P95' ? 5.5 : 4} fill={name === 'P95' ? '#141413' : '#ffffff'} stroke="#141413" strokeWidth="1.5" />
          <text x={x} y={axisY + 20} textAnchor="middle" fill={name === 'P95' ? '#141413' : '#4f4c45'} fontSize="14" fontWeight={name === 'P95' ? 600 : 400} fontFamily="Inter, sans-serif">
            {name}
          </text>
          <text x={x} y={axisY + 35} textAnchor="middle" fill="#5e5b54" fontSize="13.5" fontFamily="Inter, sans-serif">
            {value}
          </text>
        </g>
      ))}

      <text x={left} y={13} fill="#5e5b54" fontSize="13.5" fontFamily="Inter, sans-serif">
        score B_local →
      </text>
      <text x={right} y={13} textAnchor="end" fill="#5e5b54" fontSize="13.5" fontFamily="Inter, sans-serif">
        échelle 0,42 → 0,55
      </text>
    </svg>
  );
}

export function MiniPilotRing({ defect }) {
  const cx = (defect.cx / defect.imageSize) * 100;
  const cy = (defect.cy / defect.imageSize) * 100;
  const w = (defect.width / defect.imageSize) * 100;
  const h = (defect.height / defect.imageSize) * 100;
  return (
    <span
      className="pointer-events-none absolute rounded-full border-2 border-dashed"
      style={{
        left: `${cx - w / 2}%`,
        top: `${cy - h / 2}%`,
        width: `${w}%`,
        height: `${h}%`,
        borderColor: '#a16207',
        boxShadow: '0 0 0 2px rgba(255,255,255,0.7)',
      }}
      aria-hidden="true"
    />
  );
}
