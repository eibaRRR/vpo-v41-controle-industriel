// Resolve a packaged VisA image and its overlay mask for a case id.
export function caseAssets(data, imageId) {
  const base = import.meta.env.BASE_URL;
  const isNormal = imageId.startsWith('Normal_');
  const folder = isNormal ? 'Normal' : 'Anomaly';
  const file = imageId.replace(/^(Normal|Anomaly)_/, '');
  const imageKey = `candle/Data/Images/${folder}/${file}`;
  const maskKey = isNormal ? null : `candle/Data/Masks/Anomaly/${file.replace(/\.JPG$/i, '')}.png`;
  const assets = data?.imageAssets || {};
  return {
    image: assets[imageKey] ? `${base}assets/${assets[imageKey]}` : `${base}image-unavailable.svg`,
    mask: maskKey && assets[maskKey] ? `${base}assets/${assets[maskKey]}` : null,
  };
}

// Resolve a pilot thumbnail (original normal or synthetic defect copy).
export function pilotAsset(data, imageId, kind) {
  const base = import.meta.env.BASE_URL;
  const name = data?.pilotAssets?.[`${imageId}|${kind}`];
  return name ? `${base}assets/${name}` : `${base}image-unavailable.svg`;
}
