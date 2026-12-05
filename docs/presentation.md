# Préparer la présentation individuelle du V41

## Expliquer la question métier

Sur une ligne de contrôle, un défaut manqué et une fausse alerte ont des coûts différents. Le coût par pièce dépend aussi de la fréquence des défauts. Si les pièces défectueuses sont rares, il y a beaucoup de pièces normales sur lesquelles une fausse alerte peut se produire. Quand les défauts deviennent plus fréquents, les défauts manqués pèsent davantage dans le coût moyen, à taux d’erreur inchangés.

> Coût moyen par pièce = p × taux de défauts manqués × coût d’un défaut manqué + (1 − p) × taux de fausses alertes × coût d’une fausse alerte.

Ici, *p* est la fréquence attendue d’images contenant au moins un défaut. On décide sur l’image entière, qui montre souvent quatre bougies. Le taux de défauts manqués se calcule parmi les images défectueuses et le taux de fausses alertes parmi les images normales. On peut appliquer plusieurs fréquences métier aux mêmes taux mesurés sur le test officiel.

## Expliquer les choix du notebook

- **Les scores.** Le premier résume les couleurs de l’image entière. Le second regarde les couleurs par région et retient les quatre régions qui s’écartent le plus de la référence. Cette référence est calculée sur les normales d’apprentissage.
- **Les seuils.** On les règle avec les normales de validation et on les fige avant d’ouvrir le test. Une pièce déclenche une alerte si son score atteint ou dépasse le seuil. Le test officiel complet sert ensuite à mesurer les erreurs et à comparer les coûts dans les six scénarios.
- **L’ablation.** Dans le score local, on remplace la moyenne des quatre écarts les plus élevés par la moyenne des seize écarts. Les régions, les références et la règle de calibration restent les mêmes. La comparaison mesure l’effet de cette seule modification.
- **Le résultat à expliquer.** Au P95, le score local trouve 2 défauts sur 100 et fait 3 fausses alertes sur 100 normales. Examiner `anomaly-011` dans le notebook. La marque est près du bord de la bougie et le score 0,2500 reste sous le seuil 0,2540.

## S’entraîner au contrôle

1. **Modifier une prévalence.** Pour un exemple fictif, prendre 20 % de défauts manqués, 5 % de fausses alertes, un coût de 10 par défaut manqué et un coût de 1 par fausse alerte. À 1 % de prévalence, le coût moyen est de 0,0695 par pièce. Remplacer 1 % par 10 % dans la formule et retrouver 0,245 par pièce. Garder les seuils, les taux et les coûts unitaires identiques pour isoler l’effet de la prévalence.
2. **Interpréter une image nouvelle.** Dans la cellule « Essai sur une autre image », remplacer le chemin par une image de son choix. Relever les deux scores et les comparer chacun au seuil P95 de sa méthode. Si une annotation est disponible, la consulter ensuite pour qualifier une éventuelle erreur.

*Consignes de référence dans le catalogue du groupe 2, pages 1 à 3 et 18.*
