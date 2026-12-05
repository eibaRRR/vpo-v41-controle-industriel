"""Contrôle du cache VisA à partir du segment officiel du TAR Amazon."""

import csv
import hashlib
import shutil
import tarfile
from pathlib import Path
from urllib.request import Request, urlopen

from v41 import data


CATALOGUE = Path(__file__).resolve().parents[1] / "results" / "visa_sha256.csv"
CATALOGUE_SHA256 = "0195dbdf27a138a618a094205b31b9cdbd147f150e7caf3526a06518bf88973f"
FILE_COUNT = 1200


def _catalogue():
    if data.sha256(CATALOGUE) != CATALOGUE_SHA256:
        raise ValueError(f"Empreinte du catalogue VisA invalide : {CATALOGUE}")
    with CATALOGUE.open(encoding="utf-8", newline="") as source:
        return {row["path"]: row["sha256"] for row in csv.DictReader(source)}


def _matches(path, digest):
    return path.is_file() and data.sha256(path) == digest


def _mismatches(data_dir, expected):
    return {
        relative: digest for relative, digest in expected.items()
        if not _matches(data_dir / relative, digest)
    }


def verify_data(data_dir):
    """Renvoie le nombre de fichiers officiels ou signale un cache à réparer."""
    verified = _catalogue()
    damaged = _mismatches(Path(data_dir), verified)
    if damaged:
        examples = ", ".join(sorted(damaged)[:3])
        raise ValueError(
            f"Cache VisA : {len(damaged)} fichier(s) absent(s) ou altéré(s), "
            f"dont {examples}. Relancer scripts/prepare_data.py."
        )
    return len(verified)


def _copy_verified(source, destination, digest):
    # La destination ne change qu'après validation du fichier temporaire.
    with data._temporary_output(destination, "w+b") as output:
        shutil.copyfileobj(source, output)
        output.seek(0)
        if hashlib.file_digest(output, "sha256").hexdigest() != digest:
            raise ValueError(f"Source VisA différente de la référence officielle : {destination.name}")


def _restore_files(source, data_dir, damaged):
    with tarfile.open(fileobj=source, mode="r|") as archive:
        for member in archive:
            if member.name not in damaged:
                continue
            if not member.isfile():
                raise ValueError(f"Entrée VisA non régulière dans le TAR : {member.name}")
            with archive.extractfile(member) as content:
                _copy_verified(content, data_dir / member.name, damaged[member.name])
            del damaged[member.name]
            if not damaged:
                return
    raise ValueError(f"Archive VisA incomplète : il manque {len(damaged)} fichier(s) attendu(s).")


def restore_data(data_dir, archive_path=None):
    """Récupère seulement les fichiers absents ou dont l'empreinte diffère."""
    data_dir = Path(data_dir)
    damaged = _mismatches(data_dir, _catalogue())
    repair_count = len(damaged)
    if damaged:
        if archive_path is None:
            request = Request(data.ARCHIVE_URL, headers={"Range": f"bytes=0-{data.CANDLE_LAST_BYTE}"})
            source = urlopen(request, timeout=90)
        else:
            source = Path(archive_path).open("rb")
        with source:
            _restore_files(source, data_dir, damaged)
    return repair_count


def restore_split(split_file):
    """Rétablit le CSV 1cls officiel si la copie locale a été endommagée."""
    split_file = Path(split_file)
    if not _matches(split_file, data.SPLIT_SHA256):
        with urlopen(data.SPLIT_URL, timeout=45) as source:
            _copy_verified(source, split_file, data.SPLIT_SHA256)
