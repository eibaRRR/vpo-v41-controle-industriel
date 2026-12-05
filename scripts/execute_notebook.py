"""Exécuter le notebook V41 depuis la racine du projet."""

import argparse
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory

import nbformat
from ipykernel.kernelspec import install
from jupyter_client import KernelManager
from jupyter_client.kernelspec import KernelSpecManager
from nbclient import NotebookClient


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(".data/notebook_reexecute.ipynb"),
        help="Notebook de sortie. Un chemin relatif part de la racine du projet.",
    )
    args = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    output = root / args.output
    notebook = nbformat.read(root / "notebook.ipynb", as_version=4)
    with TemporaryDirectory(prefix="v41-kernel-") as prefix:
        installed = install(prefix=prefix, kernel_name="v41")
        specs = KernelSpecManager(kernel_dirs=[str(Path(installed).parent)])
        kernel = KernelManager(kernel_name="v41", kernel_spec_manager=specs)
        NotebookClient(
            notebook, km=kernel, timeout=240, resources={"metadata": {"path": str(root)}}
        ).execute(cleanup_kc=True)

    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = NamedTemporaryFile(
        mode="w", encoding="utf-8", newline="\n", dir=output.parent, suffix=".tmp", delete=False
    )
    staged = Path(temporary.name)
    try:
        with temporary:
            nbformat.write(notebook, temporary)
        staged.replace(output)
    finally:
        staged.unlink(missing_ok=True)
    print(f"Notebook exécuté : {output}")


if __name__ == "__main__":
    main()
