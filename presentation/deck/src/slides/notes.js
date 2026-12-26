// Speaker notes for the defence. Each note sticks to figures archived in
// results/ or docs/; no invented numbers, no promises beyond the frozen test.
export const NOTES = [
  {
    title: 'Le coût des erreurs de contrôle',
    text: "Montrer les quatre bougies : deux fausses alertes (0811 : 0,5023 ; 0488 : 0,5777) et deux défauts manqués (000 : 0,3357 ; 007 : 0,4777) au seuil B_local P95. Une image correspond à une seule décision, même si plusieurs bougies sont visibles. Annoncer la thèse : à taux d’erreur fixés, le coût dépend de la prévalence et du rapport de coûts. Sources : results/cases.csv, VisA (Amazon Science, CC BY 4.0).",
  },
  {
    title: 'Toutes les erreurs ne coûtent pas pareil',
    text: "E = π × FNR × r + (1 − π) × FPR, puis × 1 000 pour lire le coût pour 1 000 inspections. À 1 %, il n’y a que 10 défauts sur 1 000 : le FNR porte sur ces 10 images, le FPR sur les 990 pièces saines. Exemple B_local P95 : 0,1318 par image à 1 % / ×20 (131,8 pour 1 000) et 1,138 à 10 % (1 138). Le défaut manqué pèse 85,0 % puis 98,4 % de la facture. La prévalence reste une hypothèse ; les taux viennent du test équilibré 100/100.",
  },
  {
    title: '1 100 images, un protocole gelé',
    text: "900 normales officielles : tirage PCG64(42) de 180 en validation, 720 pour les banques. Échange préventif 0130 → apprentissage / 0929 → validation avant le gel. Gel SHA-256 à 12:18:34 UTC, évaluation unique à 12:20:31 UTC (5 échauffements, un passage sur 200 images). Après gel : 1 177 paires pHash candidates, 582 inter-lots, 2 paires à RMSE < 6 (0470/0469 et 0171/0172), documentées sans exclusion. 0172 et 0469 ont une normale très similaire en apprentissage / validation : la portée des conclusions en est réduite.",
  },
  {
    title: 'Deux représentations, un même verdict',
    text: "A : trois histogrammes RVB de 16 classes + quatre statistiques de voisinage = 52 valeurs, distance euclidienne minimale aux 720 vecteurs. B : ResNet-18 IMAGENET1K_V1 figé jusqu’à layer2, carte 28×28×128, avg_pool 3×3, normalisation L2, 12 sites par image tirés par PCG64(42) → 8 640 vecteurs ; chaque requête compare ses 784 sites. B_local = moyenne des 5 plus grandes distances ; B_mean = moyenne des 784 distances, à réseau et voisins identiques (ablation).",
  },
  {
    title: 'Une tache de 16 pixels change tout',
    text: "Cinq normales d’apprentissage (la plus sombre, la plus claire, trois médianes), banque réduite de 32 autres références (les cinq originaux en sont exclus), tache 16×16 px à x=107, y=100, couleur (22, 18, 15). Sur Normal_0714 : B_local 0,4196 → 0,8591 (×2,05), B_mean 0,2444 → 0,2578, A 0,0639 → 0,0637. Les cinq copies montent entre 0,847 et 0,860 pour B_local ; A reste entre 0,021 et 0,097. Le pilote vérifie l’implémentation : il ne mesure aucune performance sur défaut réel et ne fixe aucun paramètre.",
  },
  {
    title: 'B_mean classe mieux, B_local alerte moins',
    text: "P95 = 95e percentile des scores des 180 normales de validation, alerte si score > seuil (strict). AUROC / AP : A 0,8078 / 0,8217 ; B_local 0,8489 / 0,8590 ; B_mean 0,9308 / 0,9253. À P95 : A 40 TP, 7 FP, 60 FN ; B_local 44 TP, 2 FP, 56 FN ; B_mean 77 TP, 8 FP, 23 FN. Pour B_local, passer de P97,5 à P95 gagne 7 détections (37 → 44) sans fausse alerte supplémentaire (2 → 2). L’AUROC ne fixe pas le coût à seuil donné.",
  },
  {
    title: 'B_local ou B_mean : cela dépend du scénario',
    text: "12 politiques (3 méthodes × 4 seuils) × 6 scénarios (π = 1 % ou 10 %, ×1, ×5, ×20) = 72 coûts. B_local gagne 3 scénarios (P99 à 1 %/×1 et ×5, P95 à 10 %/×1), B_mean 3 (P95 à 1 %/×20, P95 à 10 %/×5, P90 à 10 %/×20), A 0. À 10 %/×20 : B_mean P95 coûte 532 contre 1 138 pour B_local P95, soit −53 %. Le classement s’inverse selon π et r : un déploiement exige de mesurer ces coûts.",
  },
  {
    title: '30 places de revue, 15\u00A0% du lot',
    text: "Zone B_local [P90, P99] : les scores les plus élevés passent en revue d’abord dans la limite de 15 % du lot (30 places sur 200) ; les autres suivent P95. Sur le test 200 images : 30 places utilisées, il reste 1 FP et 47 FN. Sur les mélanges simulés : 4,27 % du lot contrôlé à 1 %, 6,70 % à 10 % (427 et 670 contrôles pour 10 000 images). 23 combinaisons favorables sur 27 ; les 4 perdantes sont toutes à 0,50 par contrôle. À 0,20 : 131,8 → 106,44 et 1 138 → 902,4 pour 1 000. Limite : inspecteur parfait supposé.",
  },
  {
    title: 'Ce que le score rate : dix erreurs relues',
    text: "683 erreurs archivées sur 121 images distinctes, toutes politiques et seuils confondus. Les 10 premières erreurs B_local P95 : 2 fausses alertes (0811 : 0,5023 ; 0488 : 0,5777) et 8 défauts manqués. Anomaly_000 : marque discrète, 0,095 % de la surface. Anomaly_007 : score 0,4777 contre seuil P95 0,4803, soit 0,0026 sous le seuil. Les masques VisA officiels ne sont ouverts qu’après l’évaluation ; les causes restent des hypothèses.",
  },
  {
    title: '7,6× plus lent, un gain à confirmer',
    text: "Chaîne A : 2,444 ms (extraction 2,336 + score 0,107) ; chaîne B : 18,461 ms (extraction 12,497 + score et ablation 5,964) ; rapport ×7,56. P90 : 3,064 ms contre 24,1 ms. RSS après évaluation : 496 164 864 octets (473,2 Mio) ; RAM 31,6 Gio ; banques A 149 760 o (146,3 Kio) et B 4 423 680 o (4,22 Mio), ×29,5. Limites : test 50/50 non transposable, revue idéalisée, ResNet-18 préentraîné ImageNet, paires proches, causes hypothétiques, Codex a produit code et supports, contre-calcul par le même auteur. Terminer sur les trois décisions et la phrase : le seuil est une décision économique, pas seulement statistique.",
  },
];
