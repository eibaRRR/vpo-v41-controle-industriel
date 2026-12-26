# Revue de conformité

Le 14 décembre 2026, la passe de contrôle a été menée par le même assistant en repli, avec un programme de contre-calcul séparé. Elle ne constitue pas une expertise humaine indépendante.

## Avant le test

- Le manifeste provient de 1cls.csv. Les 900 références officielles sont normales. Le script de préparation copie les fichiers du test mais ne les décode pas pour les essais. Seuls les chemins officiels et les métadonnées de répartition sont nécessaires avant le gel.
- Le pilote écarte ses cinq originaux de sa petite banque. Les images modifiées ne sont jamais enregistrées dans les ensembles. La banque finale utilise les 720 normales. Les moyennes ImageNet sont constantes, sans estimation sur le test.
- Les douze quantiles sont vérifiés par pandas à la création du gel. Le fichier SHA-256 protège le YAML et celui-ci référence le code de calibration. Les tests contrôlent le budget, les bornes de la zone et l’exemple à 0,445.

## Après le gel

Le test a commencé à 12 h 20 min 31 s UTC après le gel de 12 h 18 min 34 s UTC. Les 1 100 SHA-256 sont distincts. Sur 1 177 paires candidates perceptuelles, 582 traversent des lots. Seules deux paires inter-lots ont aussi une RMSE inférieure à 6, 0171/0172 et 0470/0469. Les images de test 0172 et 0469 ont une normale très similaire respectivement en apprentissage et en validation. Les deux anomalies 015 et 016 sont également proches mais toutes deux dans le test. Aucune preuve de dérivation directe. La dépendance potentielle réduit la portée des conclusions. Le test reste inchangé.

Le programme tests/audit.py relit le CSV officiel et les prédictions sans importer les modules du projet. Les quantiles utilisent statistics.quantiles, l’AUROC compare les paires et l’AP somme les précisions aux rangs positifs. La simulation indépendante traite les poids comme des effectifs et débite le quota dans l’ordre des scores. Les 12 matrices, 72 coûts et 27 lignes de revue concordent. La précision du test ne se transpose pas directement aux prévalences simulées.

Les dix premières erreurs B P95 ont été examinées avec leurs images et les annotations. Les 683 erreurs de politique concernent 121 images distinctes. Les trois planches et le fichier errors.csv permettent de les retrouver. L’interprétation des causes reste hypothétique.

Le notebook a été exécuté avec une nouvelle copie synthétique. Les onze pages du PDF ont été rendues et inspectées. Les questions de soutenance et la démonstration sont préparées. La maîtrise orale de l’étudiant reste à vérifier en personne.
