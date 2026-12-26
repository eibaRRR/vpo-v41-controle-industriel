# Entraînement individuel

**Pourquoi préciser la fréquence des défauts ?**  
Le coût vaut π × FNR × C_FN + (1 − π) × FPR × C_FP. Pour B à P95, les 56 défauts manqués sur 100 et les 2 alertes sur 100 normales donnent, au rapport 20, 0,01 × 0,56 × 20 + 0,99 × 0,02 = 0,1318 par image. À 10 %, on obtient 0,10 × 0,56 × 20 + 0,90 × 0,02 = 1,138. La composition officielle à 50 % sert à estimer les deux taux.

**Comment modifier le système sans contaminer le test ?**  
Changer le rapport dans la démonstration et recalculer le coût à taux fixes. Pour changer le seuil, lire les quatre politiques annoncées. Tout autre choix après le test est exploratoire.

**Pourquoi la banque ne contient-elle aucune anomalie ?**  
L’objectif est d’apprendre les variations normales. Les défauts réels et leurs masques restent réservés à l’évaluation. La copie artificielle vérifie l’algorithme et ne fixe aucun paramètre.

**Pourquoi B peut-il échouer malgré une forte précision ?**  
Il détecte 44 défauts et produit 2 alertes injustifiées. Sa précision est 44/46 sur ce test équilibré, son rappel seulement 44/100. À 1 % de prévalence, la précision projetée serait 0,0044/(0,0044 + 0,0198), soit environ 18 %.

**Quel est le rôle de la normalisation L2 ?**  
Elle ramène chaque vecteur local à une norme unitaire. La distance euclidienne entre deux vecteurs unitaires vaut la racine de deux moins deux fois leur produit scalaire. La recherche peut donc employer une multiplication matricielle.

**Pourquoi ne pas retenir automatiquement la meilleure AUROC ?**  
Le classement moyen ne fixe pas le coût à un seuil donné. À 1 % et à coûts égaux, la moyenne à P95 est plus chère malgré son AUROC plus élevée.

**Que représente le budget de 15 % ?**  
C’est un plafond de contrôles par lot. Le prix de chaque contrôle s’ajoute aux erreurs restantes. La simulation pose une correction parfaite et ignore le temps d’attente.

**Que vérifier sur une nouvelle entrée ?**  
Vérifier les dimensions, le type RVB et le contexte d’éclairage. Comparer chaque score à son propre P95. Une alerte n’identifie ni la cause ni la position du défaut.

**Exercice sans notes.** Retrouver 0,445 avec FPR = 5 %, FNR = 20 %, π = 10 % et rapport 20. Expliquer ensuite pourquoi un seul FP de plus change le coût de 9,9 pour 1 000 à π = 1 %. Répéter la démonstration avant l’oral.
