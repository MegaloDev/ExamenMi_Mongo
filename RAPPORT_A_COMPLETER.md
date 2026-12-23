# Rapport — Gestion de tickets

> Compléter avec votre nom, captures réelles, résultats de tests et hypothèses. Ne pas remettre ce modèle sans vérification.

## 1. Modèle documentaire
Collections : `users`, `projects`, `tickets`, `comments`, `password_reset_tokens`.
Insérer ici un exemple BSON complet de chaque collection.

## 2. Imbriquer ou référencer
- Projet/membres : membres imbriqués sous forme de tableau borné de `{userId, role}` ; les informations de profil restent dans `users`.
- Ticket/projet : référence `projectId`, car le projet est interrogé et modifié indépendamment.
- Ticket/assignés : références ObjectId dans `assignees`, car les utilisateurs sont des entités autonomes.
- Ticket/commentaires : collection séparée `comments` référencée par `ticketId`, car le nombre de commentaires peut croître.
- Utilisateur/tokens : collection `password_reset_tokens` référencée par `userId`, avec expiration TTL.

## 3. Validations et données
Joindre les sorties réelles de `01_creation.js` (quatre refus code 121) et les comptages de `02_donnees.js`.

## 4. Règles de gestion
Documenter et tester les six refus imposés dans le sujet : membre ajoutant un membre, assignation d'un hors-projet, création dans projet archivé, suppression du ticket d'autrui, modification du commentaire d'autrui, suppression du projet par un administrateur.

## 5. Tableau de bord
Ajouter captures et sorties des pipelines D1 à D6.

## 6. Performances et administration
Ajouter `explain("executionStats")` avant/après index, preuve de recherche texte, TTL, utilisateurs MongoDB, sauvegarde/restauration et test d'injection.

## 7. Hypothèses et limites
Expliquer les choix et les tests réellement exécutés.
