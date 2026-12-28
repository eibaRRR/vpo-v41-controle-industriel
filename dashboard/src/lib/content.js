// Editorial content of the engineering dossier: the eight pipeline stages and the
// twelve notebook chapters. Every code excerpt is taken from src/ (notebook.py,
// data.py, features.py, calibrate.py, evaluate.py, metrics.py, gallery.py).

export const PROCESS_STEPS = [
  {
    id: 'acquisition',
    plate: '01',
    kicker: 'Acquisition',
    title: '1 100 images de bougies, rien de plus.',
    desc: 'Le CSV officiel VisA est filtré sur l’objet candle : 900 normales d’entraînement et 200 images de test, 100 normales et 100 anomalies. Les masques ne seront ouverts qu’après l’évaluation.',
    facts: [
      ['1 100', 'images retenues'],
      ['900', 'normales (train officiel)'],
      ['100 + 100', 'test : normales + anomalies'],
      ['1,93 Go', 'archive filtrée sur candle'],
    ],
    codeTitle: 'src/data.py · manifest()',
    code: `d = pd.read_csv(root/'1cls.csv').query("object=='candle'").copy()
train = d.index[d.split == 'train']
assert d.loc[train, 'label'].eq('normal').all() and d.image.is_unique
d['assigned_split'] = d.split.replace({'train': 'learning'})`,
    artifacts: ['data/1cls.csv', 'data/VisA.tar', 'splits_manifest.csv'],
  },
  {
    id: 'split',
    plate: '02',
    kicker: 'Séparation gelée',
    title: 'Un tirage, deux échanges, aucun regard sur le test.',
    desc: 'La graine 42 réserve 180 normales sur 900 pour calibrer les seuils ; les 720 autres forment les banques. Un audit pHash écarte préventivement deux paires quasi identiques : 0130 rejoint les banques, 0929 la validation.',
    facts: [
      ['720 / 180', 'banques / validation'],
      ['1 177', 'paires pHash candidates'],
      ['582', 'paires inter-lots'],
      ['2', 'paires inter-lots à RMSE < 6'],
    ],
    codeTitle: 'src/data.py · manifest()',
    code: `choice = np.random.default_rng(42).choice(train, len(train)//5, replace=False)
d.loc[choice, 'assigned_split'] = 'validation'
# échange préventif après détection des paires proches
d.loc[d.image_id == 'Normal_0130.JPG', 'assigned_split'] = 'learning'
d.loc[d.image_id == 'Normal_0929.JPG', 'assigned_split'] = 'validation'`,
    artifacts: ['splits_manifest.csv', 'results/near_all.csv', 'results/hashes_all.csv'],
  },
  {
    id: 'pilot',
    plate: '03',
    kicker: 'Pilote',
    title: 'Cinq normales et une tache de 16 pixels.',
    desc: 'Cinq normales et une banque réduite de 32 images servent à vérifier le fonctionnement. Sur une copie de 0714, une tache de 16 pixels fait bondir B_local ; A_baseline ne bouge pas.',
    facts: [
      ['5 + 32', 'normales + banque réduite'],
      ['16 px', 'tache synthétique (x=107, y=100)'],
      ['0,420 → 0,859', 'B_local sur 0714'],
      ['0,0639 → 0,0637', 'A_baseline sur 0714'],
    ],
    codeTitle: 'src/features.py · defect()',
    code: `def defect(im, x=107):
    copy = im.copy()
    ImageDraw.Draw(copy).ellipse((x, 100, x+15, 115), fill=(22, 18, 15))
    return copy`,
    artifacts: ['results/pilot.csv', 'figures/pilote.png'],
  },
  {
    id: 'bank',
    plate: '04',
    kicker: 'Banques & représentations',
    title: 'A compte, B compare des régions, B_mean moyenne.',
    desc: 'A_baseline résume l’image en 52 valeurs et mesure la distance aux 720 normales. B utilise ResNet-18 figé : 784 sites de 128 valeurs sont comparés à une banque de 8 640 vecteurs ; B_local garde les 5 pires écarts, B_mean fait la moyenne.',
    facts: [
      ['52', 'dimensions (A)'],
      ['28×28×128', 'carte layer2 (B)'],
      ['8 640', 'vecteurs dans la banque B'],
      ['784', 'sites comparés par requête'],
      ['4 423 680 o', 'taille de la banque B'],
    ],
    codeTitle: 'src/features.py · patches()',
    code: `def patches(net, im):
    x = torch.tensor(np.asarray(im)/255, dtype=torch.float32)
    x = (x - torch.tensor([.485, .456, .406])) / torch.tensor([.229, .224, .225])
    h = net(x.permute(2, 0, 1).unsqueeze(0))
    return F.normalize(F.avg_pool2d(h, 3, 1, 1)[0].flatten(1).T, dim=1)

dist = (2 - 2*(p @ bank[1].T).amax(1)).clamp_min(0).sqrt()
sb = dist.topk(5).values.mean().item()   # B_local
sm = dist.mean().item()                   # B_mean`,
    artifacts: ['src/features.py', 'data/bank.pt', 'results/timing.csv'],
  },
  {
    id: 'calibration',
    plate: '05',
    kicker: 'Calibration',
    title: 'Douze seuils lus sur les seules normales.',
    desc: 'Les percentiles P90, P95, P97,5 et P99 des scores de 180 normales de validation fixent les seuils. P95 est la référence ; les anomalies ne participent jamais au réglage.',
    facts: [
      ['180', 'normales de validation'],
      ['12', 'seuils calibrés'],
      ['0,4803', 'B_local P95'],
      ['0,1722', 'B_mean P95'],
    ],
    codeTitle: 'src/calibrate.py · calibration()',
    code: `levels = [90, 95, 97.5, 99]
thresholds = {
    n: {'P' + str(q): float(np.percentile(v[n], q)) for q in levels}
    for n in names
}
# le notebook revérifie chaque seuil
assert np.isclose(np.percentile(v[nom], float(q[1:])), t)`,
    artifacts: ['results/validation.csv', 'configs/frozen_protocol.yaml'],
  },
  {
    id: 'freeze',
    plate: '06',
    kicker: 'Gel & évaluation unique',
    title: 'Le protocole est scellé avant le premier score de test.',
    desc: 'Le 14 décembre 2026 à 12:18:34 UTC, seuils, paramètres et empreintes SHA-256 sont gelés dans frozen_protocol.yaml. L’évaluation unique démarre à 12:20:31 : cinq échauffements, puis un seul passage sur les 200 images.',
    facts: [
      ['12:18:34 UTC', 'gel SHA-256'],
      ['12:20:31 UTC', 'évaluation unique'],
      ['5', 'échauffements'],
      ['1 100', 'SHA-256 distincts'],
    ],
    codeTitle: 'src/evaluate.py · run()',
    code: `target = Path('results/predictions_test.csv')
if target.exists():
    raise FileExistsError('Évaluation déjà enregistrée. Utiliser une copie vierge pour reproduire.')
for r in d.query("assigned_split=='validation'").head(5).itertuples():
    predict(net, bank, load(r))
scores, times = zip(*(predict(net, bank, load(r)) for r in test.itertuples()))`,
    artifacts: ['configs/frozen_protocol.yaml', 'results/predictions_test.csv', 'results/resources.csv'],
  },
  {
    id: 'review',
    plate: '07',
    kicker: 'Relecture coûts & revue',
    title: 'Le coût d’une erreur n’est pas symétrique.',
    desc: 'Les 12 politiques sont chiffrées sur 6 scénarios de coût (prévalence 1 % ou 10 %, pénalité ×1, ×5 ou ×20). Une revue humaine plafonnée à 15 % du lot est simulée à 3 tarifs et 3 prévalences, soit 27 combinaisons.',
    facts: [
      ['6', 'scénarios économiques'],
      ['72', 'coûts archivés'],
      ['27', 'lignes de revue'],
      ['15 %', 'plafond de contrôle'],
    ],
    codeTitle: 'src/metrics.py · cost()',
    code: `def cost(pi, r, fpr, fnr):
    return pi*r*fnr + (1-pi)*fpr

def review(scores, t):
    zone = np.flatnonzero((scores >= t['P90']) & (scores <= t['P99']))
    idx = zone[np.argsort(-scores[zone], kind='stable')[:len(scores)*15//100]]
    mask = np.zeros(len(scores), bool)
    mask[idx] = True
    return mask`,
    artifacts: ['results/cost_scenarios.csv', 'results/human_zone.csv', 'tests/audit.py'],
  },
  {
    id: 'analysis',
    plate: '08',
    kicker: 'Analyse & reproductibilité',
    title: 'Chaque erreur est archivée, chaque chiffre est rejouable.',
    desc: 'Les 683 erreurs de politique sont archivées dans errors.csv. Les dix premières erreurs B_local P95 sont relues avec les masques VisA officiels, ouverts après l’évaluation.',
    facts: [
      ['683', 'erreurs archivées'],
      ['121', 'images distinctes'],
      ['10', 'cas commentés'],
      ['12', 'sections de notebook'],
    ],
    codeTitle: 'src/gallery.py · gallery()',
    code: `errors = read('errors')
cases = errors.query("score=='B_local' and threshold_name=='P95'").head(10).copy()
# masques VisA lus dans l'archive APRÈS l'évaluation
mask = masks[ref]
x, y, u, v = mask.getbbox()
ImageDraw.Draw(im).rectangle((x-10, y-10, u+10, v+10), outline='#ff4825', width=6)`,
    artifacts: ['results/errors.csv', 'results/cases.csv', 'figures/annexe_1.png', 'notebook.ipynb'],
  },
];

export const NOTEBOOK_STEPS = [
  {
    id: 'nb-1',
    title: 'Cinq images pour démarrer',
    text: [
      'Cinq normales d’apprentissage, dont la plus sombre (0714) et la plus claire (0993). Sur une copie de 0714, une tache sombre de 16 pixels fait bondir B_local de 0,4196 à 0,8591 ; A_baseline reste à 0,0639.',
    ],
    code: `pilote = lire('pilot')
voir('pilote')
display(pilote.iloc[:, :6].round(4))`,
    output: [
      ['B_local · 0714', '0,4196 → 0,8591'],
      ['A_baseline · 0714', '0,0639 → 0,0637'],
      ['B_mean · 0714', '0,2444 → 0,2578'],
    ],
  },
  {
    id: 'nb-2',
    title: 'Séparation avant les essais',
    text: [
      'La graine 42 répartit les 900 normales en 720 références et 180 validations ; le test officiel reste intact (100 normales, 100 anomalies). Deux paires proches traversent la frontière du test : 0470/0469 et 0171/0172, documentées sans exclusion.',
    ],
    code: `display(lots.groupby(['official_split','assigned_split','label']).size().rename('images'))
assert lire('hashes_all').sha256.is_unique
display(lire('near_all').query('cross and rmse<6'))`,
    output: [
      ['learning', '720 normales'],
      ['validation', '180 normales'],
      ['test', '100 normales · 100 anomalies'],
      ['paires proches', '0470/0469 · 0171/0172'],
    ],
  },
  {
    id: 'nb-3',
    title: 'Référence A : la texture classique',
    text: [
      'Chaque image est réduite à 224 × 224 puis résumée par trois histogrammes RVB de 16 classes et quatre statistiques de texture, soit 52 valeurs. La distance minimale aux 720 vecteurs normaux donne le score.',
    ],
    code: `def classic(im):
    rgb = np.asarray(im, dtype=np.float32) / 255
    gray = rgb.mean(2)
    hist = [np.histogram(c, 16, (0, 1))[0] / gray.size for c in rgb.transpose(2, 0, 1)]
    texture = [v for axis in (0, 1) for g in [abs(np.diff(gray, axis=axis))]
               for v in [g.mean(), g.std()]]
    return torch.tensor(np.r_[*hist, texture], dtype=torch.float32)`,
    output: [
      ['Dimensions', '3 × 16 + 4 = 52'],
      ['Banque A', '720 × 52'],
      ['Taille', '149 760 octets'],
    ],
  },
  {
    id: 'nb-4',
    title: 'Score B par régions',
    text: [
      'ResNet-18 figé jusqu’à layer2 produit une grille de 28 × 28 sites de 128 valeurs ; 12 sites par image forment une banque de 8 640 vecteurs. B_local moyenne les 5 plus grandes distances aux 784 sites de la requête, B_mean les moyenne toutes.',
    ],
    code: `h = net(x.permute(2, 0, 1).unsqueeze(0))
p = F.normalize(F.avg_pool2d(h, 3, 1, 1)[0].flatten(1).T, dim=1)
dist = (2 - 2 * (p @ bank[1].T).amax(1)).clamp_min(0).sqrt()
sb = dist.topk(5).values.mean().item()
sm = dist.mean().item()`,
    output: [
      ['Grille', '28 × 28 × 128'],
      ['Banque B', '8 640 × 128'],
      ['Taille', '4 423 680 octets'],
    ],
  },
  {
    id: 'nb-5',
    title: 'Seuils fixés sur les normales',
    text: [
      'L’alerte se déclenche strictement au-dessus du seuil. P95 est la référence ; P99 dépend de quelques valeurs extrêmes sur 180 normales et reste fragile.',
    ],
    code: `seuils = check()
v = lire('validation')
for nom, ligne in seuils.items():
    for q, t in ligne.items():
        assert np.isclose(np.percentile(v[nom], float(q[1:])), t)
display(pd.DataFrame(seuils).round(6))`,
    output: [
      ['A_baseline P95', '0,0491'],
      ['B_local P95', '0,4803'],
      ['B_mean P95', '0,1722'],
      ['Seuils au total', '3 méthodes × 4 = 12'],
    ],
  },
  {
    id: 'nb-6',
    title: 'Test officiel et erreurs brutes',
    text: [
      'Le test compte 100 anomalies et 100 normales. À P95, B_local détecte 44 anomalies pour 2 fausses alertes, A_baseline 40 pour 7, B_mean 77 pour 8. La précision de 95,7 % vaut pour ce test équilibré, pas pour l’usine.',
    ],
    code: `p = lire('predictions_test')
out = tables(p)
m = out['metrics_by_threshold'].copy()
m['rappel'] = 1 - m.FNR
display(m.drop(columns='threshold_value_source').round(4))
voir('distributions')
voir('courbes')`,
    output: [
      ['A_baseline P95', 'TP 40 · FP 7 · AUROC 0,808'],
      ['B_local P95', 'TP 44 · FP 2 · AUROC 0,849'],
      ['B_mean P95', 'TP 77 · FP 8 · AUROC 0,931'],
      ['Précision B_local', '95,7 % (44/46)'],
    ],
  },
  {
    id: 'nb-7',
    title: 'Coût et fréquence des défauts',
    text: [
      'Une fausse alerte coûte 1 ; un défaut manqué coûte r, pondéré par la prévalence π : E = π × FNR × r + (1 − π) × FPR. Pour B_local P95 à 10 % et ×20, le coût atteint 1 138 pour 1 000 inspections, contre 131,8 à 1 %.',
    ],
    code: `def cost(pi, r, fpr, fnr):
    return pi*r*fnr + (1-pi)*fpr

c = out['cost_scenarios']
principal = c[c.score != 'B_mean']
display(principal.loc[principal.groupby(['C_FN','prevalence_pi'])
        .expected_cost_per_item.idxmin()].round(5))`,
    output: [
      ['B_local P95 · 1 % ×20', '131,8 / 1 000'],
      ['B_local P95 · 10 % ×20', '1 138,0 / 1 000'],
      ['B_mean P95 · 10 % ×20', '532,0 / 1 000'],
    ],
  },
  {
    id: 'nb-8',
    title: 'Ablation de la sélection locale',
    text: [
      'Remplacer les cinq distances extrêmes par la moyenne des 784 distances fait passer l’AUROC de 0,8489 à 0,9308, au prix de 6 fausses alertes supplémentaires à P95. À 10 % et ×20, le coût baisse de 1 138 à 532 ; à 1 % et ×1, il monte de 25,4 à 81,5.',
    ],
    code: `local = matrice(c).loc['B_local']
moy = matrice(c).loc['B_mean']
display(moy.round(2), (moy - local).round(2))`,
    output: [
      ['AUROC', '0,8489 → 0,9308'],
      ['AP', '0,8590 → 0,9253'],
      ['FN / FP à P95', '56 / 2 → 23 / 8'],
      ['Coût 10 % ×20', '1 138 → 532'],
      ['Coût 1 % ×1', '25,4 → 81,5'],
    ],
  },
  {
    id: 'nb-9',
    title: 'Vérification humaine',
    text: [
      'Pour B_local, la revue humaine cible les scores de la zone [P90, P99], du plus élevé au moins élevé, dans la limite de 15 % du lot. Sur 200 images, 30 contrôles laissent 1 fausse alerte et 47 défauts manqués ; en simulation, 4,27 % à 6,70 % des images sont revues.',
    ],
    code: `zone = np.flatnonzero((scores >= t['P90']) & (scores <= t['P99']))
idx = zone[np.argsort(-scores[zone], kind='stable')[:len(scores)*15//100]]
mask = np.zeros(len(scores), bool); mask[idx] = True
# le notebook compare les trois tarifs 0,05 / 0,20 / 0,50
display(h[h.pi != .5].pivot(index=['pi','ratio'], columns='C_review',
        values='total_cost').round(5))`,
    output: [
      ['Test 50 %', '30 revus · 15,00 %'],
      ['Simulation 1 %', '4,27 % revus'],
      ['Simulation 10 %', '6,70 % revus'],
      ['Tarif 0,50', 'perdant dans 4 combinaisons'],
    ],
  },
  {
    id: 'nb-10',
    title: 'Dix erreurs de B_local à P95',
    text: [
      'Les dix premières erreurs B_local P95 sont deux fausses alertes (Normal_0811, Normal_0488) et huit défauts manqués. Les cadres rouges entourent les masques VisA officiels, ouverts après l’évaluation.',
    ],
    code: `voir('cas')
display(lire('cases').round(5))`,
    output: [
      ['Normal_0811', 'FP · 0,5023'],
      ['Normal_0488', 'FP · 0,5777'],
      ['Anomaly_007', 'FN · 0,4777 (seuil 0,4803)'],
      ['Anomaly_000', 'FN · 0,3357'],
    ],
  },
  {
    id: 'nb-11',
    title: 'Ressources et provenance',
    text: [
      'Après cinq échauffements, l’extraction de B prend 12,50 ms en médiane contre 2,34 ms pour A, et le calcul des distances 5,96 ms : 18,46 ms au total. La banque B pèse 4 423 680 octets ; ResNet-18 est préentraîné sur ImageNet-1K.',
    ],
    code: `display(lire('timing').round(3), lire('resources'))`,
    output: [
      ['CPU', 'Intel Core Ultra 7 155H · 4 fils'],
      ['RAM', '31,6 Gio'],
      ['Chaîne A / B', '2,44 ms / 18,46 ms'],
      ['GPU', 'Intel Arc non utilisé'],
    ],
  },
  {
    id: 'nb-12',
    title: 'Conclusion et démonstration',
    text: [
      'La prévalence change le poids des erreurs : à P95 et ×20, B_local coûte 131,8 à 1 % de défauts puis 1 138 à 10 %. B_mean mérite une validation sur une autre ligne si les défauts manqués coûtent cher.',
    ],
    code: `rapport = 20
for pi in [.01, .1]:
    print(f'{pi:.0%} de défauts, coût pour 1 000 = {1000*cost(pi,rapport,.02,.56):.2f}')`,
    output: [
      ['rapport = 20', '1 % → 131,80 · 10 % → 1 138,00'],
      ['rapport = 5', '1 % → 47,80 · 10 % → 298,00'],
      ['Démo x = 61', 'B_local 0,705 alerte · A 0,008 accepte'],
    ],
  },
];
