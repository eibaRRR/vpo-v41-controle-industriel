"""Prépare les seules données candle nécessaires au notebook V41."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from v41.data import DATA_DIR, MANIFEST, SPLIT_FILE, prepare_data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=DATA_DIR)
    parser.add_argument("--split-file", type=Path, default=SPLIT_FILE)
    parser.add_argument("--manifest", type=Path, default=MANIFEST)
    parser.add_argument("--archive", type=Path, help="TAR officiel VisA deja telecharge")
    args = parser.parse_args()

    counts, duplicates = prepare_data(args.data_dir, args.split_file, args.manifest, args.archive)
    for (split, label), count in sorted(counts.items()):
        kind = "defaut" if label else "normal"
        print(f"{split:10} {kind:8} {count}")
    print(f"Doublons binaires dans un meme ensemble : {len(duplicates)}")
    for first, second in duplicates:
        print(f"  {first} = {second}")
    print(f"Manifeste : {args.manifest}")


if __name__ == "__main__":
    main()
