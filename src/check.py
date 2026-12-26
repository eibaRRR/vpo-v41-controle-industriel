from .data import *
def inspect(d,tag):
    pairs=pd.read_csv('results/near_'+tag+'.csv')
    imgs={r.image_id:np.asarray(Image.open(root/r.relative_path).convert('L').resize((128,128)),float) for r in d.itertuples()}
    pairs['rmse']=[np.mean((imgs[r.left]-imgs[r.right])**2)**.5 for r in pairs.itertuples()]
    pairs=pairs.sort_values('rmse')
    pairs.to_csv('results/near_'+tag+'.csv',index=False)
    print(pairs.head())
    means=pd.Series({k:v.mean() for k,v in imgs.items()})
    return means
if __name__=='__main__':
    print(inspect(manifest().query("official_split=='train'"),'dev').describe())

