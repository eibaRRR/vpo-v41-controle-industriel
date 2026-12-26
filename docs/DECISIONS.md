# Registre des décisions avant évaluation

**14 décembre 2026.** Projet individuel de Maaroufi Rabie. La simulation humaine complète la mission. Les pages 6 et 18 imposent la validation normale et le test intégral. Le tirage PCG64 de 180 indices sans remise sur 900 a précédé les essais. Parmi les empreintes perceptuelles (63 coefficients DCT hors composante continue, seuil médian, distance de Hamming ≤ 4), deux paires ont aussi une erreur quadratique moyenne sous racine inférieure à 6 niveaux de gris sur 128 × 128. Par prudence, 0130 rejoint 0129 en apprentissage et 0929 rejoint 0928 en validation. Voir initial_pairs et near_dev. Cette règle empirique ne garantit pas la détection de tout recadrage. Le contrôle du test est différé après gel. Les copies du pilote restent en mémoire.

**Pilote.** Les images 0714 et 0993 encadrent les luminosités, ce qui éprouve la sensibilité des histogrammes. Trois normales médianes complètent le lot. Une tache sombre de 16 pixels est ajoutée sur chaque copie. Avec 32 autres références, B passe de 0,420 à 0,859 sur 0714, A de 0,06394 à 0,06374. Le temps d’extraction de B avoisine 30 ms sur ce pilote. ResNet-18 est donc utilisable sans GPU. Ces essais ne mesurent aucune performance sur défaut réel.

**Ablation.** La moyenne de toutes les distances locales garde exactement les mêmes voisins et la même banque. Une moyenne des représentations avant recherche aurait aussi changé la banque. Ce choix isole la dilution des signaux locaux.

**Coûts.** Un faux rejet définit l’unité. Les rapports 1, 5 et 20 représentent la parité puis deux degrés de gravité. Les hypothèses de 1 % et 10 % opposent une ligne stable à une ligne dégradée. Ce sont des hypothèses pédagogiques. Le plafond de 15 % s’applique à chaque composition simulée. Les répétitions pondèrent les observations et ne créent aucune information nouvelle.

Le fichier frozen_protocol.yaml fait foi pour les conventions, paramètres, seuils et empreintes. Toute modification ultérieure du protocole serait exploratoire.
