"""Recalcule les résultats enregistrés du V41 à partir des scores par image."""

import argparse
import csv
import hashlib
import json
import sys
from collections import Counter
from decimal import Decimal
from itertools import product
from math import floor, isclose, isfinite
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from v41.replay import read_frozen_calibration


OFFICIAL_RESULTS = ROOT / "results"
METHODS = ("global", "local", "ablation")
REVIEW_METHODS = ("global", "local")


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def by_id(rows, name):
    indexed = {row["image_id"]: row for row in rows}
    require(len(rows) == len(indexed) and "" not in indexed, f"Identifiants invalides : {name}")
    return indexed


def check_values(row, expected, name):
    for column, value in expected.items():
        require(isclose(float(row[column]), value, rel_tol=1e-10, abs_tol=1e-12), f"{name} : {column}")


def check_manifest(results, manifest_path):
    manifest = by_id(read_csv(manifest_path), "manifeste")
    counts = Counter((row["split"], row["label"]) for row in manifest.values())
    expected = {("train", "0"): 720, ("validation", "0"): 180, ("test", "0"): 100, ("test", "1"): 100}
    require(counts == expected, f"Répartition inattendue : {dict(counts)}")
    require({row["seed"] for row in manifest.values()} == {"42"}, "Graine différente de 42")
    test = {image_id: row for image_id, row in manifest.items() if row["split"] == "test"}
    scores = by_id(read_csv(results / "image_scores.csv"), "scores")
    require(scores.keys() == test.keys(), "Identifiants des scores différents du test du manifeste")
    for image_id, row in scores.items():
        require(row["label"] == test[image_id]["label"], f"Étiquette différente : {image_id}")
        require(all(isfinite(float(row[method])) for method in METHODS), f"Score non fini : {image_id}")
    return test, scores


def check_calibration(results, config_path, manifest_path, protocol):
    calibration = read_json(results / "calibration.json")
    require(calibration == read_frozen_calibration(), "Calibration différente de la référence figée avant le test")
    check_values(calibration, {"n_train": 720, "n_validation": 180}, "calibration")
    inputs = {"protocol": config_path, "split": manifest_path}
    inputs.update({name: ROOT / "v41" / f"{name}.py" for name in ("data", "evaluation", "scores", "run")})
    for name, path in inputs.items():
        digest = hashlib.sha256(path.read_text(encoding="utf-8").encode("utf-8")).hexdigest()
        require(digest == calibration["inputs"][name], f"Empreinte différente de la calibration : {name}")

    thresholds = calibration["thresholds"]
    require(set(thresholds) == set(METHODS), "Méthodes de calibration inattendues")
    percentiles = [str(value) for value in sorted(protocol["percentiles"])]
    require(len(set(percentiles)) == 3, "Trois percentiles distincts attendus")
    for method, grid in thresholds.items():
        require(set(grid) == set(percentiles), f"Percentiles inattendus : {method}")
        cutoffs = [grid[key] for key in percentiles]
        require(all(isfinite(value) for value in cutoffs) and cutoffs == sorted(set(cutoffs)), f"Seuils invalides : {method}")
        alerts = [calibration["validation_alerts"][method][key] for key in percentiles]
        require(alerts == sorted(alerts, reverse=True) and all(0 <= value <= 180 for value in alerts),
                f"Alertes de validation invalides : {method}")
    return thresholds


def count_errors(scores, method, threshold, reviewed=()):
    # Les effectifs attendus ont déjà été vérifiés sur la répartition.
    matrix = Counter()
    for image_id, row in scores.items():
        truth = int(row["label"])
        decision = truth if image_id in reviewed else int(float(row[method]) >= threshold)
        matrix[truth, decision] += 1
    return {
        "tn": matrix[0, 0], "fp": matrix[0, 1], "fn": matrix[1, 0], "tp": matrix[1, 1],
        "n_normal": 100, "n_anomaly": 100, "n": 200,
        "fpr": matrix[0, 1] / 100, "fnr": matrix[1, 0] / 100,
    }


def check_policies(results, scores, thresholds, protocol, review=False):
    name = "review_costs.csv" if review else "costs.csv"
    methods = REVIEW_METHODS if review else METHODS
    policy = protocol["review"]
    percentiles = [policy["percentile"]] if review else protocol["percentiles"]
    prevalences, ratios = protocol["prevalences"], protocol["cost_fn_ratios"]
    require(len(set(prevalences)) == 2 and len(set(ratios)) == 3, "Six scénarios distincts attendus")
    expected = set(product(methods, percentiles, prevalences, ratios))
    selected_by_method = check_review_selection(results, scores, thresholds, policy) if review else {}
    costs = read_csv(results / name)
    require(len(costs) == (12 if review else 54), f"Nombre de lignes inattendu : {name}")
    for row in costs:
        method, percentile = row["method"], int(row["percentile"])
        prevalence, ratio = float(row["prevalence"]), float(row["cost_ratio"])
        key = method, percentile, prevalence, ratio
        context = f"{name} {key}"
        require(key in expected, f"Scénario en double ou inconnu : {context}")
        expected.remove(key)
        limit = thresholds[method][str(percentile)]
        reviewed = selected_by_method.get(method, set())
        metrics = count_errors(scores, method, limit, reviewed)
        cost_fp = protocol["cost_fp"]
        cost_fn = cost_fp * ratio
        total = (1 - prevalence) * metrics["fpr"] * cost_fp + prevalence * metrics["fnr"] * cost_fn
        values = dict(metrics, threshold=limit, cost_fp=cost_fp, cost_fn=cost_fn)
        if review:
            n_anomaly = sum(scores[image_id]["label"] == "1" for image_id in reviewed)
            n_normal = len(reviewed) - n_anomaly
            rate_normal, rate_anomaly = n_normal / 100, n_anomaly / 100
            review_fraction = (1 - prevalence) * rate_normal + prevalence * rate_anomaly
            total += review_fraction * policy["cost_review"]
            values.update(
                low=thresholds[method][str(policy["low_percentile"])],
                high=thresholds[method][str(policy["high_percentile"])],
                cost_review=policy["cost_review"], budget_fraction=policy["budget_fraction"],
                review_count=len(reviewed), review_rate=len(reviewed) / 200,
                reviewed_normal=n_normal, reviewed_anomaly=n_anomaly,
                review_rate_normal=rate_normal, review_rate_anomaly=rate_anomaly,
            )
        check_values(row, dict(values, expected_cost=total), context)
    require(not expected, f"Scénarios manquants dans {name}")


def check_review_selection(results, scores, thresholds, policy):
    rows = by_id(read_csv(results / "review_selection.csv"), "revue")
    require(rows.keys() == scores.keys(), "Identifiants différents pour la revue")
    for image_id, row in rows.items():
        require(row["label"] == scores[image_id]["label"], f"Étiquette différente dans la revue : {image_id}")
    selected = {}
    capacity = floor(len(scores) * Decimal(str(policy["budget_fraction"])))
    for method in REVIEW_METHODS:
        limit, low, high = (thresholds[method][str(policy[key])]
                            for key in ("percentile", "low_percentile", "high_percentile"))
        candidates = []
        actual = set()
        for image_id, row in rows.items():
            flag = row[f"reviewed_{method}"]
            require(flag in ("True", "False"), f"Valeur de revue invalide : {image_id}, {method}")
            score = float(scores[image_id][method])
            if low <= score < high:
                candidates.append((abs(score - limit), image_id))
            if flag == "True":
                actual.add(image_id)
        required = {image_id for _, image_id in sorted(candidates)[:capacity]}
        require(actual == required and len(actual) <= capacity, f"Sélection ou budget incorrect : {method}")
        selected[method] = actual
    return selected


def check_cases(results, test, scores, thresholds, policy):
    cases = by_id(read_csv(results / "cases.csv"), "cas")
    require(len(cases) == policy["count"] >= 10 and cases.keys() <= test.keys(), "Cas limites incomplets")
    method, percentile = policy["method"], policy["percentile"]
    limit = thresholds[method][str(percentile)]
    ranked = []
    for image_id, row in scores.items():
        score = float(row[method])
        label, decision = int(row["label"]), int(score >= limit)
        ranked.append((label == decision, abs(score - limit), image_id, label, decision))
    ranked.sort()
    count = policy["count"]
    expected = [image_id for _, _, image_id, label, decision in ranked if (label, decision) == (0, 1)][:count // 2]
    expected += [image_id for _, _, image_id, label, decision in ranked if (label, decision) == (1, 0)][:count - count // 2]
    selected = set(expected)
    expected.extend([image_id for _, _, image_id, _, _ in ranked if image_id not in selected][:count - len(expected)])
    require(list(cases) == expected, "Sélection ou ordre des cas différent de la règle figée")

    for image_id, case in cases.items():
        reference = test[image_id]
        score = float(scores[image_id][method])
        truth, decision = int(reference["label"]), int(score >= limit)
        kind = {(0, 1): "FP", (1, 0): "FN"}.get((truth, decision), "limite")
        require(case["method"] == method and case["type"] == kind, f"Méthode ou catégorie incorrecte : {image_id}")
        require(case["image"] == reference["image"] and case["mask"] == reference["mask"], f"Chemins incorrects : {image_id}")
        check_values(case, {"label": truth, "prediction": decision, "score": score,
                            "distance": abs(score - limit), "threshold": limit, "percentile": percentile}, image_id)

    notes_path = results / "case_notes.csv"
    if not notes_path.exists() and results.resolve() != OFFICIAL_RESULTS.resolve():
        notes_path = OFFICIAL_RESULTS / "case_notes.csv"
    notes = by_id(read_csv(notes_path), "observations")
    require(notes.keys() == cases.keys(), "Les observations doivent correspondre aux dix cas sélectionnés")
    for image_id, row in notes.items():
        require(bool((row["observation"] or "").strip()), f"Observation manquante : {image_id}")


def check_resources(results):
    resources = read_json(results / "resources.json")
    require(resources["system"] and resources["python"] and "processor" in resources, "Matériel ou environnement absent")
    for key in ("logical_cpus", "fit_seconds", "combined_scoring_seconds", "combined_scoring_mean_ms",
                "combined_scoring_median_ms", "combined_scoring_p95_ms", "process_sampled_max_rss_mib"):
        require(isfinite(resources[key]) and resources[key] > 0, f"Mesure invalide : {key}")
    average = 1000 * resources["combined_scoring_seconds"] / 200
    check_values(resources, {"test_images": 200, "combined_scoring_mean_ms": average}, "ressources")
    for row in read_csv(results / "costs.csv"):
        check_values(row, {"shared_pipeline_ms_per_image": average}, "temps par politique")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--results", type=Path, default=OFFICIAL_RESULTS)
    parser.add_argument("--config", type=Path, default=ROOT / "protocol.json")
    parser.add_argument("--manifest", type=Path, default=OFFICIAL_RESULTS / "split.csv")
    parser.add_argument("--data-dir", type=Path, help="Vérifier aussi l’intégrité des données VisA locales")
    args = parser.parse_args()
    try:
        protocol = read_json(args.config)
        test, scores = check_manifest(args.results, args.manifest)
        thresholds = check_calibration(args.results, args.config, args.manifest, protocol)
        print("Répartition, identifiants, empreintes et seuils vérifiés.")
        check_policies(args.results, scores, thresholds, protocol)
        check_policies(args.results, scores, thresholds, protocol, review=True)
        print("54 coûts automatiques, 12 coûts oracle et budgets recalculés.")
        check_cases(args.results, test, scores, thresholds, protocol["cases"])
        check_resources(args.results)
        print("Sélection, ordre et observations des dix cas vérifiés, ainsi que les mesures de ressources.")
        if args.data_dir is not None:
            from v41.verified_data import verify_data

            verify_data(args.data_dir)
            print("Intégrité des données VisA locales vérifiée.")
    except (KeyError, OSError, TypeError, ValueError) as error:
        parser.exit(1, f"Échec de l’audit : {error}\n")


if __name__ == "__main__":
    main()
