"""Lecture des données VisA candle et préparation de la partition V41."""

import csv
import hashlib
import random
import shutil
import tarfile
from collections import Counter
from contextlib import contextmanager
from dataclasses import asdict, dataclass
from pathlib import Path, PurePosixPath
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen


ARCHIVE_URL = "https://amazon-visual-anomaly.s3.us-west-2.amazonaws.com/VisA_20220922.tar"
SPLIT_URL = (
    "https://raw.githubusercontent.com/amazon-science/spot-diff/"
    "2a692ab575001cbde74d402d897a7286086c6199/split_csv/1cls.csv"
)
SPLIT_SHA256 = "a48557e6033318cb90556f706196bc9d247a776a23ea51aecee5a80dd0332995"
# candle occupe le début de ce TAR non compressé, juste avant capsules.
CANDLE_LAST_BYTE = 129238015
DATA_DIR = Path(".data/visa")
SPLIT_FILE = Path(".data/1cls.csv")
MANIFEST = Path("results/split.csv")
SEED = 42
VALIDATION_FRACTION = 0.20
FIELDS = ("image_id", "split", "label", "image", "mask", "seed")


@dataclass(frozen=True)
class Sample:
    image_id: str
    split: str
    label: int
    image: str
    mask: str
    seed: int


def load_manifest(path=MANIFEST):
    with Path(path).open(encoding="utf-8", newline="") as source:
        return [
            Sample(
                row["image_id"], row["split"], int(row["label"]),
                row["image"], row["mask"], int(row["seed"]),
            )
            for row in csv.DictReader(source)
        ]


def load_image(path, size=128):
    """Ouvre une image, applique son orientation EXIF et renvoie un RGB uint8."""
    import numpy as np
    from PIL import Image, ImageOps

    with Image.open(path) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
        if size is not None:
            dimensions = (size, size) if isinstance(size, int) else size
            image = image.resize(dimensions, Image.Resampling.BILINEAR)
        return np.array(image)


def sha256(path):
    with Path(path).open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


@contextmanager
def _temporary_output(path, mode, **options):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = NamedTemporaryFile(mode=mode, dir=path.parent, suffix=".part", delete=False, **options)
    temporary_path = Path(temporary.name)
    try:
        with temporary:
            yield temporary
        temporary_path.replace(path)
    finally:
        temporary_path.unlink(missing_ok=True)


def _write_file(path, source):
    with _temporary_output(path, "wb") as output:
        shutil.copyfileobj(source, output)


def _official_rows(split_file):
    if not split_file.is_file():
        with urlopen(SPLIT_URL, timeout=45) as response:
            _write_file(split_file, response)
    if sha256(split_file) != SPLIT_SHA256:
        raise ValueError(f"{split_file} ne correspond pas au fichier officiel 1cls.csv.")

    with split_file.open(encoding="utf-8-sig", newline="") as source:
        return [
            row for row in csv.DictReader(source)
            if row["object"] == "candle"
        ]


def _extract_needed(source, data_dir, missing):
    # Sélectionner par chemin officiel avant d'écrire, sans extraction globale.
    with tarfile.open(fileobj=source, mode="r|") as archive:
        for member in archive:
            if member.name not in missing:
                continue
            if not member.isfile():
                raise ValueError(f"Entrée TAR inattendue : {member.name}")
            with archive.extractfile(member) as content:
                _write_file(data_dir / member.name, content)
            missing.remove(member.name)
            if not missing:
                return
    raise FileNotFoundError(f"{len(missing)} fichiers candle absents du TAR.")


def _ensure_files(rows, data_dir, archive_path):
    needed = {row[field] for row in rows for field in ("image", "mask") if row[field]}
    missing = set()
    for name in needed:
        path = data_dir / name
        if not path.is_file() or not path.stat().st_size:
            missing.add(name)
    if not missing:
        return
    if archive_path is not None:
        with Path(archive_path).open("rb") as source:
            _extract_needed(source, data_dir, missing)
        return
    request = Request(ARCHIVE_URL, headers={"Range": f"bytes=0-{CANDLE_LAST_BYTE}"})
    with urlopen(request, timeout=90) as source:
        _extract_needed(source, data_dir, missing)


def _partition(rows):
    train = sorted(
        row["image"] for row in rows if row["split"] == "train" and row["label"] == "normal"
    )
    validation = set(random.Random(SEED).sample(train, round(len(train) * VALIDATION_FRACTION)))
    samples = []
    for row in rows:
        split = "validation" if row["image"] in validation else row["split"]
        stem = PurePosixPath(row["image"]).stem
        samples.append(Sample(
            f"{row['label']}-{stem}", split, int(row["label"] == "anomaly"),
            row["image"], row["mask"], SEED,
        ))
    return sorted(samples, key=lambda item: (item.split, item.image_id))


def audit_samples(samples, data_dir):
    """Vérifie les effectifs et les collisions de contenu, sans décoder le test."""
    counts = Counter((sample.split, sample.label) for sample in samples)
    expected = {("train", 0): 720, ("validation", 0): 180, ("test", 0): 100, ("test", 1): 100}
    if counts != expected:
        raise ValueError(f"Effectifs candle inattendus : {counts}")
    if len({sample.image_id for sample in samples}) != len(samples):
        raise ValueError("Identifiants d'images répétés.")

    seen = {}
    duplicates = []
    for sample in samples:
        fingerprint = sha256(data_dir / sample.image)
        previous = seen.setdefault(fingerprint, sample)
        if previous == sample:
            continue
        if previous.split != sample.split:
            raise ValueError(f"Doublon binaire entre ensembles : {previous.image_id}, {sample.image_id}")
        duplicates.append((previous.image_id, sample.image_id))
    return counts, duplicates


def prepare_data(data_dir=DATA_DIR, split_file=SPLIT_FILE, manifest=MANIFEST, archive_path=None):
    data_dir, split_file, manifest = Path(data_dir), Path(split_file), Path(manifest)
    rows = _official_rows(split_file)
    _ensure_files(rows, data_dir, archive_path)
    samples = _partition(rows)
    counts, duplicates = audit_samples(samples, data_dir)

    with _temporary_output(manifest, "w", encoding="utf-8", newline="") as output:
        writer = csv.DictWriter(output, fieldnames=FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(asdict(sample) for sample in samples)
    return counts, duplicates
