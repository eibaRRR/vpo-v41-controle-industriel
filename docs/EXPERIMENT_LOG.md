# Journal du 14 décembre 2026

Heures UTC issues du système de calcul. Les durées individuelles sont dans timing.csv.

|Étape|Entrées et paramètres|Trace|
|---|---|---|
|Acquisition|Archive Amazon, CSV via jsDelivr après expiration du délai GitHub brut|data_sources.txt|
|Répartition|Graine 42, 180 normales réservées, échange préventif 0130/0929|splits_manifest.csv, initial_pairs.csv et near_dev.csv|
|Pilote|32 références, cinq normales et copies tachées|pilot.csv, pilote.png|
|Calibration|720 normales, 12 régions par image, validation normale uniquement|validation.csv|
|Gel à 12 h 18 min 34 s|A, B et moyenne, P90 à P99|configs/frozen_protocol.yaml et fichier .sha256|
|Évaluation à 12 h 20 min 31 s|Un seul passage sur les 200 images officielles, après cinq échauffements|resources.csv, predictions_test.csv, timing.csv|
|Relecture|Trois gravités, deux fréquences et simulation complémentaire|cost_scenarios.csv, human_zone.csv et tests/audit.py|
|Analyse|Ordre officiel, seuil B P95 et masques réels après test|cases.csv, errors.csv et figures|
|Démonstration|Autre copie, point à x = 61, seuils inchangés|Dernière sortie du notebook|

Le premier appel de contrôle a précédé la fin de l’écriture des prédictions et n’a lu aucun résultat. Le contrôle a ensuite réussi sur les fichiers complets. Aucune réévaluation des images de test. Aucune analyse exploratoire ne remplace les paramètres gelés.
