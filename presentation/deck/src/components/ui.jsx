import React, { createContext, useContext } from 'react';
import { m } from 'motion/react';

export const EASE = [0.2, 0.7, 0.2, 1];

// When false (print, PDF, overview thumbnails, prefers-reduced-motion), every
// primitive renders its final state directly: no opacity 0, no zero-width bar.
export const DeckMotionContext = createContext(true);
export const useDeckMotion = () => useContext(DeckMotionContext);

export function Reveal({ children, className = '', delay = 0, y = 10, x = 0, style, duration = 0.4, ...rest }) {
  const animated = useDeckMotion();
  if (!animated) {
    return (
      <div className={className} style={style} {...rest}>
        {children}
      </div>
    );
  }
  return (
    <m.div
      className={className}
      style={style}
      initial={{ opacity: 0, y, x }}
      animate={{ opacity: 1, y: 0, x: 0 }}
      transition={{ duration, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </m.div>
  );
}

export function DrawPath({ d, stroke, strokeWidth = 3, fill = 'none', delay = 0, duration = 0.9, opacity = 1, strokeDasharray, strokeLinecap = 'round' }) {
  const animated = useDeckMotion();
  if (!animated) {
    return (
      <path
        d={d}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap={strokeLinecap}
        strokeLinejoin="round"
        opacity={opacity}
        strokeDasharray={strokeDasharray}
      />
    );
  }
  return (
    <m.path
      d={d}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin="round"
      opacity={opacity}
      strokeDasharray={strokeDasharray}
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration, delay, ease: EASE }}
    />
  );
}

export function GrowBar({ pct, color, className = '', height = 10, delay = 0, duration = 0.65, radius = 999, style }) {
  const animated = useDeckMotion();
  const width = `${Math.max(0, Math.min(100, pct))}%`;
  const base = {
    display: 'block',
    height,
    borderRadius: radius,
    backgroundColor: color,
    ...style,
  };
  if (!animated) return <span className={className} style={{ ...base, width }} aria-hidden="true" />;
  return (
    <m.span
      className={className}
      style={base}
      initial={{ width: 0 }}
      animate={{ width }}
      transition={{ duration, delay, ease: EASE }}
      aria-hidden="true"
    />
  );
}

export function GrowWidth({ pct, color, className = '', delay = 0, duration = 0.65, style, children }) {
  const animated = useDeckMotion();
  const width = `${Math.max(0, Math.min(100, pct))}%`;
  if (!animated) {
    return (
      <div className={className} style={{ width, backgroundColor: color, ...style }}>
        {children}
      </div>
    );
  }
  return (
    <m.div
      className={className}
      style={{ backgroundColor: color, ...style }}
      initial={{ width: 0 }}
      animate={{ width }}
      transition={{ duration, delay, ease: EASE }}
    >
      {children}
    </m.div>
  );
}

export function Dot({ color, size = 8, className = '' }) {
  return <span className={`inline-block shrink-0 rounded-full ${className}`} style={{ width: size, height: size, backgroundColor: color }} aria-hidden="true" />;
}

export function Panel({ children, className = '', tone = 'white' }) {
  const bg = tone === 'soft' ? 'bg-panel-2' : tone === 'ink' ? 'bg-cream text-white' : 'bg-white';
  return <div className={`rounded-xl border border-line ${bg} ${className}`}>{children}</div>;
}

export function PanelHeader({ label, color = '#141413', right, className = '' }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${className}`}>
      <span className="kicker" style={{ color }}>
        {label}
      </span>
      {right ? <span className="text-[14px] leading-tight text-dim">{right}</span> : null}
    </div>
  );
}

export function KeyFigure({ value, label, sub, color = '#141413', size = 56, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="metric-xl" style={{ color, fontSize: size }}>
        {value}
      </div>
      <div className="mt-2 text-[17px] font-medium leading-tight text-cream">{label}</div>
      {sub ? <div className="mt-1 text-[14px] leading-snug text-dim">{sub}</div> : null}
    </div>
  );
}

export function Takeaway({ children, color = '#141413', label = 'À retenir', className = '' }) {
  return (
    <div
      data-takeaway=""
      className={`flex shrink-0 items-center gap-4 rounded-xl border border-line bg-white px-5 py-2.5 ${className}`}
      style={{ borderLeft: `4px solid ${color}` }}
    >
      <span className="kicker shrink-0" style={{ color }}>
        {label}
      </span>
      <p className="m-0 text-[16px] font-medium leading-[1.35] text-cream">{children}</p>
    </div>
  );
}

export function SlideFooter({ index, footerNote }) {
  return (
    <footer className="mt-3 flex shrink-0 items-center justify-between gap-6 border-t border-line pt-2 text-[12px] leading-tight text-dim">
      <span className="truncate">V41 · {footerNote}</span>
      <span className="shrink-0 tabular-nums text-muted">{String(index + 1).padStart(2, '0')} / 10</span>
    </footer>
  );
}

export function SlideShell({ index, kicker, title, lead, footerNote, accent = '#141413', children, contentClassName = '' }) {
  return (
    <div className="relative flex h-full w-full flex-col px-16 pb-6 pt-9">
      <header className="shrink-0">
        <div className="flex items-center gap-3">
          <span className="h-[3px] w-8 shrink-0 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
          <span className="kicker" style={{ color: accent }}>
            {kicker}
          </span>
        </div>
        <h2 className="m-0 mt-2.5 max-w-[1152px] text-[46px] font-semibold leading-[1.05] tracking-[-0.032em] text-cream">
          {title}
        </h2>
        {lead ? <p className="m-0 mt-2 max-w-[1040px] text-[19px] leading-[1.45] text-muted">{lead}</p> : null}
      </header>

      <div data-slide-content="" className={`mt-4 min-h-0 flex-1 ${contentClassName}`}>
        {children}
      </div>

      <SlideFooter index={index} footerNote={footerNote} />
    </div>
  );
}

export function SvgLabel({ x, y, children, fill = '#5e5b54', size = 13, anchor = 'start', weight = 400, mono = false, transform }) {
  return (
    <text
      x={x}
      y={y}
      fill={fill}
      fontSize={size}
      textAnchor={anchor}
      fontWeight={weight}
      fontFamily={mono ? 'JetBrains Mono, monospace' : 'Inter, sans-serif'}
      transform={transform}
    >
      {children}
    </text>
  );
}
