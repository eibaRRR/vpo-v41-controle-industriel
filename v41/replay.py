"""Rejouer l'expérience avec les seuils enregistrés avant le test."""

import argparse
import hashlib
import json
from math import isclose
from pathlib import Path
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
PUBLISHED = ROOT / "results"
FROZEN_CALIBRATION = PUBLISHED / "calibration.json"
DEFAULT_DATA = ROOT / ".data" / "visa"
DEFAULT_OUTPUT = ROOT / ".data" / "rejeu"
# git show protocole-v41:results/calibration.json
FROZEN_SHA256 = "53672ee14a76d5b701030311c0d5e6cb12df51f711954d485620b57dd9550bf3"


def read_frozen_calibration():
    text = FROZEN_CALIBRATION.read_text(encoding="utf-8")
    if hashlib.sha256(text.encode("utf-8")).hexdigest() != FROZEN_SHA256:
        raise ValueError("La calibration publiée diffère de celle du tag protocole-v41.")
    return json.loads(text)


def _check_recalibrated(new, frozen):
    for key in ("inputs", "n_train", "n_validation", "validation_alerts"):
        if new[key] != frozen[key]:
            raise ValueError(f"La calibration recalculée diffère pour {key}.")
    for method, grid in frozen["thresholds"].items():
        for percentile, cutoff in grid.items():
            if not isclose(new["thresholds"][method][percentile], cutoff, rel_tol=0, abs_tol=1e-12):
                raise ValueError(f"Le seuil {method} P{percentile} diffère du seuil figé.")


def replay(data_dir=DEFAULT_DATA, output=DEFAULT_OUTPUT):
    from v41 import run
    from v41.verified_data import verify_data

    output = Path(output).resolve()
    if output.is_relative_to(PUBLISHED.resolve()):
        raise ValueError("Utiliser un autre dossier que results pour conserver le premier passage.")

    data_dir = Path(data_dir)
    manifest, protocol = PUBLISHED / "split.csv", ROOT / "protocol.json"
    frozen = read_frozen_calibration()
    if run.fingerprints(protocol, manifest) != frozen["inputs"]:
        raise ValueError("Le manifeste, le protocole ou le code diffère du gel.")
    verify_data(data_dir)

    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".v41-rejeu-", dir=output.parent) as temporary:
        stage = Path(temporary)
        run.calibrate(data_dir, manifest, protocol, stage)
        _check_recalibrated(run.read_json(stage / "calibration.json"), frozen)
        # Évaluer avec les seuils d'origine, y compris si l'arrondi recalculé diffère.
        (stage / "calibration.json").write_bytes(FROZEN_CALIBRATION.read_bytes())
        resources = run.evaluate(data_dir, manifest, protocol, stage)
        output.mkdir(parents=True, exist_ok=True)
        for artifact in stage.iterdir():
            artifact.replace(output / artifact.name)
    return resources


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    try:
        resources = replay(args.data_dir, args.output)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Rejeu interrompu. {error}\n")
    print(f"Rejeu vérifié sur {resources['test_images']} images. Sorties dans {args.output}.")


if __name__ == "__main__":
    main()
