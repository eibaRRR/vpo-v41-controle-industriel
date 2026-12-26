"""Prepare a small, reproducible browser payload from the archived project outputs."""
from __future__ import annotations

import csv
import io
import json
import tarfile
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DASHBOARD = Path(__file__).resolve().parents[1]
OUT = DASHBOARD / "public" / "data.json"

# Synthetic defect drawn on the 224x224 bilinear resize, exactly as in src/features.py.
# PIL ellipse bounds are inclusive: x..x+width-1 and y..y+height-1, centre at (x+width/2-0.5).
PILOT_DEFECT = {
    "x": 107,
    "y": 100,
    "width": 16,
    "height": 16,
    "cx": 114.5,
    "cy": 107.5,
    "imageSize": 224,
    "rgb": [22, 18, 15],
}


def read_csv(name: str) -> list[dict[str, str]]:
    path = ROOT / "results" / f"{name}.csv"
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def number_rows(rows: list[dict[str, str]]) -> list[dict[str, object]]:
    converted = []
    for row in rows:
        item: dict[str, object] = {}
        for key, value in row.items():
            try:
                item[key] = float(value) if value not in (None, "") else None
            except ValueError:
                item[key] = value
        converted.append(item)
    return converted


def overlay_mask(raw: bytes) -> bytes:
    """VisA masks are 0/1 grayscale PNGs; turn them into a readable RGBA overlay."""
    mask = Image.open(io.BytesIO(raw)).convert("L")
    binary = np.where(np.array(mask) > 0, 255, 0).astype("uint8")
    region = Image.fromarray(binary, mode="L")
    outline = np.array(region.filter(ImageFilter.MaxFilter(11))) > 0
    fill = binary > 0
    rgba = np.zeros((*binary.shape, 4), dtype="uint8")
    rgba[outline] = (246, 196, 83, 235)
    rgba[fill] = (255, 122, 89, 150)
    buffer = io.BytesIO()
    Image.fromarray(rgba, mode="RGBA").save(buffer, format="PNG")
    return buffer.getvalue()


def split_summary() -> dict[str, int]:
    with (ROOT / "splits_manifest.csv").open(encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    counts = {"learning": 0, "validation": 0, "testNormal": 0, "testAnomaly": 0, "officialTrain": 0, "officialTest": 0}
    for row in rows:
        assigned = row["assigned_split"]
        if assigned == "learning":
            counts["learning"] += 1
        elif assigned == "validation":
            counts["validation"] += 1
        elif row["label"] == "anomaly":
            counts["testAnomaly"] += 1
        else:
            counts["testNormal"] += 1
        if row["official_split"] == "train":
            counts["officialTrain"] += 1
        else:
            counts["officialTest"] += 1
    return counts


def near_summary() -> dict[str, object]:
    rows = read_csv("near_all")
    cross = [row for row in rows if row["cross"] == "True"]
    close = [
        {"left": row["left"], "right": row["right"], "rmse": float(row["rmse"])}
        for row in cross
        if float(row["rmse"]) < 6
    ]
    return {
        "candidates": len(rows),
        "cross": len(cross),
        "close": close,
        "swapped": ["Normal_0130.JPG", "Normal_0929.JPG"],
    }


def main() -> None:
    predictions = number_rows(read_csv("predictions_test"))
    metrics = number_rows(read_csv("metrics_by_threshold"))
    costs = number_rows(read_csv("cost_scenarios"))
    review = number_rows(read_csv("human_zone"))
    cases = number_rows(read_csv("cases"))
    timing = number_rows(read_csv("timing"))
    validation = number_rows(read_csv("validation"))
    pilot = number_rows(read_csv("pilot"))
    resources = number_rows(read_csv("resources"))

    archive = ROOT / "data" / "VisA.tar"
    asset_dir = DASHBOARD / "public" / "assets"
    if asset_dir.exists():
        shutil.rmtree(asset_dir)
    local_assets: dict[str, str] = {}
    asset_bytes: dict[str, bytes] = {}
    if archive.exists():
        wanted = {f"candle/Data/Images/Normal/{row['image_id'].replace('Normal_', '')}" for row in cases if row['label'] == 'normal'}
        wanted |= {f"candle/Data/Images/Anomaly/{row['image_id'].replace('Anomaly_', '')}" for row in cases if row['label'] == 'anomaly'}
        mask_ids = {row['image_id'].replace('Anomaly_', '').replace('.JPG', '') for row in cases if row['label'] == 'anomaly'}
        wanted |= {f"candle/Data/Masks/Anomaly/{item}.png" for item in mask_ids}
        with tarfile.open(archive) as tar:
            for member in tar:
                if member.name in wanted and member.isfile():
                    extracted = tar.extractfile(member)
                    if extracted is not None:
                        raw = extracted.read()
                        suffix = Path(member.name).suffix.lower()
                        stem = f"{Path(member.name).parent.name}_{Path(member.name).stem}"
                        if "/Masks/" in member.name and suffix == ".png":
                            raw = overlay_mask(raw)
                            asset_name = f"{stem}.png"
                        else:
                            # Photos are encoded to WebP (quality 82): about half the bytes of JPEG.
                            image = Image.open(io.BytesIO(raw)).convert("RGB")
                            buffer = io.BytesIO()
                            image.save(buffer, format="WEBP", quality=82, method=6)
                            raw = buffer.getvalue()
                            asset_name = f"{stem}.webp"
                        asset_bytes[member.name] = raw
                        local_assets[member.name] = asset_name
                        wanted.remove(member.name)
                if not wanted:
                    break

    # Pilot thumbnails: the five reference normals, original and with the synthetic 16 px defect
    # drawn exactly as in src/features.py (defect on the 224x224 bilinear resize, x=107, y=100).
    pilot_assets: dict[str, str] = {}
    for image_id in sorted({row["image_id"] for row in pilot}):
        source = ROOT / "data" / "candle" / "Data" / "Images" / "Normal" / image_id.replace("Normal_", "")
        if not source.exists():
            continue
        image = Image.open(source).convert("RGB").resize((224, 224), Image.Resampling.BILINEAR)
        copy = image.copy()
        defect = PILOT_DEFECT
        ImageDraw.Draw(copy).ellipse(
            (
                defect["x"],
                defect["y"],
                defect["x"] + defect["width"] - 1,
                defect["y"] + defect["height"] - 1,
            ),
            fill=tuple(defect["rgb"]),
        )
        stem = image_id.replace("Normal_", "").replace(".JPG", "")
        for kind, variant in (("original", image), ("copie", copy)):
            name = f"pilot_{stem}_{kind}.webp"
            buffer = io.BytesIO()
            variant.save(buffer, format="WEBP", quality=82, method=6)
            asset_bytes[f"pilot/{name}"] = buffer.getvalue()
            pilot_assets[f"{image_id}|{kind}"] = name
    payload = {
        "meta": {
            "title": "Rapport de terrain 41",
            "dataset": "VisA · candle",
            "testSize": len(predictions),
            "validationSize": len(validation),
            "normalCount": sum(row["label"] == "normal" for row in predictions),
            "anomalyCount": sum(row["label"] == "anomaly" for row in predictions),
            "calibration": "180 normal validation images",
            "referenceThreshold": "P95",
            "seed": 42,
            "frozenAt": "2026-12-14T12:18:34.235842+00:00",
            "evaluatedAt": resources[0]["start"] if resources else None,
        },
        "predictions": predictions,
        "metrics": metrics,
        "costs": costs,
        "review": review,
        "cases": cases,
        "timing": timing,
        "validation": validation,
        "pilot": pilot,
        "pilotDefect": PILOT_DEFECT,
        "resources": resources,
        "pilotAssets": pilot_assets,
        "splits": split_summary(),
        "near": near_summary(),
        "imageAssets": local_assets,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    for member_name, asset_name in local_assets.items():
        target = asset_dir / asset_name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(asset_bytes[member_name])
    for key, asset_name in pilot_assets.items():
        (asset_dir / asset_name).write_bytes(asset_bytes[f"pilot/{asset_name}"])
    OUT.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
