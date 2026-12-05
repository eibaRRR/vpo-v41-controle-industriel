# V41 · Contrôle industriel avec coûts d’erreur différents

Ce projet compare des règles de détection sur la catégorie `candle` du corpus VisA. Une fausse alerte déclenche un contrôle inutile. Un défaut manqué laisse passer un produit défectueux. Les deux erreurs sont donc comptées séparément et pondérées selon plusieurs conditions de production.

- [Corpus VisA, protocole 1 classe et attribution](https://github.com/amazon-science/spot-diff)

Environnement de travail utilisé : Python 3.11.9. Les dépendances directes sont fixées dans `requirements.txt`.
