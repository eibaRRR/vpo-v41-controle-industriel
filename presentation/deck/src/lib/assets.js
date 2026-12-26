const base = import.meta.env.BASE_URL || './';

export function assetUrl(file) {
  return `${base}assets/${file}`;
}
