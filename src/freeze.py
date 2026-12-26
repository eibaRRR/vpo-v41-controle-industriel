from .data import sha,Path,pd
import datetime,json,yaml,sys
config=Path('configs/frozen_protocol.yaml')
def check():
    assert sha(config)==config.with_suffix('.sha256').read_text().strip()
    c=yaml.safe_load(config.read_text(encoding='utf8'))
    for p,h in c['fichiers'].items():
        assert sha(p)==h,p
    return c['seuils']

if __name__=='__main__':
    assert not config.exists() and not Path('results/predictions_test.csv').exists()
    params=yaml.safe_load(Path('configs/design.yaml').read_text(encoding='utf8'))
    params['seuils']=json.loads(Path('data/thresholds.json').read_text())
    params['horodatage']=datetime.datetime.now().astimezone().isoformat()
    params['fichiers']={p:sha(p) for p in ['src/data.py','src/features.py','src/calibrate.py','splits_manifest.csv','configs/design.yaml']}
    v=pd.read_csv('results/validation.csv')
    assert len(v)==180
    for name,ts in params['seuils'].items():
        for q,value in ts.items():
            assert abs(v[name].quantile(float(q[1:])/100)-value)<1e-10
    config.write_text(yaml.safe_dump(params,allow_unicode=True,sort_keys=False),encoding='utf8')
    config.with_suffix('.sha256').write_text(sha(config))
    print(sha(config))
