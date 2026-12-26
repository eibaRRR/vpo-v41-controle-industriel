import React from 'react';
import { DrawPath, SvgLabel } from './ui.jsx';
import { fmt1, fmt3 } from '../lib/format.js';

// ---------------------------------------------------------------------------
// ROC / precision-recall charts recomputed from the 200 frozen test scores
// ---------------------------------------------------------------------------
export function CurvesChart({ kind = 'roc', curves, width = 550, height = 160, delay = 0 }) {
  const isRoc = kind === 'roc';
  const xKey = isRoc ? 'fpr' : 'recall';
  const yKey = isRoc ? 'tpr' : 'precision';
  const xLabel = isRoc ? 'FPR' : 'Rappel';
  const yLabel = isRoc ? 'Rappel' : 'Précision';
  const L = 50;
  const R = 14;
  const T = 14;
  const B = 40;
  const px = (value) => L + Math.max(0, Math.min(1, value)) * (width - L - R);
  const py = (value) => T + (1 - Math.max(0, Math.min(1, value))) * (height - T - B);
  const ticks = [0, 0.5, 1];
  const pathFor = (points) =>
    points.map((point, index) => `${index === 0 ? 'M' : 'L'}${px(point[xKey]).toFixed(2)},${py(point[yKey]).toFixed(2)}`).join(' ');

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={isRoc ? 'Courbes ROC des trois méthodes, seuil P95 marqué' : 'Courbes précision-rappel des trois méthodes, seuil P95 marqué'}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={px(tick)} x2={px(tick)} y1={T} y2={height - B} stroke="#efede6" strokeWidth="1" />
            <line x1={L} x2={width - R} y1={py(tick)} y2={py(tick)} stroke="#efede6" strokeWidth="1" />
            <SvgLabel x={px(tick)} y={height - B + 19} size={14} anchor="middle" fill="#5e5b54">
              {fmt1(tick)}
            </SvgLabel>
            <SvgLabel x={L - 9} y={py(tick) + 5} size={14} anchor="end" fill="#5e5b54">
              {fmt1(tick)}
            </SvgLabel>
          </g>
        ))}

        {isRoc ? (
          <line x1={L} x2={width - R} y1={height - B} y2={T} stroke="#cfcbc0" strokeDasharray="5 6" strokeWidth="1.5" />
        ) : (
          <line x1={L} x2={width - R} y1={py(0.5)} y2={py(0.5)} stroke="#cfcbc0" strokeDasharray="5 6" strokeWidth="1.5" />
        )}

        {curves.map((curve, index) => (
          <DrawPath
            key={curve.key}
            d={pathFor(curve[isRoc ? 'roc' : 'pr'])}
            stroke={curve.color}
            strokeWidth="3"
            delay={delay + 0.12 + index * 0.08}
            duration={0.8}
          />
        ))}

        {curves.map((curve) => {
          const marker = curve.markers.find((item) => item.name === 'P95');
          if (!marker) return null;
          const cx = px(marker[xKey]);
          const cy = py(marker[yKey]);
          return (
            <g key={`marker-${curve.key}`}>
              <circle cx={cx} cy={cy} r="5.5" fill="#ffffff" stroke={curve.color} strokeWidth="2.5" />
              <circle cx={cx} cy={cy} r="2" fill={curve.color} />
            </g>
          );
        })}

        <SvgLabel x={(L + width - R) / 2} y={height - 4} size={14} anchor="middle" fill="#4f4c45">
          {xLabel}
        </SvgLabel>
        <SvgLabel
          x={14}
          y={(T + height - B) / 2}
          size={14}
          anchor="middle"
          fill="#4f4c45"
          transform={`rotate(-90 14 ${(T + height - B) / 2})`}
        >
          {yLabel}
        </SvgLabel>
      </svg>
    </figure>
  );
}

// ---------------------------------------------------------------------------
// Slide 5: B_local before/after on the five pilot pairs (0..1 score axis)
// ---------------------------------------------------------------------------
export function PilotPairsChart({ pairs, width = 466, height = 156 }) {
  const left = 54;
  const right = width - 62;
  const top = 2;
  const rowGap = 25;
  const axisY = height - 24;
  const px = (value) => left + Math.max(0, Math.min(1, value)) * (right - left);
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Score B_local des cinq paires du pilote : original autour de 0,42 à 0,49, copie entre 0,847 et 0,860"
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={px(tick)} x2={px(tick)} y1={top - 2} y2={axisY} stroke="#efede6" strokeWidth="1" />
          <text x={px(tick)} y={axisY + 19} textAnchor="middle" fontSize="14" fill="#5e5b54" fontFamily="Inter, sans-serif">
            {fmt1(tick)}
          </text>
        </g>
      ))}

      {pairs.map((pair, index) => {
        const y = top + 13 + index * rowGap;
        const before = px(pair.original.B_local);
        const after = px(pair.copie.B_local);
        const id = pair.original.image_id.replace(/^Normal_|\.JPG$/g, '');
        return (
          <g key={id}>
            <text x={left - 10} y={y + 5} textAnchor="end" fontSize="14" fill="#5e5b54" fontFamily="Inter, sans-serif">
              {id}
            </text>
            <line x1={before} x2={after} y1={y} y2={y} stroke="#e8c3b6" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx={before} cy={y} r="5" fill="#ffffff" stroke="#8f8b82" strokeWidth="2" />
            <circle cx={after} cy={y} r="6" fill="#b8432a" />
            <text x={width - 2} y={y + 5} textAnchor="end" fontSize="14" fill="#94331f" fontFamily="Inter, sans-serif">
              {fmt3(pair.copie.B_local)}
            </text>
          </g>
        );
      })}

      <line x1={left} x2={right} y1={axisY} y2={axisY} stroke="#cfcbc0" strokeWidth="1.5" />
    </svg>
  );
}

export function TinyLegend({ items }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[14px] text-muted">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-2">
          <span className="inline-block h-[3px] w-[18px] rounded-full" style={{ backgroundColor: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}
