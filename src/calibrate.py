from .features import *
from .data import manifest, pd, Path, sha
import json

def calibration():
    d=manifest()
    train=d[d.assigned_split=='learning']
    val=d[d.assigned_split=='validation']
    assert train.label.eq('normal').all() and val.label.eq('normal').all()
    net=model()
    br=train.apply(lambda r: np.asarray(load(r).convert('L')).mean(),axis=1)
    sample=train.loc[[br.idxmin(),br.idxmax(),*br.sort_values().index[359:362]]]
    small=fit(net,train.drop(sample.index).head(32))
    rows=[]
    for r in sample.itertuples():
        im=load(r)
        for kind,img in [('original',im),('copie',defect(im))]:
            scores,t=predict(net,small,img)
            rows.append([r.image_id,kind,br[r.Index],*scores,*t])
    pilot=pd.DataFrame(rows,columns=['image_id','type','gris',*names,'A_ext','A_dist','B_ext','B_dist'])
    pilot.to_csv('results/pilot.csv',index=False)
    print(pilot,flush=True)
    bank=fit(net,train)
    torch.save(bank,'data/bank.pt')
    v=val[['image_id']].copy()
    v[names]=[predict(net,bank,load(r))[0] for r in val.itertuples()]
    v.to_csv('results/validation.csv',index=False)
    thresholds={n:{'P'+str(q):float(np.percentile(v[n],q)) for q in levels} for n in names}
    print(thresholds)
    return thresholds
if __name__=='__main__':
    Path('data/thresholds.json').write_text(json.dumps(calibration()))
