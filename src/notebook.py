import nbformat as nb
from nbclient import NotebookClient
book=nb.v4.new_notebook(metadata={'kernelspec':{'name':'python3','display_name':'Python 3','language':'python'}})
def md(x):book.cells.append(nb.v4.new_markdown_cell(x))
def code(x):book.cells.append(nb.v4.new_code_cell(x))
md("""# Combien coûte un défaut manqué ?
**Maaroufi Rabie · EMSI Tanger · 5e année IIR · Groupe 2 · V41 · Travail individuel**

Chaque image de bougies reçoit une décision. Une alerte sur une image conforme mobilise le contrôle. Une anomalie acceptée peut coûter beaucoup plus cher. Quelle différence fait la fréquence des défauts ?

## 1. Cinq images pour démarrer
Les sorties archivées permettent de revoir les résultats hors ligne. Pour la démonstration sur une copie inédite, préparer les données et les poids selon le README. Le calcul complet des scores se fait avec les modules du projet, séparément de cette relecture pour préserver le test unique.""")
code("""from pathlib import Path
import numpy as np, pandas as pd
from IPython.display import display, Image
from src.freeze import check
from src.metrics import tables, cost
np.random.seed(42)
def lire(n): return pd.read_csv('results/'+n+'.csv')
def voir(n): display(Image(filename='figures/'+n+'.png',width=980))
lots=pd.read_csv('splits_manifest.csv')
pilote=lire('pilot')
voir('pilote')
display(pilote.iloc[:,:6].round(4))""")
md("""En haut figurent les originaux. En bas, une tache sombre a été ajoutée sur une copie. Les images 0714 et 0993 sont les plus sombre et claire de l’apprentissage. Les trois autres ont une luminosité médiane. Le score B réagit fortement à la tache sur 0714. La petite banque de 32 normales sert uniquement à vérifier le fonctionnement.

## 2. Séparation avant les essais
```text
1cls.csv · candle
├── 900 normales officielles
│   ├── 720 pour les banques ──┐
│   └── 180 pour les seuils ──┴── gel SHA-256
└── 200 images réservées ───────── évaluation après gel
```
La graine 42 règle le tirage de 20 %. Deux paires proches ont motivé un échange entre 0130 et 0929 avant modélisation. Les étiquettes officielles servent au manifeste, jamais au choix du seuil.""")
code("""display(lots.groupby(['official_split','assigned_split','label']).size().rename('images'))
assert lire('hashes_all').sha256.is_unique
display(lire('near_all').query('cross and rmse<6'))""")
md("""Aucun fichier identique. Deux paires proches traversent la frontière officielle du test, 0470/0469 et 0171/0172. Ces scènes répétitives peuvent rendre l’évaluation des normales plus favorable. Aucun retrait après gel. La distance perceptuelle et l’erreur de pixels sont des indices, sans preuve d’une copie.

## 3. Référence A
Chaque image RVB est redimensionnée à 224 × 224 par interpolation bilinéaire. Sur [0,1], on concatène trois histogrammes de 16 fréquences et les moyennes et écarts types des différences absolues entre pixels voisins horizontalement et verticalement sur le gris moyen. Le score est la plus petite distance euclidienne aux 720 vecteurs normaux. Un petit défaut affecte peu ces statistiques globales.

## 4. Score B par régions
ResNet-18 figé jusqu’à layer2 reçoit les mêmes images avec le centrage ImageNet. Après moyenne locale 3 × 3 et normalisation L2, chaque site de la grille 28 × 28 fournit 128 valeurs. On conserve 12 sites par image sans remise, soit 8 640 vecteurs. Pour chaque site de la requête, on recherche le vecteur le plus proche dans cette banque. La moyenne des cinq distances les plus élevées donne B. Un score élevé déclenche une alerte.

## 5. Seuils fixés sur les normales
On alerte strictement au-dessus du seuil. P95 est la référence. Sans défaut de validation, on ne peut pas y estimer le coût des défauts manqués.""")
code("""seuils=check()
v=lire('validation')
for nom,ligne in seuils.items():
    for q,t in ligne.items():
        assert np.isclose(np.percentile(v[nom],float(q[1:])),t)
display(pd.DataFrame(seuils).round(6))""")
md("""Chaque colonne possède sa propre échelle. P99 dépend de quelques observations extrêmes sur les 180 normales, ce qui le rend fragile.

## 6. Test officiel et erreurs brutes
Le test compte 100 anomalies et 100 normales. La précision dépend de ce mélange. L’AUROC mesure le classement entre classes et l’AP résume la courbe précision-rappel.""")
code("""p=lire('predictions_test')
out=tables(p)
m=out['metrics_by_threshold'].copy()
m['rappel']=1-m.FNR
display(m.drop(columns='threshold_value_source').round(4))
voir('distributions')
voir('courbes')""")
md("""Les distributions se chevauchent. À P95, B détecte 44 anomalies et déclenche 2 fausses alertes, contre 40 et 7 pour A. Une précision de 95,65 % pour B sur le test ne garantit donc pas une telle précision en usine. Les courbes montrent qu’en passant de P90 à P99, B réduit ses fausses alertes de 5 à 1 et laisse passer 31 défauts supplémentaires.

## 7. Coût et fréquence des défauts
Une fausse alerte vaut une unité. Pour un défaut manqué de coût r et une prévalence π, **E = π × FNR × r + (1 − π) × FPR**. Le FNR est la fraction des anomalies acceptées. Le FPR est la fraction des normales rejetées. Ces taux sont supposés transportables. Chaque colonne de la figure indique la prévalence et le rapport de coûts. Les montants portent sur 1 000 inspections et la couleur suit une échelle logarithmique.""")
code("""c=out['cost_scenarios']
def matrice(df):
    return df.pivot(index=['score','threshold_name'],columns=['prevalence_pi','C_FN'],values='expected_cost_per_1000_items')
voir('couts')
principal=c[c.score!='B_mean']
display(principal.loc[principal.groupby(['C_FN','prevalence_pi']).expected_cost_per_item.idxmin()].round(5))""")
md("""Pour les huit politiques principales, le minimum observé passe de B P99 à B P95 à coûts égaux. Au rapport 5, il passe de B P99 à B P90. Au rapport 20, il passe de B P95 à B P90. À 1 % et au rapport 5, seuls 0,4 point pour 1 000 séparent B P99 et B P95. Une seule fausse alerte de différence sur 100 normales représente 9,9 unités pour 1 000 à 1 %. Les classements décrivent cet échantillon et ne justifient aucun nouveau réglage.

## 8. Ablation de la sélection locale
On remplace les cinq distances extrêmes par la moyenne des 784 distances, à banque et réseau constants. Les percentiles sont recalculés sur la validation avant gel.""")
code("""local=matrice(c).loc['B_local']
moy=matrice(c).loc['B_mean']
display(moy.round(2), (moy-local).round(2))""")
md("""Le premier tableau donne les coûts de la moyenne, le second son écart à B local. Une valeur négative favorise la moyenne. L’AUROC passe de 0,8489 à 0,9308 et l’AP de 0,8590 à 0,9253. À P95 la moyenne manque 23 défauts au lieu de 56, mais déclenche 8 fausses alertes au lieu de 2. À 10 % et au rapport 20, le coût tombe de 1 138 à 532. À 1 % et à coûts égaux, il monte de 25,4 à 81,5.

## 9. Simulation complémentaire de vérification humaine
Pour B, la zone inclut P90 et P99. Les scores incertains les plus élevés passent en premier jusqu’à 15 % du lot. Les autres suivent P95. L’opérateur supposé infaillible coûte 0,2 par contrôle. Les lignes à 50 % reprennent le test réel. Pour les autres, les répétitions pondèrent les deux classes sur 10 000 inspections et le plafond est réappliqué. Le coût total ajoute la part revue multipliée par son tarif au coût des erreurs résiduelles.""")
code("""h=out['human_zone']
display(h[h.C_review==.2].round(5))
display(h[h.pi!=.5].pivot(index=['pi','ratio'],columns='C_review',values='total_cost').round(5))""")
md("""Sur les 200 images, 30 contrôles laissent 1 FP et 47 FN. Sur les lignes simulées, 4,27 % et 6,70 % des images passent en revue. Au rapport 20, les coûts pour 1 000 passent respectivement de 131,8 à 106,44 et de 1 138 à 902,4. Le second tableau donne les coûts unitaires aux trois tarifs. À 1 % et à coûts égaux, le tarif 0,5 annule l’intérêt économique du contrôle. L’erreur humaine et les délais ne sont pas modélisés.

## 10. Dix erreurs de B à P95
Les dix premières erreurs suivent l’ordre officiel. Les cadres rouges entourent les masques d’annotation après évaluation. Une boîte peut englober plusieurs zones disjointes. Les causes proposées sont des hypothèses.""")
code("""voir('cas')
display(lire('cases').round(5))""")
md("""|Image|Observation et hypothèse|
|---|---|
|0811|Les mèches sont peu contrastées, avec de grandes ombres à droite. Une transition cire/ombre pourrait produire une distance élevée.|
|0488|Les arcs sombres autour des mèches supérieures ressortent. Ces contrastes normaux pourraient déclencher une alerte.|
|000|La trace pâle à gauche de la mèche supérieure gauche couvre moins de 0,1 % de l’image. Le redimensionnement peut l’effacer.|
|003|La zone irrégulière se confond avec la base de la mèche, une structure déjà variable.|
|005|La marque brunâtre sur la bougie supérieure droite est fine et proche du bord. La moyenne locale peut en atténuer le contraste.|
|007|Le point sombre se superpose à la mèche. Le score manque P95 de seulement 0,0026.|
|008|Une petite zone diffuse entoure la mèche supérieure gauche. Sa texture se rapproche de celle de la cire.|
|010|Les marques se répartissent sur les rebords de gauche. La grande boîte contient surtout du fond conforme.|
|011|Le contour inférieur droit est irrégulier à la frontière de l’ombre. Les variations normales de contour peuvent le masquer.|
|012|Une petite encoche sur la bougie supérieure droite jouxte le fond sombre. Elle se distingue peu d’une variation de silhouette.|

Les planches suivantes regroupent toutes les images en erreur au moins une fois, dans l’ordre de leur première apparition. Le fichier errors.csv détaille chaque politique et chaque décision.""")
code("""for f in sorted(Path('figures').glob('annexe_*.png')): voir(f.stem)
display(out['errors'].groupby(['score','threshold_name','error']).size().unstack())""")
md("""Les mêmes images peuvent échouer à plusieurs seuils. La concentration des FN à P99 illustre le prix d’une réduction des alertes.

## 11. Ressources et provenance""")
code("""display(lire('timing').round(3),lire('resources'))""")
md("""Après cinq échauffements, la médiane d’extraction de B atteint 12,50 ms sur CPU, contre 2,34 ms pour A, hors lecture et redimensionnement. Le calcul des distances de B prend encore 5,96 ms en médiane. La banque B occupe 4 423 680 octets. La mémoire résidente est un instantané après calcul. ResNet-18 provient de torchvision, poids ImageNet-1K V1, sans ajustement sur VisA. Un recouvrement de catégories ou d’images de préentraînement reste possible.

## 12. Conclusion et démonstration
La fréquence change le poids des deux erreurs. À P95 et au rapport 20, B coûte 131,8 puis 1 138 unités pour 1 000 inspections. La moyenne de toutes les distances mérite une validation sur une autre ligne si les défauts manqués coûtent cher. Un déploiement demanderait une mesure locale des fréquences et des coûts.

Modifier uniquement **rapport** pour l’exercice. Le second exemple ajoute une tache à une position différente sur une autre normale d’apprentissage. Il ne change aucun seuil.""")
code("""rapport=20
for pi in [.01,.1]:
    print(f'{pi:.0%} de défauts, coût pour 1 000 = {1000*cost(pi,rapport,.02,.56):.2f}')""")
code("""if Path('data/bank.pt').exists():
    from src.features import model, torch, predict, load, defect, names
    row=lots[(lots.assigned_split=='learning') & ~lots.image_id.isin(pilote.image_id)].iloc[45]
    copie=defect(load(row),x=61)
    display(copie)
    scores,_=predict(model(),torch.load('data/bank.pt',weights_only=True),copie)
    for n,s in zip(names,scores):
        print(n,round(s,5),'alerte' if s>seuils[n]['P95'] else 'OK')
else:
    print('Démonstration facultative sur pixels disponible après préparation de la banque, voir README.')""")
md("""Les méthodes comparent la copie aux références normales. Une alerte signale un écart statistique et ne localise pas nécessairement la tache.

**Transparence.** Codex a généré le code, les analyses et les supports. Les bibliothèques, les poids de torchvision, la répartition et les images VisA sont réutilisés. Les vignettes modifiées proviennent de VisA, Amazon Science, CC BY 4.0. Sources et versions dans le README.""")
if __name__=='__main__':
    NotebookClient(book,timeout=240,kernel_name='python3').execute()
    nb.write(book,'notebook.ipynb')
