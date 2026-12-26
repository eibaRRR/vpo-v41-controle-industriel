"""Reproduction explicite en espace vierge. Le dépôt original reste inchangé."""
from pathlib import Path
import shutil,os,sys,subprocess
from .freeze import check

def main():
    frozen=check()
    here=Path.cwd()
    dest=here/'reproduction'
    dest.mkdir(exist_ok=False)
    for name in ['src','tests','configs']:
        shutil.copytree(name,dest/name,ignore=shutil.ignore_patterns('__pycache__'))
    for name in ['results','figures','data']:
        (dest/name).mkdir()
    for name in ['VisA.tar','1cls.csv']:
        if (here/'data'/name).exists():
            shutil.copyfile(here/'data'/name,dest/'data'/name)
    os.chdir(dest)
    def launch(*args):
        subprocess.run([sys.executable,*args],check=True)
    launch('-m','src.data')
    launch('-m','src.check')
    check()
    launch('-m','src.calibrate')
    import json
    new=json.loads(Path('data/thresholds.json').read_text())
    for n,ts in frozen.items():
        for k,x in ts.items():
            assert abs(new[n][k]-x)<1e-5,'Écart de calibration excessif, test arrêté'
    launch('-m','unittest','discover','tests')
    launch('-m','src.evaluate')
    launch('tests/audit.py')
    for mod in ['plots','gallery','notebook']:
        launch('-m','src.'+mod)
if __name__=='__main__':main()
