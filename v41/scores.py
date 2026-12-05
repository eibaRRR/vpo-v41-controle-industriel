"""Scores de couleur qui apprennent uniquement à partir de pièces normales."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps


IMAGE_SIZE = 128
GRID_SIZE = 4
COLOR_BINS = 16
TOP_REGIONS = 4
SCORE_METHODS = ("global", "local", "ablation")


@dataclass(frozen=True)
class ColorReference:
    global_histogram: np.ndarray
    region_histograms: np.ndarray


def _region_histograms(path: Path) -> np.ndarray:
    """Renvoie 16 histogrammes RGB comparables, dans l’ordre de la grille."""
    with Image.open(path) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
        image = image.resize((IMAGE_SIZE, IMAGE_SIZE), Image.Resampling.BILINEAR)
        pixels = np.asarray(image) // (256 // COLOR_BINS)

    side = IMAGE_SIZE // GRID_SIZE
    histograms = []
    for top in range(0, IMAGE_SIZE, side):
        for left in range(0, IMAGE_SIZE, side):
            region = pixels[top : top + side, left : left + side]
            rgb_counts = [
                np.bincount(region[:, :, channel].ravel(), minlength=COLOR_BINS)
                for channel in range(3)
            ]
            histograms.append(rgb_counts)
    return np.asarray(histograms, dtype=np.float64) / (side * side)


def fit_reference(image_paths: Sequence[Path]) -> ColorReference:
    """Moyenne des histogrammes des normales de l’ensemble d’apprentissage."""
    if len(image_paths) == 0:
        raise ValueError("Il faut au moins une image normale d’apprentissage.")

    region_reference = np.zeros((GRID_SIZE**2, 3, COLOR_BINS))
    for path in image_paths:
        region_reference += _region_histograms(path)
    region_reference /= len(image_paths)
    return ColorReference(region_reference.mean(axis=0), region_reference)


def _color_distance(histograms: np.ndarray, reference: np.ndarray) -> np.ndarray:
    # Variation totale par canal, puis moyenne des trois canaux.
    return 0.5 * np.abs(histograms - reference).sum(axis=-1).mean(axis=-1)


def score_image(path: Path, reference: ColorReference) -> dict[str, float]:
    """Calcule les trois scores par image. Un score élevé signale un écart."""
    histograms = _region_histograms(path)
    # Les régions ont la même taille, donc leur moyenne donne l’histogramme global.
    global_distance = _color_distance(histograms.mean(axis=0), reference.global_histogram)
    region_distances = _color_distance(histograms, reference.region_histograms)
    largest_distances = np.sort(region_distances)[-TOP_REGIONS:]
    return {
        "global": float(global_distance),
        "local": float(largest_distances.mean()),
        "ablation": float(region_distances.mean()),
    }


def calibrate_thresholds(
    validation_scores: Sequence[Mapping[str, float]], percentiles: Sequence[int]
) -> dict[str, dict[int, float]]:
    """Fixe les seuils sur les normales de validation. Alerte si score >= seuil."""
    if len(validation_scores) == 0:
        raise ValueError("Les scores des normales de validation sont manquants.")
    if len(set(percentiles)) < 2 or len(set(percentiles)) != len(percentiles):
        raise ValueError("Il faut au moins deux percentiles distincts.")
    if any(not 0 <= percentile <= 100 for percentile in percentiles):
        raise ValueError("Les percentiles doivent être compris entre 0 et 100.")

    thresholds = {}
    for method in SCORE_METHODS:
        values = [scores[method] for scores in validation_scores]
        if not np.isfinite(values).all():
            raise ValueError(f"Les scores de validation pour {method} doivent être finis.")
        limits = np.percentile(values, percentiles, method="linear")
        if len(set(limits)) != len(limits):
            raise ValueError(f"Les percentiles donnent des seuils identiques pour {method}.")
        thresholds[method] = {
            percentile: float(limit) for percentile, limit in zip(percentiles, limits)
        }
    return thresholds
