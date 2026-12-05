"""Mesures au niveau image et coût moyen par pièce pour le projet V41."""

from decimal import Decimal
from math import floor, isfinite


def _binary(value):
    if value not in (0, 1):
        raise ValueError("Les étiquettes et les décisions doivent valoir 0 ou 1.")
    return int(value)


def _rate(count, total):
    return count / total if total else None


def _probability(value):
    if value is None or not 0 <= value <= 1:
        raise ValueError("Chaque taux utilisé doit être défini et compris entre 0 et 1.")
    return float(value)


def _cost(value):
    if not isfinite(value) or value < 0:
        raise ValueError("Chaque coût doit être positif ou nul et fini.")
    return float(value)


def confusion(labels, predictions):
    """Calcule les effectifs et les taux conditionnels. 1 désigne un défaut."""
    matrix = [[0, 0], [0, 0]]
    for label, prediction in zip(labels, predictions, strict=True):
        matrix[_binary(label)][_binary(prediction)] += 1

    (tn, fp), (fn, tp) = matrix
    n_normal = tn + fp
    n_anomaly = fn + tp
    return {
        "tp": tp,
        "tn": tn,
        "fp": fp,
        "fn": fn,
        "n_normal": n_normal,
        "n_anomaly": n_anomaly,
        "fpr": _rate(fp, n_normal),
        "fnr": _rate(fn, n_anomaly),
    }


def expected_cost(fpr, fnr, prevalence, cost_fp, cost_fn):
    """Repondère les taux d'erreur par une prévalence hypothétique."""
    p = _probability(prevalence)
    return (1 - p) * _probability(fpr) * _cost(cost_fp) + p * _probability(fnr) * _cost(cost_fn)


def review_decisions(scores, ids, threshold, low, high, budget_fraction):
    """Sélectionne les images à revoir sans utiliser les étiquettes du test."""
    rows = list(zip(scores, ids, strict=True))
    if not all(isfinite(value) for value in (threshold, low, high)) or low > high:
        raise ValueError("La zone de revue doit avoir des bornes finies et ordonnées.")
    if not all(isfinite(score) for score, _ in rows):
        raise ValueError("Chaque score doit être fini.")
    fraction = _probability(budget_fraction)
    # Le calcul décimal évite de perdre une place par arrondi (100 × 0,29).
    capacity = floor(len(rows) * Decimal(str(fraction)))

    predictions = [bool(score >= threshold) for score, _ in rows]
    candidates = [
        (abs(score - threshold), str(image_id), index)
        for index, (score, image_id) in enumerate(rows)
        if low <= score < high
    ]
    reviewed = [False] * len(rows)
    for _, _, index in sorted(candidates)[:capacity]:
        reviewed[index] = True
    return predictions, reviewed


def review_metrics(labels, predictions, reviewed):
    """Mesure une revue oracle avec correction parfaite des seules pièces revues."""
    actual = []
    final = []
    reviewed_by_label = [0, 0]
    for label, prediction, selected in zip(labels, predictions, reviewed, strict=True):
        label = _binary(label)
        prediction = _binary(prediction)
        selected = _binary(selected)
        actual.append(label)
        final.append(label if selected else prediction)
        reviewed_by_label[label] += selected

    metrics = confusion(actual, final)
    reviewed_normal, reviewed_anomaly = reviewed_by_label
    review_count = reviewed_normal + reviewed_anomaly
    return {
        **metrics,
        "review_count": review_count,
        "review_rate": _rate(review_count, len(actual)),
        "reviewed_normal": reviewed_normal,
        "reviewed_anomaly": reviewed_anomaly,
        "review_rate_normal": _rate(reviewed_normal, metrics["n_normal"]),
        "review_rate_anomaly": _rate(reviewed_anomaly, metrics["n_anomaly"]),
    }


def expected_review_cost(
    fpr, fnr, prevalence, cost_fp, cost_fn, review_rate_normal, review_rate_anomaly, cost_review
):
    """Ajoute les frais de revue au coût des erreurs résiduelles."""
    p = _probability(prevalence)
    fraction_reviewed = (1 - p) * _probability(review_rate_normal) + p * _probability(review_rate_anomaly)
    return expected_cost(fpr, fnr, p, cost_fp, cost_fn) + _cost(cost_review) * fraction_reviewed


def select_cases(labels, predictions, scores, ids, threshold, count=10):
    """Sélectionne les erreurs, puis les décisions correctes proches du seuil."""
    if count < 0 or not isfinite(threshold):
        raise ValueError("Vérifier le nombre de cas et le seuil de décision.")

    cases = []
    for label, prediction, score, image_id in zip(labels, predictions, scores, ids, strict=True):
        label = _binary(label)
        prediction = _binary(prediction)
        if not isfinite(score):
            raise ValueError("Chaque score doit être fini.")
        error = {(0, 1): "FP", (1, 0): "FN"}.get((label, prediction), "limite")
        cases.append({
            "image_id": str(image_id),
            "label": label,
            "prediction": prediction,
            "score": float(score),
            "distance": float(abs(score - threshold)),
            "type": error,
        })

    cases.sort(key=lambda case: (case["type"] == "limite", case["distance"], case["image_id"]))
    return cases[:count]
