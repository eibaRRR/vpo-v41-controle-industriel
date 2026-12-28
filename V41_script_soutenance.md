# V41 · Script de soutenance

**Durée visée :** 6 à 7 minutes · 8 diapositives  
**Règle :** une idée par diapositive, les nombres à l’écran suffisent.

---

## Diapositive 1 · Ouverture
### Toutes les erreurs ne coûtent pas pareil.

Je montre d’abord une photo de bougies : il faut décider si le lot est conforme ou non. Le vrai problème, c’est que toutes les erreurs ne coûtent pas pareil. Laisser passer un défaut est grave, alors qu’une fausse alerte coûte moins cher, mais s’additionne vite. J’ai donc comparé trois façons de noter les images et quatre seuils, tous choisis avant de regarder le test. Mon message tient en une phrase : aucune méthode ne gagne partout, tout dépend du prix du défaut manqué et de sa fréquence. Je commence par poser le problème du coût.

---

## Diapositive 2 · Problématique
### Quand les défauts sont rares, les fausses alertes pèsent lourd.

Je commence par le problème. Sur cent bougies, une seule est défectueuse et quatre-vingt-dix-neuf sont bonnes. Une petite erreur sur les bonnes bougies remplit donc très vite la liste des fausses alertes. J’écris le coût attendu avec deux morceaux : d’un côté les défauts manqués, multipliés par le rapport de prix r ; de l’autre les fausses alertes. Plus les défauts sont rares, plus le second morceau domine. Ma question est simple : quel couple score et seuil coûte le moins cher ? Avant d’y répondre, je montre comment j’ai figé le protocole.

---

## Diapositive 3 · Protocole gelé
### Je gèle les seuils avant de lire le test.

Le gel est le cœur de ma méthode. D’abord, je sépare les images : une partie pour apprendre, une partie pour régler les seuils, et le reste pour le test. Ensuite, je note chaque image avec les scores A et B, sans jamais regarder le test. Puis je règle quatre seuils sur les images normales de validation uniquement. Je signe les paramètres et les seuils, et je lance le test officiel une seule fois, sans exclure d’image. Un programme indépendant relit ensuite les fichiers de résultats. Cette règle du jeu évite de choisir un seuil qui arrange. Je présente maintenant les deux scores.

---

## Diapositive 4 · Architecture des scores
### Le score A lit l’image entière. Le score B lit ses régions.

Je compare maintenant deux façons de noter une image. Le score A regarde l’image entière : il résume la couleur et la texture, puis cherche l’image normale la plus proche. Le score B regarde par petites régions : un réseau ResNet-18 déjà entraîné ailleurs, et gardé figé, décrit chaque zone. On compare ensuite chaque zone aux zones normales vues pendant l’apprentissage. B_local garde les cinq zones les plus suspectes et fait leur moyenne. B_mean utilise exactement la même banque, mais fait la moyenne de toutes les zones. Aucun réseau n’est entraîné sur mes images. Voyons ce que cela donne sur le test.

---

## Diapositive 5 · Résultats, test officiel
### B_mean classe le mieux. B_local alerte le moins.

Sur le test officiel, B_mean obtient le meilleur classement, B_local suit, puis A. Mais une fois le seuil fixé, l’histoire change. B_mean attrape environ trois défauts sur quatre, avec beaucoup de fausses alertes. B_local n’attrape qu’un défaut sur deux, mais il ne produit que deux fausses alertes. Le meilleur classeur n’est donc pas forcément la meilleure décision. Les courbes du bas montrent pourquoi : B_mean sépare mieux les anomalies, mais son seuil laisse encore passer des images normales. Je passe au critère qui tranche : le coût attendu.

---

## Diapositive 6 · Résultats, coûts
### Changez la prévalence ou le prix : le gagnant change.

Voici le résultat central. Quand les défauts sont rares et peu coûteux, B_local au seuil P99 est le moins cher. A_baseline suit de très près, et B_mean coûte plus du double. En revanche, quand un défaut manqué coûte très cher, B_mean passe nettement devant avec son seuil P90, et B_local comme A coûtent plus du double. L’ablation confirme que c’est la moyenne des zones qui fait la différence, à banque et seuil identiques. Il n’y a donc pas un gagnant universel : tout dépend de la fréquence des défauts et du prix de l’erreur. Je regarde maintenant la revue humaine.

---

## Diapositive 7 · Revue humaine et erreurs
### La revue humaine aide, tant qu’elle reste bon marché.

Je simule maintenant une revue humaine. Les images dont le score tombe dans une zone douteuse sont relues par un humain, dans la limite de quinze pour cent du lot. Avec un relecteur parfait, la revue réduit le coût dans vingt-trois cas sur vingt-sept. Les quatre pertes arrivent quand relire coûte cher : dans ce cas, le coût de la relecture dépasse ce qu’elle rattrape. Je montre aussi deux erreurs typiques de B_local : une fausse alerte juste au-dessus du seuil, et un défaut minuscule passé inaperçu. Le calcul reste très rapide, quelques millisecondes par image. Je termine par la règle de décision.

---

## Diapositive 8 · Décision
### Le prix du défaut dicte la politique.

Je termine par la règle de décision. Si les défauts sont rares et que le défaut manqué coûte peu, je choisis B_local au seuil P99, car il produit très peu de fausses alertes. Si chaque défaut manqué coûte cher, je choisis B_mean au seuil P90 ou P95, car il rattrape beaucoup plus d’anomalies. Je rappelle les limites : le test est équilibré, les coûts sont des hypothèses, quelques paires d’images quasi identiques sont restées dans le test, et le relecteur est supposé parfait. Avant un déploiement, je mesurerais la fréquence réelle des défauts et leur coût sur la ligne, puis je testerais une revue humaine réelle. Merci de votre attention, je réponds à vos questions.
