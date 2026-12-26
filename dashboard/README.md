# VPO · V41 — interface interactive du rapport de terrain

Application React 19 + Vite 6 + Tailwind CSS 4 qui présente le protocole V41 (VisA · candle) et permet de le manipuler en direct devant un jury : les 200 scores figés du test sont réévalués au seuil choisi, les 12 politiques de coût sont reclassées, un rejeu de 5 000 produits est simulé, et un fichier CSV de scores peut être importé pour tester ses propres données.

Aucun modèle n’est exécuté dans le navigateur : l’interface travaille sur les scores archivés (`public/data.json`, chargé à l’exécution par `fetch`) et rééchantillonne avec remise (graine 41). Le notebook n’est pas exécuté non plus : ses sorties enregistrées dans `notebook.ipynb` sont affichées cellule par cellule, sur clic. Toutes les limites du protocole sont affichées dans l’interface.

Direction visuelle : thème clair minimaliste de rapport imprimé (fond papier, texte zinc, accent noir unique, bordures fines d’un pixel, aucune ombre ni dégradé), typographie Inter et JetBrains Mono **auto-hébergée** dans `src/assets/fonts/` (woff2, aucune requête vers Google Fonts). Aucune bibliothèque d’animation : les révélations utilisent `IntersectionObserver` et les mouvements sont de simples transitions CSS, désactivées sous `prefers-reduced-motion`. Le rendu à l’impression déplie tout le dossier (12 cellules du notebook, 8 étapes, simulateurs dans leur état courant).

## Lancer en local

Prérequis : Node.js 20.11 ou plus récent (`engines` dans `package.json`).

```powershell
cd dashboard
npm install
npm run dev
```

Ouvrir l’adresse locale affichée par Vite. Les données sont servies depuis `public/data.json` : elles ne sont pas incluses dans le bundle JavaScript.

## Créer et prévisualiser la version de production

```powershell
npm run build
npm run preview
```

`data.json` reste dans `dist/` à côté du bundle et est chargé à l’exécution via `import.meta.env.BASE_URL`. Le bundle JavaScript de production reste sous 500 kB (environ 385 kB, 117 kB gzip) ; les données et les assets ne comptent pas dans ce total.

## Régénérer les données et les images

`public/data.json` et `public/assets/` sont produits à partir des CSV de `results/` et de l’archive `data/VisA.tar` (images et masques des cas, vignettes du pilote). Prérequis : Python 3 avec `numpy` et `Pillow`, et `data/VisA.tar` présent.

```powershell
python scripts/build_data.py
```

Le script copie les tables telles quelles (aucun chiffre n’est recalculé), expose `pilotDefect` (tache synthétique : `x=107, y=100, 16×16 px`, centre `114,5 ; 107,5` sur une image 224×224) et reconstruit les assets locaux : photos converties en WebP (qualité 82, environ deux fois plus légères que les JPEG d’origine), masques d’annotation en overlay RGBA PNG. On obtient 18 assets pour les cas (10 images, 8 masques), 10 vignettes du pilote et 28 fichiers au total.

## Contenu de l’interface

| Section | Contenu interactif |
| --- | --- |
| Vue d’ensemble | Chiffres clés dérivés du payload, trois méthodes, limites du protocole, accès direct aux sections |
| 01 · Démarche | Pipeline en 8 étapes, avec code et sorties associés |
| 02 · Notebook | 12 cellules : code archivé et sortie enregistrée affichée uniquement sur clic (aucune exécution Python dans la page) |
| 03 · Données & pilote | Splits 720 / 180 / 200, pilote de 5 images (originale / copie avec tache), banques A et B |
| 04 · Métriques & seuils | Sélecteur méthode × percentile (12 seuils) : les 200 scores figés sont réévalués en direct (TP/FP/FN/TN, précision, rappel, AUROC, AP), courbes ROC et précision-rappel, paysage des distributions, seuil P95 en référence |
| 05 · Coûts & scénarios | Prévalence 1–50 %, pénalité ×1 / ×5 / ×20, politique méthode × percentile : classement live des 12 politiques ; matrice archivée 12 politiques × 6 scénarios = 72 coûts, cliquable pour recharger le laboratoire |
| 06 · Rejeu interactif | Simulateur 5 000 produits (graine 41) : prévalence 1 / 5 / 10 / 50 % ou curseur 1–50 %, seuil P90 / P95 / P97,5 / P99, pénalité ×1 / ×5 / ×20, dérive −5 à +15 %, vitesse ×1 / ×2 / ×4, pas de +100, « Terminer », flux des 14 derniers produits ; import CSV de scores d’évaluation et, en option, de calibration |
| 07 · Revue humaine | 9 combinaisons prévalence × pénalité (π 1 / 10 / 50 %, ×1 / ×5 / ×20) et 3 tarifs de contrôle (0,05 / 0,20 / 0,50) : coût avec ou sans revue, matrice complète des 27 coûts cliquable ; 23 combinaisons sur 27 réduisent la facture dans l’archive |
| 08 · Études de cas | 10 erreurs de B_local à P95 (2 fausses alertes, 8 défauts manqués) : image officielle, masque d’annotation superposable, barre score / seuil avec écart, navigation clavier (flèches, Début, Fin), filtres FP / FN |
| 09 · Vitesse & ressources | 4 phases (médiane, P90), chaînes A et B (≈ 2,44 ms et 18,46 ms par image, rapport ×7,56), machine d’évaluation, banques A et B, provenance |

Le pied de page exporte 6 tables CSV (scores du test, calibration, métriques, coûts, revue, cas) et rappelle que l’impression PDF imprime tout le dossier.

### Formats d’import CSV du rejeu

- Évaluation : colonnes `image_id,label,A_baseline,B_local,B_mean` ; labels `normal`/`anomaly` (alias `ok`, `n`, `defect`, `ng`) ; au moins 20 normales et 1 anomalie (les seuils P90 à P99 sont recalculés sur les normales du fichier) ; moins de 100 lignes déclenche un avertissement de fiabilité.
- Calibration séparée : `image_id,A_baseline,B_local,B_mean`, **sans colonne label** (une colonne `label` est refusée), au moins 20 lignes de normales.
- Séparateurs acceptés : virgule, point-virgule ou tabulation. La virgule décimale française (`0,25`) est acceptée avec point-virgule ou tabulation ; avec le séparateur virgule, les décimales doivent utiliser le point (un fichier `0,25` non quoté est rejeté avec un message explicite plutôt que d’être mal découpé).
- Limites de fiabilité : **5 Mo** et **50 000 lignes de données** au maximum ; la taille du fichier est contrôlée avant sa lecture.
- Sont rejetés avec un message explicite : en-têtes dupliqués (casse ignorée), lignes avec un nombre de colonnes différent, guillemet ouvrant non fermé, colonnes obligatoires manquantes, identifiants `image_id` en double, score vide ou non numérique (nom, `NaN`, `Infinity`, hexadécimal), étiquette inconnue. Les lignes invalides sont comptées avant rejet.
- Les exports CSV utilisent un BOM UTF-8, des fins de ligne CRLF, l’échappement RFC 4180 et neutralisent les débuts de cellule interprétables comme formules (`=`, `+`, `@`, `-` non numérique), tout en conservant les nombres signés.

## Vérifications du projet

```powershell
npm test
npm run build
```

Les tests (`node --test tests/*.test.mjs`, 31 tests au total) couvrent :

- **payload** (`tests/data.test.mjs`) : tailles figées (200 prédictions, 12 métriques, 72 coûts, 27 revues, 10 cas, 10 lignes pilote, 180 validations), cohérence des matrices de confusion, égalité champ par champ avec les CSV de `results/`, existence et comptage des 28 assets (18 images/masques de cas, 10 vignettes pilote) sans orphelin, géométrie `pilotDefect` ;
- **moteur de rejeu** (`tests/replay.test.mjs`) : lecture CSV/TSV avec BOM, identifiants entre guillemets, virgules décimales selon le séparateur, refus des CSV à virgules avec décimales à virgule, limites 5 Mo / 50 000 lignes (bornes incluses/exclues), en-têtes dupliqués, lignes irrégulières, identifiants en double, score vide ou non numérique, colonne `label` interdite en calibration, minimum de 20 normales + 1 anomalie, avertissement sous 100 lignes, calibration par percentiles, règle d’alerte strictement supérieure au seuil (`>`), rejeu déterministe de 5 000 produits, projection des coûts, et contrat de `toCsv` (BOM, CRLF, échappement, garde anti-formules) ;
- **calculs dérivés** (`tests/showcase.test.mjs`) : `evaluateThreshold` reproduit les 12 lignes de `metrics_by_threshold.csv` et les 683 erreurs de `errors.csv` ; classement, matrice des 72 coûts, paysage des scores, courbes ROC/PR (aire trapézoïdale égale à l’AUROC archivée, marqueurs égaux aux lignes de métriques), rejeu 5 000 (coûts, gagnants, flux), revue 27 coûts / 23 économies, temps et chaînes A/B.

## Limites connues (affichées dans l’interface)

- Test équilibré 50 / 50 : la précision observée n’est pas transposable à une prévalence industrielle faible.
- Revue humaine idéalisée : inspecteur supposé parfait, plafond de 15 % respecté, coût de mobilisation non modélisé.
- ResNet-18 préentraîné sur ImageNet-1K : recouvrement possible avec VisA, non mesuré.
- Deux paires quasi identiques traversent la frontière du test après gel (0470/0469, 0171/0172), documentées sans exclusion.
- Les causes des dix erreurs sont des hypothèses visuelles, pas des causes établies.
- Le contre-calcul `tests/audit.py` (Python stdlib) a été écrit par le même auteur que le protocole : il détecte les incohérences internes, pas une erreur de conception partagée.
- Codex a produit le code et les supports ; l’étudiant doit pouvoir expliquer chaque chiffre et chaque choix.

## Organisation utile

- `scripts/build_data.py` : construit `public/data.json` et les assets (images et masques d’annotation en overlay RGBA, vignettes du pilote).
- `src/lib/showcase.js` : calculs dérivés (classement, distributions, courbes, coûts, rejeu, revue, vitesse).
- `src/lib/replay.js` : moteur pur de rééchantillonnage, calibration, lecture CSV et export `toCsv`, sans dépendance à React.
- `src/lib/format.js` : formatage numérique français et tirets cadratins pour valeurs manquantes.
- `src/lib/content.js` : texte et code des 8 étapes et des 12 cellules du notebook.
- `src/components/` : une section = un composant (`Hero`, `ProcessSection`, `NotebookSection`, `DataSection`, `MetricsSection`, `CostsSection`, `ReplaySection`, `ReviewSection`, `CasesSection`, `TimingSection`), plus `TopBar`, `AppErrorBoundary` et les primitives `ui.jsx` (`Reveal`, `SectionHead`, `CountUp`, `Chip`, `CodeBlock`, `Callout`, `Segmented`, `Range`, `Panel`).
- `src/App.jsx` : scrollspy, liens profonds `#section`, navigation mobile, exports CSV, pied de page.
- `src/main.jsx` : chargement de `data.json` par `fetch`, états de chargement et d’erreur.
- `src/index.css` : thème Tailwind v4 (`@theme`) clair et minimaliste, polices locales `@font-face`, classes utilitaires (`panel`, `data-table`, `range`, `tnum`, `link-underline`), règles de révélation, `prefers-reduced-motion` et impression.
- `tests/` : tests unitaires du payload, du moteur et des calculs dérivés.
- `public/` : `data.json`, `assets/` (28 fichiers), `mark.svg`.
