# Audit des tâches V41

Les données, les scores et les mesures de coût ont fait l’objet de trois revues séparées. L’audit de bout en bout a ensuite recompilé les résultats à partir des scores et vérifié le rendu depuis GitHub. Le protocole est celui de la fiche V41 et des consignes communes du groupe 2, p. 1–3, 6, 14 et 18.

| Tâche | Vérification et résultat |
|---|---|
| T01 · Git local | Premier commit `d8632c3` sur `main`. Les dépendances sont déclarées. `git check-ignore` confirme l’exclusion des données, de l’environnement, du PDF du cours et du plan Word. |
| T02 · GitHub | Le dépôt privé est accessible avec le compte propriétaire. Le premier push et le suivi de `origin/main` ont été vérifiés. [Dépôt GitHub](https://github.com/eibaRRR/vpo-v41-controle-industriel) |
| T03 · Source | Le segment `candle` a été téléchargé du TAR officiel. Les SHA-256 des 1 100 images et 100 masques concordent avec les entrées du TAR. Le CSV officiel est épinglé à une révision et vérifié par empreinte. |
| T04 · Répartition | 720 normales d’apprentissage et 180 normales de validation (20 %, graine 42). Les 100 normales et 100 anomalies du test concordent avec les identifiants du split officiel. |
| T05 · Manifeste | 1 100 identifiants uniques et aucun doublon binaire parmi les images. Le manifeste reste identique après trois préparations. [Manifeste](../results/split.csv) |
| T06 · Chargement | Conversion RGB, image carrée ou rectangulaire et orientation EXIF testées. Le pipeline de score fait le même prétraitement pour les deux scores. |
| T07 · Score global | Sur une normale de référence uniforme, la distance est nulle. Un défaut synthétique qui occupe une région sur seize donne une distance globale de 0,0625. |
| T08 · Score local | Sur la même image synthétique, la distance locale atteint 0,25, ce qui confirme que la moyenne des quatre régions amplifie cet écart. |
| T09 · Comparaison | Le comptage et les métriques utilisent les mêmes images et étiquettes pour tous les scores. Aucun poids préentraîné. Une calibration de bout en bout a réussi sur des données synthétiques alors que les fichiers de test étaient absents. |
| T10 · Ablation | Le seul changement est le passage de quatre à seize distances dans la moyenne locale. Sur l’exemple synthétique, le score d’ablation est de 0,0625. |
| T11 · Seuils | P90, P95 et P99 sont distincts et croissants par score. Ils donnent 18, 9 et 2 alertes sur 180 normales de validation. [Calibration](../results/calibration.json) |
| T12 · Scénarios | Les rapports 2, 5 et 20 sont croisés avec 1 % et 5 %. La grille couvre exactement six scénarios pour chacune des neuf politiques. Les valeurs sont des hypothèses de projet à confirmer si l’enseignante annonce d’autres valeurs. |
| T13 · Règle de revue | Zone P90 inclus à P99 exclu, priorité à la proximité de P95 puis à l’identifiant. L’audit vérifie que la sélection ne dépend pas des étiquettes et respecte le plafond de 20 images. Coût hypothétique de 0,30 par revue. |
| T14 · Gel | Le commit `c11e10e` et le tag `protocole-v41` ont été poussés avant le premier test. La modification d’un paramètre après calibration bloque l’évaluation, ce qui a été vérifié sur un essai synthétique. |
| T15 · Test officiel | 200 lignes de scores par image, identifiants et étiquettes contrôlés contre le manifeste, tous les scores finis. |
| T16 · Erreurs | Les neuf matrices sont recalculées à partir des scores et de la convention `score ≥ seuil`. FP, FN et leurs dénominateurs concordent avec les sorties. |
| T17 · Coûts | Recalcul indépendant des 54 coûts automatiques et des 12 coûts oracle. Une modification de coût injectée sur un jeu synthétique a fait échouer l’audit. Les contrôles ont aussi détecté des erreurs injectées dans un identifiant, un cas et une décision de revue. |
| T18 · Extension | La revue oracle traite 11 images au global et 15 au local. Le script d’audit reconstitue les images retenues, les erreurs restantes, les deux taux conditionnels de revue et les coûts. |
| T19 · Comparaison | Les chiffres de l’ablation et le changement d’ordre entre deux politiques quand la prévalence passe de 1 % à 5 % ont été recoupés avec les CSV par un sous-agent. |
| T20 · Cas examinés | Trois faux positifs et sept faux négatifs du local P95. Le score et la décision sont vérifiés par identifiant. Chaque image a été inspectée avec son masque lorsque disponible et reçoit une observation distincte. [Observations](../results/case_notes.csv) |
| T21 · Ressources | Les moyennes sont cohérentes avec la durée cumulée et 200 images. Le premier passage indique 8,35 ms par image pour le calcul conjoint des scores et 69,70 Mio de mémoire résidente maximale échantillonnée. [Mesures](../results/resources.json) |
| T22 · Notebook | Les huit cellules de code s’exécutent, sans sortie d’erreur. Les deux figures ont été contrôlées. Les tableaux, les dix cas, les mesures et la revue oracle sont présents. [Notebook](../notebook.ipynb) |
| T23 · Documentation | Le README donne les commandes, versions, fichiers et sources. Le manifeste, la configuration et la mention de l’aide de l’IA figurent dans le dépôt. |
| T24 · Reproductibilité | Nouveau clone depuis GitHub au commit `3f2d649`, environnement neuf, récupération VisA depuis l’archive officielle et réexécution du notebook. Le manifeste, les 200 scores, les 54 coûts automatiques, les 12 coûts oracle, les sélections de revue et les dix cas concordent avec le premier passage. Les mesures de temps dépendent de l’exécution. |
| T25 · Version de remise | Premier tag `v1.0-rendu`. Tag `v1.0.1-rendu` pour les correctifs du second audit. Le tag `protocole-v41` conserve le protocole antérieur au test. |
| T26 · Présentation | La fiche explique la prévalence, le gel et l’ablation. Le changement de prévalence fictif a été recalculé et la cellule de démonstration du notebook a produit ses scores et décisions. [Fiche de présentation](presentation.md) |
| T27 · Dossier final | `V41_Rendu.zip` est construit à partir du tag de remise. Le contrôle du ZIP vérifie le notebook exécuté, le README, les dépendances, le manifeste, les empreintes VisA, la configuration, les résultats et l’audit, ainsi que l’absence de l’archive VisA, de l’environnement et des documents de cours. |

## Second audit et corrections

Trois revues indépendantes ont repris le cahier des charges, les données, le code, les tableaux, le notebook et l’archive. Les neuf seuils et leurs entrées ont été comparés à la version du gel. Les mesures du premier passage et les CSV de scores, de décisions, de coûts et de cas sont identiques à ceux de la première remise.

| Périmètre | Défaut reproduit et correctif vérifié |
|---|---|
| T03–T06 · Corpus | Une image remplacée mais encore lisible pouvait passer l’ancien contrôle. Les 1 200 SHA-256 viennent du segment officiel Amazon, puis ont été comparés au cache historique. L’audit a aussi trouvé zéro paire d’images aux pixels RGB natifs identiques. La préparation répare un JPEG tronqué, un masque absent et le CSV officiel altéré. Une entrée TAR de mauvaise empreinte est rejetée avant remplacement. [Empreintes](../results/visa_sha256.csv) |
| T11–T15 · Gel | Un seuil modifié restait compatible avec les anciennes empreintes des entrées. Le rejeu et l’audit comparent maintenant la calibration à l’empreinte du JSON du tag `protocole-v41`. Le rejeu vérifie les données, reproduit la calibration sur les seules normales et calcule dans un dossier distinct avec les seuils originaux. Les commandes historiques sont conservées dans le code du premier passage. |
| T16–T20 · Calculs et cas | Les matrices et les 66 coûts ont été recalculés. L’audit vérifie la sélection exacte, l’ordre et l’observation de chacun des dix cas. Il rejette une permutation pourtant composée de cas individuellement valides. Le masque d’`anomaly-010` couvre 0,313 % de l’image à trois décimales. |
| Revue humaine (T18) | Les 11 candidates globales et les 15 locales passent dans le plafond de 20 sur le lot officiel. À distance égale, les identifiants peuvent révéler la classe, mais aucun départage n’écarte d’image dans ce lot. La projection du global dépasse 10 % aux deux prévalences. Le tableau du notebook indique le taux projeté et signale les dépassements. |
| T22–T24 · Notebook et rejeu | La sortie par défaut est un fichier séparé. Le noyau est arrêté après la réussite ou l’erreur. Un échec d’écriture simulé conserve l’ancienne sortie. Un clone GitHub neuf de `f01758d` a récupéré les 1 200 fichiers VisA, réexécuté le notebook et reproduit les 200 scores, les 66 coûts, les décisions de revue et les dix cas. |

Pour vérifier les résultats et les tests de régression depuis la racine :

```text
python scripts/audit_results.py --results results
python -m unittest discover -s tests
```

Avec le corpus installé, ajouter `--data-dir .data/visa` à l’audit pour vérifier les fichiers locaux.
