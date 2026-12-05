"""Calibrer sur les normales, puis mesurer les politiques sur le test officiel."""

import argparse
import hashlib
import json
import platform
import sys
from itertools import product
from pathlib import Path
from time import perf_counter

import numpy as np
import pandas as pd
import psutil

from v41 import data, evaluation, scores


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def fingerprints(config, manifest):
    inputs = {"protocol": config, "split": manifest}
    for module in (data, evaluation, scores, sys.modules[__name__]):
        source = Path(module.__file__)
        inputs[source.stem] = source
    return {
        name: hashlib.sha256(path.read_text(encoding="utf-8").encode("utf-8")).hexdigest()
        for name, path in inputs.items()
    }


def normal_samples(samples, split):
    partition = [sample for sample in samples if sample.split == split]
    if not partition or any(sample.label != 0 for sample in partition):
        raise ValueError(f"{split} doit contenir uniquement des images normales.")
    return partition


def calibrate(data_dir, manifest, config, output):
    data_dir, manifest, config, output = map(Path, (data_dir, manifest, config, output))
    parameters = read_json(config)
    samples = data.load_manifest(manifest)
    train = normal_samples(samples, "train")
    validation = normal_samples(samples, "validation")

    reference = scores.fit_reference([data_dir / sample.image for sample in train])
    records = [scores.score_image(data_dir / sample.image, reference) for sample in validation]
    thresholds = scores.calibrate_thresholds(records, parameters["percentiles"])
    validation_alerts = {
        method: {
            percentile: sum(record[method] >= cutoff for record in records)
            for percentile, cutoff in grid.items()
        }
        for method, grid in thresholds.items()
    }
    calibration = {
        "inputs": fingerprints(config, manifest),
        "n_train": len(train),
        "n_validation": len(validation),
        "thresholds": thresholds,
        "validation_alerts": validation_alerts,
    }
    output.mkdir(parents=True, exist_ok=True)
    write_json(output / "calibration.json", calibration)
    return calibration


def cases_for_policy(test, rows, thresholds, parameters):
    policy = parameters["cases"]
    method = policy["method"]
    limit = thresholds[method][str(policy["percentile"])]
    by_id = {sample.image_id: sample for sample in test}
    all_cases = evaluation.select_cases(
        rows["label"], rows[method] >= limit, rows[method], rows["image_id"], limit, len(test)
    )
    count = policy["count"]
    # Donner de la place aux deux erreurs, puis compléter à proximité du seuil.
    picked = [case for case in all_cases if case["type"] == "FP"][: count // 2]
    picked += [case for case in all_cases if case["type"] == "FN"][: count - count // 2]
    used = {case["image_id"] for case in picked}
    picked.extend([case for case in all_cases if case["image_id"] not in used][: count - len(picked)])
    return [
        {
            **case,
            "method": method,
            "percentile": policy["percentile"],
            "threshold": limit,
            "image": by_id[case["image_id"]].image,
            "mask": by_id[case["image_id"]].mask,
        }
        for case in picked
    ]


def evaluate(data_dir, manifest, config, output):
    data_dir, manifest, config, output = map(Path, (data_dir, manifest, config, output))
    parameters = read_json(config)
    calibration = read_json(output / "calibration.json")
    if calibration["inputs"] != fingerprints(config, manifest):
        raise ValueError("Le protocole, le manifeste ou le code a changé depuis la calibration.")

    samples = data.load_manifest(manifest)
    train = normal_samples(samples, "train")
    test = [sample for sample in samples if sample.split == "test"]
    labels = [sample.label for sample in test]
    if set(labels) != {0, 1}:
        raise ValueError("Le test doit contenir des normales et des défauts.")

    process = psutil.Process()
    max_rss = process.memory_info().rss
    start = perf_counter()
    reference = scores.fit_reference([data_dir / sample.image for sample in train])
    fit_time = perf_counter() - start
    max_rss = max(max_rss, process.memory_info().rss)
    times = []
    image_scores = []
    for sample in test:
        start = perf_counter()
        values = scores.score_image(data_dir / sample.image, reference)
        times.append(perf_counter() - start)
        max_rss = max(max_rss, process.memory_info().rss)
        if not all(np.isfinite(value) for value in values.values()):
            raise ValueError(f"Score non fini pour {sample.image_id}.")
        image_scores.append({"image_id": sample.image_id, "label": sample.label, **values})

    rows = pd.DataFrame(image_scores)
    mean_ms = 1000 * float(np.mean(times))
    measurements = {
        "system": platform.platform(),
        "processor": platform.processor(),
        "logical_cpus": psutil.cpu_count(),
        "python": platform.python_version(),
        "fit_seconds": fit_time,
        "test_images": len(test),
        "combined_scoring_seconds": sum(times),
        "combined_scoring_mean_ms": mean_ms,
        "combined_scoring_median_ms": 1000 * float(np.median(times)),
        "combined_scoring_p95_ms": 1000 * float(np.percentile(times, 95)),
        "process_sampled_max_rss_mib": max_rss / 2**20,
    }
    thresholds = calibration["thresholds"]
    scenarios = list(product(parameters["prevalences"], parameters["cost_fn_ratios"]))
    cost_fp = parameters["cost_fp"]
    base_rows = []
    review_rows = []
    review_selection = rows[["image_id", "label"]].copy()
    review = parameters["review"]
    for method, limits in thresholds.items():
        for percentile, limit in limits.items():
            metrics = evaluation.confusion(labels, rows[method] >= limit)
            for prevalence, ratio in scenarios:
                cost_fn = cost_fp * ratio
                base_rows.append({
                    "method": method, "percentile": int(percentile), "threshold": limit,
                    "n": len(test), **metrics, "prevalence": prevalence, "cost_fp": cost_fp,
                    "cost_fn": cost_fn, "cost_ratio": ratio, "shared_pipeline_ms_per_image": mean_ms,
                    "expected_cost": evaluation.expected_cost(
                        metrics["fpr"], metrics["fnr"], prevalence, cost_fp, cost_fn
                    ),
                })
        if method == "ablation":
            continue
        percentile = review["percentile"]
        limit = limits[str(percentile)]
        low = limits[str(review["low_percentile"])]
        high = limits[str(review["high_percentile"])]
        decisions, reviewed = evaluation.review_decisions(
            rows[method], rows["image_id"], limit, low, high, review["budget_fraction"]
        )
        review_selection[f"reviewed_{method}"] = reviewed
        metrics = evaluation.review_metrics(labels, decisions, reviewed)
        for prevalence, ratio in scenarios:
            cost_fn = cost_fp * ratio
            review_rows.append({
                "method": method, "percentile": percentile, "threshold": limit,
                "low": low, "high": high, "n": len(test), **metrics,
                "budget_fraction": review["budget_fraction"], "prevalence": prevalence,
                "cost_fp": cost_fp, "cost_fn": cost_fn, "cost_ratio": ratio,
                "cost_review": review["cost_review"],
                "expected_cost": evaluation.expected_review_cost(
                    metrics["fpr"], metrics["fnr"], prevalence, cost_fp, cost_fn,
                    metrics["review_rate_normal"], metrics["review_rate_anomaly"], review["cost_review"],
                ),
            })

    rows.to_csv(output / "image_scores.csv", index=False)
    pd.DataFrame(base_rows).to_csv(output / "costs.csv", index=False)
    pd.DataFrame(review_rows).to_csv(output / "review_costs.csv", index=False)
    review_selection.to_csv(output / "review_selection.csv", index=False)
    pd.DataFrame(cases_for_policy(test, rows, thresholds, parameters)).to_csv(output / "cases.csv", index=False)
    write_json(output / "resources.json", measurements)
    return measurements


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("step", choices=("calibrate", "evaluate"))
    parser.add_argument("--data-dir", type=Path, default=Path(".data/visa"))
    parser.add_argument("--manifest", type=Path, default=Path("results/split.csv"))
    parser.add_argument("--config", type=Path, default=Path("protocol.json"))
    parser.add_argument("--output", type=Path, default=Path("results"))
    args = parser.parse_args()
    if args.step == "calibrate":
        result = calibrate(args.data_dir, args.manifest, args.config, args.output)
        print(f"Calibration terminée sur {result['n_validation']} normales.")
        return
    result = evaluate(args.data_dir, args.manifest, args.config, args.output)
    print(f"Test officiel : {result['test_images']} images. Sorties dans {args.output}.")


if __name__ == "__main__":
    main()
