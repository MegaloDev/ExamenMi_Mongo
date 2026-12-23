# Gestion de tickets — UAZ (L3 Informatique)

Application React + Express + MongoDB. Les scripts MongoDB sont dans `mongo/`.

## Installation et lancement (5 étapes)

1. Vérifier que MongoDB fonctionne, puis créer la base et ses collections :
   ```bash
   mongosh mongo/01_creation.js
   mongosh mongo/02_donnees.js
   ```
2. Installer et configurer le backend :
   ```bash
   cd backend && npm install
   cp .env.example .env
   # Modifier JWT_SECRET et MONGODB_URI dans .env
   npm run dev
   ```
3. Dans un deuxième terminal, lancer le frontend :
   ```bash
   cd frontend && npm install && npm run dev
   ```
4. Ouvrir http://localhost:5173 et créer un compte. L'API est sur http://localhost:5000/api/health.
5. Exécuter ensuite les scripts d'indexation et d'administration après vérification de la base :
   ```bash
   mongosh mongo/04_index.js
   mongosh mongo/05_admin.js
   bash mongo/06_sauvegarde.sh
   ```

## Comptes de démonstration

Le script `02_donnees.js` crée `user1@example.com` à `user7@example.com`. Il place un propriétaire, un administrateur et des membres dans les projets. **Les hashes de mot de passe de démonstration sont des marqueurs à remplacer** : le plus simple est de supprimer ces utilisateurs et de créer des comptes via le formulaire d'inscription, puis d'ajouter les membres par l'API.

## Migration A5

Récupérer le script officiel `examen_taches.js` auprès de l'enseignant, l'exécuter d'abord, puis exécuter `mongosh mongo/03_migration.js`. Ce script vérifie la présence exacte des 16 tâches et refuse de renommer `taches` si le compte n'est pas égal à 16.

## API principale

- `POST /api/auth/register`, `/login`, `/forgot-password`, `/reset-password`
- `GET /api/projects`, `POST /api/projects`, `GET/PUT/DELETE /api/projects/:id`
- `POST /api/projects/:id/members`, `DELETE /api/projects/:id/members/:userId`
- `GET /api/tickets/project/:projectId`, `POST /api/tickets`, `PUT/DELETE /api/tickets/:id`
- `GET/POST /api/comments`, `GET /api/comments/ticket/:ticketId`
- `GET /api/dashboard`, `GET /api/dashboard/project/:id`

## Limites à vérifier avant dépôt

- Les scripts de données contiennent des marqueurs de hashes : créer des comptes de test par l'interface avant de faire la démonstration.
- Le script crée une vue `users_public` sans `passwordHash` et un rôle de lecture limité aux collections nécessaires au tableau de bord.
- La suppression de projet utilise une transaction : MongoDB doit fonctionner en replica set pour l'exécuter. En standalone, la transaction échoue.
- Le frontend est volontairement sobre. Les écrans profil et gestion avancée des rôles peuvent être complétés ; les contrôles de sécurité côté API doivent être testés avec curl/Postman.
- L'archive de sauvegarde est produite par `06_sauvegarde.sh`; vérifier les nombres de documents dans les deux bases.

## Tests rapides

```bash
curl http://localhost:5000/api/health
curl -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"x@example.com","password":{"$ne":""}}'
```
La deuxième requête doit être refusée avec HTTP 400 : le mot de passe doit être une chaîne.
# GESTION-DE-TICKETS
