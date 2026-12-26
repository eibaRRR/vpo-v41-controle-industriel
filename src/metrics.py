import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score,average_precision_score,confusion_matrix
from itertools import product
from .freeze import check

def cost(pi,r,fpr,fnr):
    return pi*r*fnr+(1-pi)*fpr

def review(scores,t):
    zone=np.flatnonzero((scores>=t['P90'])&(scores<=t['P99']))
    idx=zone[np.argsort(-scores[zone],kind='stable')[:len(scores)*15//100]]
    mask=np.zeros(len(scores),bool)
    mask[idx]=True
    return mask

def tables(d):
    thresholds=check()
    y=d.label.eq('anomaly').to_numpy()
    metrics,scenarios,errors,human=[],[],[],[]
    for n,ts in thresholds.items():
        s=d[n].to_numpy()
        for key,t in ts.items():
            pred=s>t
            tn,fp,fn,tp=confusion_matrix(y,pred,labels=[False,True]).ravel()
            fpr,fnr=fp/(fp+tn),fn/(fn+tp)
            metrics.append([n,key,'validation_normal_percentile',t,tp,fp,tn,fn,fpr,fnr,tp/(tp+fp) if tp+fp else np.nan,roc_auc_score(y,s),average_precision_score(y,s)])
            for i in np.flatnonzero(pred!=y):
                errors.append([d.image_id.iloc[i],d.label.iloc[i],n,s[i],key,t,'alerte' if pred[i] else 'OK','FP' if pred[i] else 'FN'])
            for pi,r in product([.01,.10],[1,5,20]):
                c=cost(pi,r,fpr,fnr)
                scenarios.append([n,key,pi,r,r,1,c,1000*c])
    t=thresholds['B_local']
    for pi in [.5,.01,.10]:
        idx=np.arange(len(y)) if pi==.5 else np.repeat(np.arange(len(y)),np.where(y,round(pi*100),100-round(pi*100)))
        s=d.B_local.to_numpy()[idx]
        mask=review(s,t)
        truth=y[idx]
        base=s>t['P95']
        pred=np.where(mask,truth,base)
        fp=sum(pred&~truth)
        fn=sum(~pred&truth)
        for r,u in product([1,5,20],[.2,.05,.5]):
            total=(fp+r*fn)/len(idx)+u*mask.mean()
            ref=((base&~truth).sum()+r*(~base&truth).sum())/len(idx)
            human.append([pi,r,u,len(idx),mask.sum(),mask.mean(),1-mask.mean(),fp,fn,total,ref,total-ref])
    return {k:pd.DataFrame(data,columns=cols.split()) for k,data,cols in [
    ('metrics_by_threshold',metrics,'score threshold_name threshold_value_source threshold_value TP FP TN FN FPR FNR precision_test_composition AUROC_image AP_image'),
    ('cost_scenarios',scenarios,'score threshold_name prevalence_pi cost_ratio_CFN_CFP C_FN C_FP expected_cost_per_item expected_cost_per_1000_items'),
    ('human_zone',human,'pi ratio C_review N reviewed review_rate auto_coverage FP FN total_cost no_review_P95 delta'),
    ('errors',errors,'image_id label score value threshold_name threshold decision error')]}

def export(d):
    out=tables(d)
    for name,df in out.items():
        df.to_csv('results/'+name+'.csv',index=False)
    m=out['metrics_by_threshold']
    m[['score','threshold_name']].assign(recall=1-m.FNR).to_csv('results/recall.csv',index=False)
    return out
