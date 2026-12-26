# Deck de soutenance V41

Présentation de 10 slides (React 19, Motion, Tailwind CSS 4, Vite 6) sur le
contrôle industriel VisA candle : coût des erreurs, protocole gelé, architecture,
pilote, métriques, coûts, revue humaine, cas d’erreur, vitesse et limites.

Les tableaux, graphiques et principaux chiffres sont dérivés de `public/data.json`,
gelé depuis `results/` et `docs/`. Quelques repères rédactionnels restent écrits
en dur dans les slides et sont contrôlés par les tests.

## Commandes

```bash
npm install
npm run dev        # http://127.0.0.1:4179
npm run build      # dist/
npm run preview    # http://127.0.0.1:4180 (sert dist/)
npm test           # 22 tests Node (données, seuils, coûts, notes, coquille, typographie)
npm run export:pptx  # V41_soutenance.pptx (serveur preview requis)
```

## Navigation

| Touche | Action |
| --- | --- |
| `←` / `→` / `Espace` / `PageUp` / `PageDown` / `↑` / `↓` | Slide précédente / suivante |
| `Début` / `Fin` | Première / dernière slide |
| `O` ou `G` | Vue d’ensemble des 10 slides |
| `N` | Notes orales de la slide courante |
| `?` ou `H` | Aide des raccourcis |
| `F` | Plein écran |
| `P` | Impression / export PDF |
| `Échap` | Fermer panneau ou dialogue |

L’URL suit la slide courante (`#slide-1` … `#slide-10`). Le canvas est fixe
(1280 × 720) et mis à l’échelle de la fenêtre. Avec `prefers-reduced-motion:
reduce`, les slides s’affichent directement à l’état final. Les panneaux
(vue d’ensemble, notes, aide) sont exclusifs ; le focus entre dans le panneau
ouvert puis revient au bouton d’origine à la fermeture, et les deux dialogues
modaux piègent la tabulation.

## Exports

- **PDF** : `P` dans le navigateur, ou impression Chromium avec
  `preferCSSPageSize: true` et `printBackground: true` → 10 pages 16:9
  (960 × 540 pt, soit 1280 × 720 px à 96 ppp). Le PDF fourni est
  `V41_soutenance.pdf` (l’ancien support `../slides.pdf` est conservé tel quel).
- **PPTX** : `scripts/export-pptx.mjs` capture chaque slide en 2560 × 1440
  (Chromium en mouvement réduit) et assemble un 16:9 avec les notes orales.
  Requiert `npm run preview` dans un autre terminal ; Playwright est résolu
  localement puis dans l’installation globale.

## Structure

```
public/data.json, public/assets/   payload gelé + 28 images (10 images de cas, 8 masques, 5 paires du pilote × 2)
public/mark.svg                    marque V41
src/lib/showcase.js                dérivations pures (P95, coûts, revue, courbes, timing, gel, cas)
src/lib/data.js, format.js, assets.js
src/components/ui.jsx              SlideShell (en-tête 74 px, contenu 534 px, pied 12 px), primitives, barre « À retenir »
src/components/diagrams.jsx        architecture en 5 étapes, zone de revue, anneau pilote
src/components/charts.jsx          courbes ROC / PR, graphique du pilote (paires avant / après)
src/slides/Slide01..10.jsx         les 10 slides
src/slides/notes.js                notes orales (10)
src/App.jsx                        coquille, clavier, vue d’ensemble, notes, impression
tests/deck.test.mjs                22 tests Node
scripts/export-pptx.mjs            export PowerPoint
```

## Sources des chiffres

`results/metrics_by_threshold.csv`, `results/cost_scenarios.csv`,
`results/human_zone.csv`, `results/errors.csv`, `results/cases.csv`,
`results/timing.csv`, `results/resources.csv`, `results/pilot.csv`,
`docs/REVIEW_FINAL.md`. Les masques de localisation viennent de VisA et ne sont
ouverts qu’après l’évaluation ; les causes commentées restent des hypothèses.
