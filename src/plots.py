import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from .data import *
from PIL import ImageDraw
def read(name):return pd.read_csv('results/'+name+'.csv')
def save(fig,title):
    fig.tight_layout()
    fig.savefig('figures/'+title+'.png',dpi=155,bbox_inches='tight')
    plt.close(fig)
def figures():
    plt.rcParams.update({'axes.spines.top':False,'axes.spines.right':False,'text.color':'#142e46','axes.labelcolor':'#142e46'})
    d=manifest().set_index('image_id')
    pilot=read('pilot').image_id.unique()
    fig,axs=plt.subplots(2,5,figsize=(12,4.2))
    for j,i in enumerate(pilot):
        im=Image.open(root/d.loc[i].relative_path).resize((224,224),Image.Resampling.BILINEAR)
        axs[0,j].set_title(i[7:11])
        for ax in axs[:,j]:
            ax.imshow(np.array(im))
            ax.axis('off')
            ImageDraw.Draw(im).ellipse((107,100,122,115),fill=(22,18,15))
    save(fig,'pilote')
    v,p,m,c=map(read,['validation','predictions_test','metrics_by_threshold','cost_scenarios'])
    fig,axs=plt.subplots(1,2,figsize=(11,3.5))
    for ax,n in zip(axs,['A_baseline','B_local']):
        bins=np.histogram_bin_edges(np.r_[v[n],p[n]],bins=30)
        for vals,label,col in [(v[n],'Validation','#9886cd'),(p[p.label=='normal'][n],'Test normal','#008276'),(p[p.label=='anomaly'][n],'Test défaut','#da5629')]:
            ax.hist(vals,bins=bins,histtype='step',linewidth=1.8,label=label,color=col,weights=np.ones(len(vals))*100/len(vals))
        ax.axvline(m.query("score==@n and threshold_name=='P95'").threshold_value.iloc[0],ls=':',color='black',label='P95')
        ax.set(xlabel='Score '+n[0],ylabel='Part du groupe (%)')
        ax.legend(fontsize=8)
    save(fig,'distributions')
    fig,axs=plt.subplots(1,2,figsize=(10,3.2))
    for (name,a),color in zip(m.groupby('score',sort=False),['#d45527','#00786f','#78659e']):
        for ax,k in zip(axs,['FPR','FNR']):
            ax.plot(a.threshold_name,a[k]*100,'o-',label=name,color=color)
            ax.set_ylabel(k+' (%)')
            ax.legend(fontsize=8)
    save(fig,'courbes')
    fig,ax=plt.subplots(figsize=(9,4.4))
    a=c.expected_cost_per_1000_items.to_numpy().reshape(-1,6)[:8]
    ax.imshow(np.log1p(a),cmap='Blues',aspect='auto')
    ax.set_yticks(range(8),[r.score[0]+'   '+r.threshold_name for r in m.head(8).itertuples()])
    ax.set_xticks(range(6),['1 % / ×1','1 % / ×5','1 % / ×20','10 % / ×1','10 % / ×5','10 % / ×20'])
    ax.xaxis.tick_top()
    for (i,j),x in np.ndenumerate(a):
        ax.text(j,i,f'{x:.1f}'.replace('.',','),ha='center',va='center',color='white' if np.log1p(x)>(np.log1p(a.min())+.55*np.ptp(np.log1p(a))) else '#102c44')
    save(fig,'couts')
if __name__=='__main__':figures()

