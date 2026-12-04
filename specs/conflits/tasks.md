# Tâches — conflits de réservation

- [x] Relire le modèle, le contrôleur HTTP et les tests pour séparer validation du corps, recherche d’espace et règles métier.
- [x] Recenser les ambiguïtés de capacité, statut des réservations et bornes temporelles.
- [x] Trancher dans `spec.md` la distinction entre `400`/`404` HTTP et refus métier `409`.
- [x] Ajouter des tests unitaires du domaine pour les règles de conflits et leurs frontières ; vérifier qu’ils échouent sur l’implémentation initiale.
- [x] Implémenter `verifierDemande` selon la spec, avec un message pour chaque refus.
- [x] Vérifier les tests unitaires et Atelier 3, le type-check et l’intégration `POST /reservations`.
