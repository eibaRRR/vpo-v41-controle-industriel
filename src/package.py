from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import json,hashlib
name='VPO_G2_Maaroufi_Rabie_V41_Final.zip'
files=list(map(Path,'README.md notebook.ipynb data_sources.txt splits_manifest.csv requirements.txt'.split()))
for folder,types in [('configs','yaml sha256'),('docs','md'),('results','csv'),('figures','png'),('src','py'),('tests','py'),('presentation','pdf md py')]:
    for ext in types.split():
        files.extend(sorted(Path(folder).glob('*.'+ext)))
with ZipFile(name,'w',ZIP_DEFLATED,compresslevel=6) as z:
    for f in files:z.write(f,f.as_posix())
with ZipFile(name) as z:
    assert z.testzip() is None
    assert {'presentation/slides.pdf','presentation/speaker_notes.md','presentation/defence_qa.md','results/predictions_test.csv'}<=set(z.namelist())
    assert not any(k.startswith('data/') or '__pycache__' in k for k in z.namelist())
    assert hashlib.sha256(z.read('configs/frozen_protocol.yaml')).hexdigest()==z.read('configs/frozen_protocol.sha256').decode().strip()
    raw=z.read('notebook.ipynb')
    assert b'eibar' not in raw
    cells=[c for c in json.loads(raw)['cells'] if c['cell_type']=='code']
    assert [c['execution_count'] for c in cells]==list(range(1,len(cells)+1))
    assert not any(o['output_type']=='error' for c in cells for o in c['outputs'])
    print(len(files),'fichiers,',len(cells),'cellules exécutées,',Path(name).stat().st_size,'octets')
