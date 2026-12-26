"""Contre-calcul autonome en Python standard, sans importer src ni sklearn."""
import csv,math,statistics
from pathlib import Path
import yaml
def read(name):
    with open(name+'.csv',encoding='utf-8-sig') as f:return list(csv.DictReader(f))
def result(n):return read('results/'+n)
def eq(a,b):
    assert math.isclose(float(a),float(b),abs_tol=1e-10),(a,b)
d=read('splits_manifest')
official=[r for r in read('data/1cls') if r['object']=='candle']
assert len(set(r['relative_path'] for r in d))==len(d)==len(official)==1100
for a,b in zip(d,official):
    assert (a['relative_path'],a['official_split'],a['label'],a['seed'])==(b['image'],b['split'],b['label'],'42')
    assert (b['split']=='test')==(a['assigned_split']=='test')
    assert b['split']=='test' or b['label']=='normal'
v=result('validation')
p=result('predictions_test')
assert len(v)==180 and len(p)==200
assert [r['image_id'] for r in v]==[r['image_id'] for r in d if r['assigned_split']=='validation']
assert [(r['image_id'],r['label']) for r in p]==[(r['image_id'],r['label']) for r in d if r['assigned_split']=='test']
t=yaml.safe_load(Path('configs/frozen_protocol.yaml').read_text(encoding='utf8'))['seuils']
y=[r['label']=='anomaly' for r in p]
m=result('metrics_by_threshold')
c=result('cost_scenarios')
assert len(m)==12 and len(c)==72
for row in m:
    n,q=row['score'],row['threshold_name']
    value=statistics.quantiles([float(r[n]) for r in v],n=1000,method='inclusive')[int(float(q[1:])*10)-1]
    eq(value,t[n][q])
    eq(value,row['threshold_value'])
    s=[float(r[n]) for r in p]
    pos=[x for x,z in zip(s,y) if z]
    neg=[x for x,z in zip(s,y) if not z]
    tp=sum(x>value for x in pos)
    fp=sum(x>value for x in neg)
    fn=100-tp
    auc=sum((x>b)+.5*(x==b) for x in pos for b in neg)/10000
    ap=sum(sum(a>=x for a in pos)/sum(a>=x for a in s) for x in pos)/100
    for k,b in zip('TP FP TN FN FPR FNR precision_test_composition AUROC_image AP_image'.split(),[tp,fp,100-fp,fn,fp/100,fn/100,tp/(tp+fp),auc,ap]):eq(row[k],b)
    for r in [a for a in c if a['score']==n and a['threshold_name']==q]:
        pi=float(r['prevalence_pi'])
        total=10*((1-pi)*fp+pi*fn*int(r['C_FN']))
        eq(total,r['expected_cost_per_1000_items'])
        eq(total/1000,r['expected_cost_per_item'])
h=result('human_zone')
assert len(h)==27
for r in h:
    pi=float(r['pi'])
    b=t['B_local']
    cap=int(r['N'])*15//100
    fp=fn=count=raw=0
    ratio=int(r['ratio'])
    for x,z in sorted(zip([float(a['B_local']) for a in p],y),key=lambda a:-a[0]):
        w=1 if pi==.5 else round(100*(pi if z else 1-pi))
        take=min(w,cap-count) if b['P90']<=x<=b['P99'] else 0
        count+=take
        if (x>b['P95'])!=z:
            raw+=w*(ratio if z else 1)
            if z:fn+=w-take
            else:fp+=w-take
    size=int(r['N'])
    total=(fp+fn*ratio+count*float(r['C_review']))/size
    for k,a in zip('FP FN reviewed review_rate auto_coverage total_cost no_review_P95 delta'.split(),[fp,fn,count,count/size,1-count/size,total,raw/size,total-raw/size]):eq(r[k],a)
print('OK : manifeste, 12 seuils et matrices, AUROC/AP, 72 coûts, 27 simulations.')
