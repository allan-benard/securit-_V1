# Backend — API Express

En construction, étape par étape (voir le plan dans [../DOCUMENTATION.md](../DOCUMENTATION.md)).
Les fichiers encore vides contiennent en commentaire leur rôle et ce qu'il faudra y écrire.

## Lancer l'API (développement)

Tous les secrets sont dans **un seul fichier `.env` à la racine du projet**, lu par Docker et par l'API.

```bash
cp .env.example .env              # à la racine, puis remplir chaque valeur vide :
                                  #   openssl rand -hex 32
# MongoDB seul, ouvert sur 127.0.0.1 pour l'API lancée hors Docker :
sudo docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mongo
cd backend
npm install
npm run seed                      # importe les challenges (flags hachés)
npm run create-admin              # crée le compte admin (ADMIN_* dans .env)
npm run dev                       # http://127.0.0.1:4000/api/health → {"status":"ok","database":"up"}
npm test                          # tests unitaires (pas besoin de MongoDB ni du .env)
```

En production, l'API tourne dans Docker derrière Nginx (`sudo docker compose up -d --build` à la racine, puis https://localhost/api/health) : elle n'est alors joignable que par Nginx, et MongoDB que par l'API.

L'API refuse de démarrer si un secret manque (ou fait moins de 32 caractères) ou si MongoDB est injoignable.

### Base de données
- `db/init-mongo.js` est lancé **une seule fois**, à la création de la base. Il crée le compte `ctf_app`, qui n'a que la lecture et l'écriture sur la base `ctf` (moindre privilège). Le compte `root` ne sert qu'à Docker, jamais à l'API.
- Après des tests manuels, `db/clean-test-data.js` supprime les comptes et équipes dont le nom commence par `t_` et tout ce qu'ils ont créé (commande en tête du fichier).
- `npm run seed` importe les 24 challenges de démo (`db/demo-challenges.json`) et ceux du dossier `challenges/`. Les flags sont stockés **hachés en HMAC-SHA-256** avec `FLAG_SECRET` : si cette clé change, relancer `npm run seed`.
- Pour repartir d'une base vide (et relancer `init-mongo.js`) : `sudo docker compose down -v`. **Attention : efface toutes les données.**
- Pour passer à MongoDB Atlas plus tard : remplir `MONGO_URI` dans `.env` (avec TLS, et la liste d'IP autorisées configurée sur Atlas).

## Journal de sécurité

Chaque événement de sécurité est une ligne JSON dans la console de l'API (et dans `LOG_FILE` si défini). Exemples de recherches :

```bash
npm run dev 2>&1 | grep '"level":"alert"'          # verrouillages de compte, limites atteintes
npm run dev 2>&1 | grep '"auth.login.failure"'     # connexions ratées
sudo docker compose logs backend | grep alert      # en Docker (étape 9)
```

## Authentification

C'est le code du TP2, adapté pour répondre en JSON. Si le code de ton collègue diffère, le comparer avec ces fichiers :

| Fichier | Contenu |
|---|---|
| `src/controllers/auth.controller.js` | register, login, logout, me |
| `src/services/password.service.js` | Argon2id + hash factice |
| `src/utils/validation.js` | règles des formulaires |
| `src/config/session.js` | cookie et sessions dans MongoDB |
| `src/config/roles.js` + `src/middleware/auth.js` | RBAC (accesscontrol) : `allowIfLoggedin`, `grantAccess` ; `checkLoggedin` (même 401, sans ligne de log) pour `GET /api/auth/me`, appelé à chaque visite |

> `sanitizeFilter` neutralise **tous** les opérateurs MongoDB (`$ne`, `$in`…) venant d'un objet. Pour un opérateur voulu dans le code, utiliser `mongoose.trusted({ $in: [...] })`.

## Ranger le code du TP2
Le code du TP2 se range directement dans cette structure :

| Fichier du TP2 | Nouvelle place |
|---|---|
| `app.js` | `src/app.js` (middlewares) + `src/server.js` (démarrage) + `src/routes/` + `src/controllers/` |
| `config/db.js` | `src/config/db.js` |
| `roles.js` | `src/config/roles.js` |
| `models/User.js` | `src/models/User.js` |
| `middleware/auth.js` | `src/middleware/auth.js` |
| `utils/password.js` | `src/services/password.service.js` |
| `utils/validation.js` | `src/utils/validation.js` |
| `scripts/createAdmin.js` | `scripts/createAdmin.js` |
| `views/*.ejs` | supprimés : c'est le front React qui affiche les pages, l'API renvoie du JSON |

```
backend/
├── src/
│   ├── server.js          Démarrage
│   ├── app.js             Express + middlewares + routes
│   ├── config/            env, db, session, roles (RBAC)
│   ├── models/            User, Team, Challenge, Solve, HintUnlock
│   ├── routes/            Une route par ressource (/api/auth, /api/challenges…)
│   ├── controllers/       Logique de chaque route
│   ├── middleware/        auth, rateLimit, errorHandler
│   ├── services/          password (Argon2id), flag (HMAC), score
│   └── utils/             validation, logger
├── scripts/               createAdmin, seedChallenges
├── tests/
│   ├── helpers.js         secrets de test, mini-serveur, capture du journal
│   ├── unit/              npm test : 64 tests sans base de données
│   └── api/               npm run test:api : 48 cas d'abus sur une base jetable (docker-compose.test.yml)
├── db/init-mongo.js     Création du compte MongoDB limité
├── db/demo-challenges.json  24 challenges de démo (flags en clair ici, hachés en base)
└── Dockerfile
```

Le contrat de l'API (routes, données envoyées et reçues) est décrit dans [../docs/API.md](../docs/API.md).
