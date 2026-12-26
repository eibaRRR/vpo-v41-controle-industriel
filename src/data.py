"""Préparation indépendante de tout modèle."""
from pathlib import Path
import hashlib, tarfile, urllib.request
import numpy as np
import pandas as pd
from PIL import Image
from scipy.fft import dctn
from scipy.spatial.distance import pdist

root=Path('data')
csv='https://cdn.jsdelivr.net/gh/amazon-science/spot-diff@main/split_csv/1cls.csv'
archive='https://amazon-visual-anomaly.s3.us-west-2.amazonaws.com/VisA_20220922.tar'
def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def manifest():
    d=pd.read_csv(root/'1cls.csv').query("object=='candle'").copy()
    train=d.index[d.split=='train']
    assert d.loc[train,'label'].eq('normal').all() and d.image.is_unique
    d['assigned_split']=d.split.replace({'train':'learning'})
    d.loc[np.random.default_rng(42).choice(train,len(train)//5,replace=False),'assigned_split']='validation'
    d['image_id']=d.image.str.split('/').str[-2:].str.join('_')
    # Échange déterministe après détection des deux paires proches.
    d.loc[d.image_id=='Normal_0130.JPG','assigned_split']='learning'
    d.loc[d.image_id=='Normal_0929.JPG','assigned_split']='validation'
    d['seed']=42
    return d.rename(columns={'image':'relative_path','split':'official_split'})[
        'image_id relative_path label official_split assigned_split seed'.split()].reset_index(drop=True)

def prepare():
    root.mkdir(exist_ok=True)
    for url,p in [(csv,'1cls.csv'),(archive,'VisA.tar')]:
        if not (root/p).exists():
            urllib.request.urlretrieve(url,root/(p+'.part'))
            (root/(p+'.part')).rename(root/p)
    d=manifest()
    d.to_csv('splits_manifest.csv',index=False)
    wanted=set(d.relative_path)
    with tarfile.open(root/'VisA.tar') as f:
        for m in f:
            if m.name in wanted and m.isfile():
                p=root/m.name
                p.parent.mkdir(parents=True,exist_ok=True)
                p.write_bytes(f.extractfile(m).read())
                wanted.remove(m.name)
            if not wanted: break
    assert not wanted

def audit(d,tag):
    rows=[]
    for r in d.itertuples():
        p=root/r.relative_path
        a=dctn(np.array(Image.open(p).convert('L').resize((32,32))),norm='ortho')[:8,:8].flatten()[1:]
        rows.append((r.image_id,r.assigned_split,sha(p),np.packbits(a>np.median(a)).tobytes().hex()))
    t=pd.DataFrame(rows,columns=['image_id','split','sha256','phash'])
    t.to_csv('results/hashes_'+tag+'.csv',index=False)
    bits=np.array([list(map(int,format(int(h,16),'064b'))) for h in t.phash])
    i,j=np.triu_indices(len(t),1)
    pick=pdist(bits,'hamming')*64<=4
    pairs=pd.DataFrame({'left':t.image_id.values[i[pick]],'right':t.image_id.values[j[pick]],'cross':t.split.values[i[pick]]!=t.split.values[j[pick]]})
    pairs.to_csv('results/near_'+tag+'.csv',index=False)
    assert t.sha256.is_unique
    print('Paires candidates',len(pairs),'dont inter-lots',pairs.cross.sum())
if __name__=='__main__':
    prepare()
    audit(manifest().query("official_split=='train'"),'dev')

