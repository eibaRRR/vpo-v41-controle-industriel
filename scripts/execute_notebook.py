"""Exécuter le notebook V41 depuis la racine du projet."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

import nbformat
from ipykernel.kernelspec import install
from jupyter_client import KernelManager
from jupyter_client.kernelspec import KernelSpecManager
from nbclient import NotebookClient


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("notebook.ipynb"))
    args = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    notebook = nbformat.read(root / "notebook.ipynb", as_version=4)
    with TemporaryDirectory(prefix="v41-kernel-") as prefix:
        installed = install(prefix=prefix, kernel_name="v41")
        specs = KernelSpecManager(kernel_dirs=[str(Path(installed).parent)])
        kernel = KernelManager(kernel_name="v41", kernel_spec_manager=specs)
        NotebookClient(
            notebook, km=kernel, timeout=240, resources={"metadata": {"path": str(root)}}
        ).execute()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    nbformat.write(notebook, args.output)
    print(f"Notebook exécuté : {args.output}")


if __name__ == "__main__":
    main()
