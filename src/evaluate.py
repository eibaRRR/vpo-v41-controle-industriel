from .features import *
from .metrics import export,check
from .check import inspect
from .data import manifest,audit,pd,Path
import sys,psutil
from datetime import datetime

def run():
    check()
    target=Path('results/predictions_test.csv')
    if target.exists():
        raise FileExistsError('Évaluation déjà enregistrée. Utiliser une copie vierge pour reproduire.')
    d=manifest()
    audit(d,'all')
    inspect(d,'all')
    net=model()
    bank=torch.load('data/bank.pt',weights_only=True)
    for r in d.query("assigned_split=='validation'").head(5).itertuples():
        predict(net,bank,load(r))
    test=d[d.assigned_split=='test']
    pred=test[['image_id','label']].copy()
    start=datetime.now().astimezone().isoformat()
    scores,times=zip(*(predict(net,bank,load(r)) for r in test.itertuples()))
    pred[names]=list(scores)
    pred.to_csv(target,index=False)
    timing=pd.DataFrame(np.percentile(times,[50,90],axis=0).T,columns=['median_ms','p90_ms'])
    timing.insert(0,'phase',['A_extraction','A_score','B_extraction','B_score_et_ablation'])
    timing.to_csv('results/timing.csv',index=False)
    pd.DataFrame([[start,'Intel Core Ultra 7 155H',4,psutil.virtual_memory().total,psutil.Process().memory_info().rss,*[b.numel()*b.element_size() for b in bank]]],columns='start cpu threads ram_bytes rss_after_bytes A_bytes B_bytes'.split()).to_csv('results/resources.csv',index=False)
    export(pred)

if __name__=='__main__': run()
