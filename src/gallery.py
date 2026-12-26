from .plots import *
import io
def gallery():
    errors=read('errors')
    cases=errors.query("score=='B_local' and threshold_name=='P95'").head(10).copy()
    d=manifest().set_index('image_id')
    masks={}
    with tarfile.open(root/'VisA.tar') as f:
        for m in f:
            if m.name.startswith('candle/Data/Masks/Anomaly/') and m.name.endswith('.png'):
                masks[Path(m.name).stem]=Image.open(io.BytesIO(f.extractfile(m).read())).convert('L')
            if len(masks)==100:break
    fig,axs=plt.subplots(2,5,figsize=(13,5.5))
    sizes=[]
    for ax,r in zip(axs.flat,cases.itertuples()):
        im=Image.open(root/d.loc[r.image_id].relative_path)
        ref=r.image_id.split('_')[1][: -4]
        if r.error=='FN':
            mask=masks[ref]
            x,y,u,v=mask.getbbox()
            sizes.append(100*np.mean(np.asarray(mask)>0))
            ImageDraw.Draw(im).rectangle((x-10,y-10,u+10,v+10),outline='#ff4825',width=6)
        else:sizes.append(None)
        ax.imshow(im)
        ax.set_title(f'{r.error} {ref}   /   {r.value:.3f}')
        ax.axis('off')
    cases['surface_pct']=sizes
    cases.to_csv('results/cases.csv',index=False)
    save(fig,'cas')
    # Une vignette par image en erreur, avec la liste exhaustive des politiques dans errors.csv.
    ids=errors.image_id.unique()
    for j in range(0,len(ids),48):
        sub=ids[j:j+48]
        fig,axs=plt.subplots((len(sub)+7)//8,8,figsize=(13,1.35*((len(sub)+7)//8)),squeeze=False)
        for ax in axs.flat:ax.axis('off')
        for ax,i in zip(axs.flat,sub):
            ax.imshow(Image.open(root/d.loc[i].relative_path).resize((160,120)))
            ax.set_title(i[:-4],fontsize=8)
        save(fig,'annexe_'+str(j//48+1))
if __name__=='__main__':gallery()
