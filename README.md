# V41 · Contrôle industriel avec coûts d’erreur différents

Sur VisA `candle`, un histogramme de couleur global et un score local conduisent à des décisions différentes pour une même image. Au P95, le score local fait 3 fausses alertes et manque 98 défauts sur le test officiel de 200 images. Le score global fait 7 fausses alertes et manque les 100 défauts. L’analyse chiffre le coût de ces erreurs et montre à quel point la fréquence des défauts change ce coût.

L’unité de décision est l’image inspectée, qui peut contenir plusieurs bougies. Le notebook prend donc la prévalence au niveau image.

## Relancer

Depuis la racine du dépôt, créer un environnement Python 3.11 et y installer les dépendances. L’exécution vérifiée utilise Python 3.11.9.

```text
python -m pip install -r requirements.txt
python scripts/prepare_data.py
python scripts/execute_notebook.py
python scripts/audit_results.py --results .data/notebook --data-dir .data/visa
```

La préparation récupère le split officiel épinglé et le segment `candle` du TAR public d’Amazon (environ 129 Mo). Si le TAR complet est déjà disponible, utiliser `python scripts/prepare_data.py --archive CHEMIN_DU_TAR`. Le script vérifie les 1 100 images et les 100 masques par SHA-256, répare les fichiers altérés et reconstitue le manifeste. [Manifeste de répartition](results/split.csv) · [Empreintes VisA](results/visa_sha256.csv)

Le notebook peut s’ouvrir dans un éditeur compatible Jupyter avec le même environnement. En ligne de commande, le notebook réexécuté est écrit dans `.data/notebook_reexecute.ipynb`. Pour refaire les calculs sans ouvrir de notebook :

```text
python -m v41.replay
python scripts/audit_results.py --results .data/rejeu
```

Le rejeu recalcule les seuils sur la validation puis évalue avec les seuils originaux du gel. Les sorties du premier passage restent dans `results`. Les durées du rejeu dépendent de la machine.

## Protocole

- Le split officiel fournit 900 normales d’apprentissage, dont 180 réservées à la validation avec la graine 42. Les 720 restantes fournissent la référence des deux scores. Le test officiel contient 100 normales et 100 anomalies.
- Les trois seuils P90/P95/P99 viennent exclusivement des scores des normales de validation. Le [tag protocole-v41](https://github.com/eibaRRR/vpo-v41-controle-industriel/tree/protocole-v41) identifie le code, les seuils numériques et les hypothèses enregistrés avant le test.
- Les coûts relatifs 2, 5 et 20 et les prévalences de 1 % et 5 % sont des hypothèses fixées pour l’étude. Le cahier des charges donne le nombre de valeurs et l’annonce de l’enseignante reste la référence pour la remise.
- L’extension simule une revue parfaite dans la zone P90–P99 autour du P95, à 0,30 unité par revue. Le plafond de 10 % est appliqué au lot officiel. Toutes les candidates y tiennent dans le budget. La projection du taux de revue global atteint 10,89 % à 1 % de prévalence et 10,45 % à 5 %. Ces coûts global-oracle sont des projections du lot officiel. Un plafond strict en production doit être réappliqué au lot reçu.

## Fichiers à consulter

- [Notebook exécuté](notebook.ipynb) et [préparation de l’oral](docs/presentation.md).
- [Coûts automatiques](results/costs.csv), [coûts avec revue oracle](results/review_costs.csv) et [cas examinés](results/cases.csv).
- [Mesures du premier passage](results/resources.json) et [audit des tâches](docs/audit.md). Le temps couvre le calcul conjoint des trois scores, lecture d’image incluse. Il varie selon la machine.

## Sources et aide

VisA est publié par Yang Zou, Jongheon Jeong, Latha Pemula, Dongqing Zhang et Onkar Dabeer. Les images et les masques sont sous licence CC BY 4.0. Le code du projet utilise l’archive et le partitionnement officiels. Les scores sont des statistiques RGB de référence, sans modèle préentraîné. [Article et dépôt des auteurs](https://github.com/amazon-science/spot-diff) · [Archive et licence](https://registry.opendata.aws/visa/).

Codex et ses sous-agents ont aidé à planifier, écrire et auditer le code ainsi qu’à rédiger le notebook. Les données et les sorties du test viennent de l’exécution décrite ci-dessus.
