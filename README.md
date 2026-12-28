# V41 · Contrôle industriel avec coûts d’erreur différents

Maaroufi Rabie, projet individuel, EMSI Tanger, 5e année IIR, groupe 2. La distribution complète ajoute le rapport PDF, la présentation et le PPTX ; l’archive source contient le code, le notebook exécuté, les configurations, les tests, la documentation, les fichiers de dépendances et le manifeste de découpage. Les notes et questions d’oral se trouvent dans presentation/.

## Prérequis à installer

- Python 3.11.9 : `python -m pip install -r requirements.txt` (les roues CPU de PyTorch sont disponibles sur l’index indiqué dans le fichier).
- Node.js 20.11 ou plus récent avec npm : dans `dashboard/` puis dans `presentation/deck/`, lancer `npm install`. Les versions sont fixées par `package.json` et `package-lock.json` ; aucun `node_modules` n’est fourni.
- LaTeX, pour recompiler le rapport à partir de ses sources : MiKTeX ou TeX Live avec `pdflatex`, `bibtex` et les paquets chargés par `preambule.tex` et `rapportCS.cls` (notamment `lmodern`, `siunitx`, `tikz`, `wallpaper`, `fancyhdr`, `hyperref`, `titlesec` et `caption`).

Les environnements Python, `node_modules`, les distributions, les données brutes et les fichiers temporaires ne sont pas inclus dans l’archive.

## Installation sous Windows

Depuis la racine décompressée, utiliser Python 3.11.9 et conserver les fins de ligne originales des fichiers signés. Les versions directes utilisées figurent dans requirements.txt. Les roues CPU de PyTorch sont disponibles sur l’index indiqué.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m unittest discover tests
python -m src.notebook
```

La dernière commande reconstruit notebook.ipynb depuis src/notebook.py et exécute toutes les cellules dans un noyau neuf. Elle recalcule les tableaux à partir des prédictions figées. Sans banque locale, la démonstration synthétique facultative est ignorée. On peut aussi ouvrir le notebook existant dans VS Code avec le noyau de cet environnement. Pour conserver les sorties initiales, travailler sur une copie. L’archive source contient le notebook exécuté `notebook.ipynb`, mais pas les fichiers séparés de résultats, de figures, d’images ou d’assets, ni les sources LaTeX : les résultats, figures et assets se régénèrent avec les commandes ci-dessous à partir des données VisA, et les sources LaTeX du rapport sont fournies séparément.

## Reproduire depuis les pixels

```powershell
python -m src.replay
```

Cette commande crée un dossier neuf reproduction/ et refuse de l’écraser. Elle récupère les données, reconstruit les lots, vérifie les empreintes, exécute le pilote, reconstruit les banques et contrôle les seuils avant de reprendre les valeurs gelées. Puis viennent l’évaluation, le contre-calcul, les figures et le notebook. Les temps dépendent du processeur. Une différence numérique de calibration bloque la validation stricte de tests/audit.py si elle dépasse 1e-10. Ne pas remplacer le gel pour corriger un écart. Pour répéter, partir d’une nouvelle extraction. Le rapport original correspond à une seule évaluation officielle.

Pour préparer uniquement la démonstration sur la machine de soutenance sans recalculer le test, exécuter dans une copie du dépôt les commandes suivantes.

```powershell
python -m src.data
python -m src.check
python -m src.calibrate
python -m src.plots
python -m src.gallery
python -m src.notebook
```

Une fois la banque et les poids en cache, la démo fonctionne hors ligne. Pour regénérer le PDF sous Windows avec Arial, lancer `python presentation/build.py` après préparation des images. Pour contrôler les chiffres indépendamment après téléchargement de 1cls.csv, lancer `python tests/audit.py`.

## Données et périmètre

[VisA, Amazon Science](https://github.com/amazon-science/spot-diff), données [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Le script récupère l’archive VisA_20220922.tar d’environ 1,93 Go et split_csv/1cls.csv via jsDelivr. En cas de difficulté, placer les fichiers originaux sous data/VisA.tar et data/1cls.csv, puis reprendre la préparation. Voir data_sources.txt pour les liens et empreintes. Seules les images candle sont extraites. Les masques des anomalies sont lus dans l’archive pour l’analyse finale. Les normales n’ont pas besoin de masque. Les figures adaptent les images par réduction, assemblage, annotations et ajout de taches sur copies du pilote.

Les 900 normales donnent 720 références et 180 normales de validation. L’échange de deux identifiants après tirage est documenté dans docs/DECISIONS.md. Le test conserve 100 normales et 100 anomalies. Voir docs/REVIEW_FINAL.md pour les ressemblances entre lots. Le YAML signé conserve les paramètres et les empreintes du code utilisé avant le test. Ne pas lancer src.freeze sur le dépôt signé.

## Lire les résultats

- predictions_test.csv contient les scores bruts. metrics_by_threshold.csv et recall.csv séparent les comptes du test des scénarios pondérés de cost_scenarios.csv. B_mean est l’ablation.
- human_zone.csv distingue le test à 50 % et les deux mélanges simulés. Les taux sont des fractions et les coûts s’entendent par inspection. La personne simulée ne se trompe jamais.
- errors.csv conserve chaque erreur de chaque politique. cases.csv décrit les dix cas étudiés. Les planches annexe regroupent les images concernées.
- timing.csv rapporte des millisecondes après cinq échauffements, hors chargement et redimensionnement. Intel Core Ultra 7 155H, 4 fils CPU PyTorch, 31,6 Gio de RAM, circuit Intel Arc inutilisé. Voir resources.csv pour les octets exacts et la mémoire résidente après calcul.

**Réutilisation et IA.** Codex a rédigé et exécuté le code et produit les supports avec les bibliothèques listées. ResNet-18 torchvision IMAGENET1K_V1 reste figé. On ne peut exclure un recouvrement du préentraînement avec le domaine étudié. Les scripts ne transmettent pas les images à un service d’inférence. Aucun corpus complet, poids ou environnement Python dans le dépôt.

Pour reconstruire l’archive source depuis la racine, exécuter `python -m src.package`. Elle produit `VPO_G2_Maaroufi_Rabie_V41_Source.zip`, vérifie son intégrité, le gel du protocole et la taille sous 10 Mo. Elle contient le code, les configurations, les tests, la documentation, les fichiers de dépendances, le manifeste de découpage et le notebook exécuté ; elle exclut les résultats, figures, images, assets, sources LaTeX, PDF, PPTX, données brutes, dépendances installées et fichiers temporaires.

## Interface interactive (dashboard)

Le dossier `dashboard/` contient le rapport interactif React 19 + Vite 6 + Tailwind CSS 4 présenté à la soutenance. Il ne réexécute ni le modèle ni le notebook : il charge `public/data.json` (copie des CSV de `results/`) et les images de `public/assets/` pour réévaluer les 200 scores figés, reclasser les politiques de coût, rejouer 5 000 produits et explorer les cas d’erreur.

```powershell
cd dashboard
npm install
npm run dev
```

Prérequis : Node.js 20.11 ou plus récent. Pour la version de production : `npm run build` puis `npm run preview`. Les tests du tableau de bord se lancent avec `npm test`. Pour régénérer `public/data.json` et `public/assets/` depuis `results/` et `data/VisA.tar` (Python 3 avec `numpy` et `Pillow`) : `python scripts/build_data.py` depuis `dashboard/`. Le détail des sections, des formats CSV acceptés et des limites est dans `dashboard/README.md`.
