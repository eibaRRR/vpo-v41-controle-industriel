## 14 décembre 2026 — Phase 0
Avant tout code, list_agent_models confirme BG/gpt-6.2-sol (implémentation) et BG/gpt-6.3-astra (audit indépendant). Exécution à confirmer. Pilotage et acceptation réservés au responsable.
Les deux agents ont échoué avant exécution, HTTP 400 unreadable_encrypted_agent_task. Repli séquentiel prescrit, aucun visa externe.
1. Données et pilote validés en repli. Les chemins et étiquettes du CSV servent au manifeste uniquement. Archive extraite sans décodage du test. Les fonctions fit et predict du pilote reçoivent seulement des normales du lot de développement ou leurs copies.
2. Visa d’implémentation local, banque et 180 scores par méthode disponibles.
3. Visa de revue locale, quantiles pandas concordants avec NumPy à 1e-10, SHA-256 6d633ece7ff0ca5d361afd98118550a2cc554504832c46401f052500094b7053. Aucun test scoré. Aucun agent externe ne signe ces visas.
4. Trois tests unitaires réussis. Revue des appels, contrôle du gel avant tout audit des pixels du test, aucune lecture des masques. Feu vert pour une évaluation.
5. Test unique puis contre-calcul distinct réussi sur 200 prédictions. Limite des paires proches décrite dans REVIEW_FINAL.md.
6. Dix images commentées avec annotations, ensemble des erreurs archivé et visualisé.
7. Notebook exécuté avec banque et dans un second dossier sans données ni poids. PDF local pour le dépôt autonome, onze pages inspectées. Entretien oral réel non réalisé.
8. Acceptation technique par le responsable en mode de repli. Archive construite par liste explicite et contrôlée par src/package.py. Pas de certification externe.
