// French number formatting helpers shared by the showcase components.
const cache = new Map();

function formatter(min, max) {
  const key = `${min}|${max}`;
  if (!cache.has(key)) cache.set(key, new Intl.NumberFormat('fr-FR', { minimumFractionDigits: min, maximumFractionDigits: max }));
  return cache.get(key);
}

function missing(value) {
  return value === null || value === undefined || value === '' || !Number.isFinite(Number(value));
}

export const fmt0 = (value) => (missing(value) ? '—' : formatter(0, 0).format(Number(value)));
export const fmt1 = (value) => (missing(value) ? '—' : formatter(0, 1).format(Number(value)));
export const fmt2 = (value) => (missing(value) ? '—' : formatter(2, 2).format(Number(value)));
export const fmt3 = (value) => (missing(value) ? '—' : formatter(3, 3).format(Number(value)));
export const fmt4 = (value) => (missing(value) ? '—' : formatter(4, 4).format(Number(value)));
export const fmtPct = (value, digits = 1) => (missing(value) ? '—' : `${formatter(digits, digits).format(Number(value) * 100)}\u00A0%`);
export const fmtSigned = (value, digits = 1) => {
  if (missing(value)) return '—';
  const number = Number(value);
  const text = formatter(digits, digits).format(Math.abs(number));
  return `${number > 0 ? '+' : number < 0 ? '−' : ''}${text}`;
};
