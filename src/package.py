"""Construit l'archive source V41 : code, configurations, tests et documentation uniquement."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, json

NAME = 'VPO_G2_Maaroufi_Rabie_V41_Source.zip'
LIMIT = 10_000_000
BINAIRES = {'.log', '.pdf', '.pptx', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.woff2', '.ttf'}
DOSSIERS_EXCLUS = {'node_modules', 'dist', '__pycache__', 'public', 'assets', 'data', 'results', 'figures', 'audit_V41', '.playwright-mcp'}


def fichiers():
    files = list(map(Path, 'README.md requirements.txt data_sources.txt splits_manifest.csv .gitignore notebook.ipynb'.split()))
    for folder, types in [('configs', 'yaml sha256'), ('docs', 'md'), ('src', 'py'), ('tests', 'py')]:
        for ext in types.split():
            files.extend(sorted(Path(folder).glob('*.' + ext)))
    for dossier in ['dashboard', 'presentation/deck']:
        for p in sorted(Path(dossier).rglob('*')):
            if not p.is_file():
                continue
            if DOSSIERS_EXCLUS & set(p.parts):
                continue
            if p.suffix.lower() in BINAIRES:
                continue
            files.append(p)
    files.extend(Path(s) for s in ['presentation/build.py', 'presentation/speaker_notes.md', 'presentation/defence_qa.md'])
    uniques = []
    for f in files:
        if f not in uniques:
            uniques.append(f)
    return uniques


def main():
    files = fichiers()
    missing = [str(f) for f in files if not f.is_file()]
    assert not missing, missing
    with ZipFile(NAME, 'w', ZIP_DEFLATED, compresslevel=9) as z:
        for f in files:
            z.write(f, f.as_posix())
    with ZipFile(NAME) as z:
        noms = z.namelist()
        assert z.testzip() is None
        assert len(noms) == len(set(noms))
        requis = {'README.md', 'requirements.txt', 'splits_manifest.csv', 'notebook.ipynb', 'configs/frozen_protocol.yaml',
                  'src/notebook.py', 'dashboard/src/App.jsx', 'dashboard/scripts/build_data.py',
                  'presentation/build.py', 'presentation/deck/src/App.jsx', 'presentation/deck/scripts/export-pptx.mjs'}
        assert requis <= set(noms)
        assert not any(Path(n).suffix.lower() in BINAIRES or Path(n).suffix.lower() in {'.tex', '.cls', '.bib', '.aux', '.toc', '.out', '.blg', '.bbl', '.nlo'} for n in noms)
        assert {n for n in noms if n.lower().endswith('.csv')} == {'splits_manifest.csv'}
        assert not any(DOSSIERS_EXCLUS & set(Path(n).parts) for n in noms)
        assert not any(x in n for n in noms for x in ('Template PFA/', 'figures/', 'results/', 'dashboard/public/', 'presentation/deck/public/'))
        assert hashlib.sha256(z.read('configs/frozen_protocol.yaml')).hexdigest() == z.read('configs/frozen_protocol.sha256').decode().strip()
        raw = z.read('notebook.ipynb')
        book = json.loads(raw)
        texte_nb = ''.join(''.join(c['source']) for c in book['cells']) + json.dumps(book.get('metadata', {}))
        assert 'eibar' not in texte_nb.lower() and 'c:/users/' not in texte_nb.lower() and 'c:\\users\\' not in texte_nb.lower()
        cells = [c for c in book['cells'] if c['cell_type'] == 'code']
        assert [c['execution_count'] for c in cells] == list(range(1, len(cells) + 1))
        assert not any(o['output_type'] == 'error' for c in cells for o in c['outputs'])
        textes = {'.py', '.md', '.js', '.jsx', '.json', '.yaml', '.yml', '.csv', '.txt', '.sha256', '.css', '.html', '.mjs', '.gitignore', ''}
        for n in noms:
            if Path(n).suffix.lower() in textes and n != 'src/package.py':
                raw = z.read(n)
                assert b'eibar' not in raw.lower(), n
                assert b'C:\\Users\\' not in raw and b'C:/Users/' not in raw, n
    taille = Path(NAME).stat().st_size
    assert taille <= LIMIT
    print(len(files), 'fichiers,', taille, 'octets,', round(taille / 1048576, 2), 'Mio')


if __name__ == '__main__':
    main()
