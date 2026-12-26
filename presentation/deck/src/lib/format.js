// French number formatting helpers shared by the deck.
const cache = new Map();

function formatter(min, max) {
  const key = `${min}|${max}`;
  if (!cache.has(key)) {
    cache.set(key, new Intl.NumberFormat('fr-FR', { minimumFractionDigits: min, maximumFractionDigits: max }));
  }
  return cache.get(key);
}

export const fmt0 = (value) => formatter(0, 0).format(Number(value) || 0);
export const fmt1 = (value) => formatter(0, 1).format(Number(value) || 0);
export const fmt2 = (value) => formatter(2, 2).format(Number(value) || 0);
export const fmt3 = (value) => formatter(3, 3).format(Number(value) || 0);
export const fmt4 = (value) => formatter(4, 4).format(Number(value) || 0);
export const fmtPct = (value, digits = 1) => `${formatter(digits, digits).format((Number(value) || 0) * 100)}\u00A0%`;

export function formatBytes(value) {
  const bytes = Number(value) || 0;
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Gio`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Mio`;
  if (bytes >= 1024) return `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Kio`;
  return `${fmt0(bytes)} octets`;
}
