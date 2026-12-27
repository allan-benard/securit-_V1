# Contrat de l'API

Ce que le back-end renvoie et ce que le front utilise (`frontend/src/api.js`). Toutes les routes sont sous `/api`, renvoient du JSON et utilisent le cookie de session (`HttpOnly`). En cas d'erreur, la réponse est `{ "error": "message lisible" }`, sans détail technique.

Un challenge ressemble à : `{ id, title, category, difficulty, points, solves, firstBlood: { team, at } | null, author, requires, solved, locked, summary }`. Le détail ajoute `description`, `files`, `hintCosts` (les coûts seulement) et `unlockedHints` (les indices déjà payés par l'équipe). `solved` et `locked` dépendent de l'équipe connectée. Un challenge verrouillé ne montre pas son contenu (`summary: null`).

## Authentification — `routes/auth.routes.js`

| Méthode | Route | Corps envoyé | Réponse | Erreurs |
|---|---|---|---|---|
| POST | `/api/auth/register` | `{ username, email, password, confirm, teamMode, teamName?, inviteCode? }` | `201 { ok: true }` | 400 validation, 409 déjà utilisé, 429 |
| POST | `/api/auth/login` | `{ username, password, remember }` | `200 { ok: true }` + cookie | 401 message générique, 429 |
| POST | `/api/auth/logout` | — | `204` | — |
| GET | `/api/auth/me` | — | `200 { username, email, role, team }` (`team` = nom ou `null`) | 401 |

## Challenges — `routes/challenges.routes.js` ✅

| Méthode | Route | Corps envoyé | Réponse | Erreurs |
|---|---|---|---|---|
| GET | `/api/challenges` | — | `200` liste : `id, title, category, difficulty, points, solves, firstBlood, author, requires, solved, locked, summary` | — |
| GET | `/api/challenges/:id` | — | `200` idem + `description, files, hintCosts`, et `unlockedHints` si l'équipe en a payé | 404 |
| POST | `/api/challenges/:id/submit` | `{ flag }` | `200 { correct: true, points }`, `{ correct: true, alreadySolved: true, points: 0 }` ou `{ correct: false }` | 400 format, 401, 403 sans équipe ou verrouillé, 404 |
| POST | `/api/challenges/:id/hints/:n` | — | `200 { index, text, cost }` | 401, 403, 404 |

Un challenge verrouillé (`locked: true`) n'envoie ni résumé, ni description, ni fichiers, ni indices. `firstBlood` vaut `{ team, at }` (date), ou `null`.

## Scoreboard — `routes/scoreboard.routes.js` ✅ (public)

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/api/scoreboard/teams` | `200 [{ name, score, solved, lastSolve }]` triées par score |
| GET | `/api/scoreboard/players` | `200 [{ name, team, score, solved, lastSolve }]` (pseudos seulement) |
| GET | `/api/scoreboard/timeline` | `200 [{ team, points: [{ at, score }] }]` pour le top 5 |

Score d'une équipe = points de ses résolutions − coût des indices débloqués. Score d'un joueur = points des flags qu'il a soumis.

## Équipes — `routes/teams.routes.js` ✅ (connecté)

| Méthode | Route | Corps envoyé | Réponse | Erreurs |
|---|---|---|---|---|
| POST | `/api/teams` | `{ name }` | `201 { name, inviteCode }` | 400, 409 nom pris ou déjà dans une équipe |
| POST | `/api/teams/join` | `{ inviteCode }` | `200 { name }` | 404 code invalide, 409 équipe pleine ou déjà dans une équipe |
| GET | `/api/teams/mine` | — | `200 { name, inviteCode, members, score, solved, rank, teams, solves: [{ challenge, title, category, difficulty, points, by, at }] }` | 404 sans équipe |

L'équipe peut aussi être choisie à l'inscription (`teamMode`, `teamName`, `inviteCode` dans `POST /api/auth/register`). Si le choix est invalide, le compte n'est pas créé.

## Administration — `routes/admin.routes.js` (rôle `admin` uniquement)

| Méthode | Route | Rôle |
|---|---|---|
| GET / POST / PUT / DELETE | `/api/admin/challenges[/:id]` | Gérer les challenges (le flag est haché à l'enregistrement) |
| GET | `/api/admin/users` | Lister les utilisateurs |

## Correspondance avec le front

Toutes les pages passent par `frontend/src/api.js`, une fonction par route :

| Fonction (`src/api.js`) | Route | Utilisée par |
|---|---|---|
| `api.me()` | `GET /api/auth/me` (401 = non connecté) | `App.jsx`, au chargement du site |
| `api.login()`, `api.register()`, `api.logout()` | `POST /api/auth/*` | Login, Register, menu du compte |
| `api.getChallenges()`, `api.getChallenge(id)` | `GET /api/challenges[/:id]` | Accueil, Challenges, détail, Dashboard |
| `api.submitFlag(id, flag)` | `POST /api/challenges/:id/submit` | détail (compte à rebours avec `Retry-After` sur 429) |
| `api.unlockHint(id, n)` | `POST /api/challenges/:id/hints/:n` | détail |
| `api.getTeams()`, `api.getPlayers()`, `api.getTimeline()` | `GET /api/scoreboard/*` | Accueil (statistiques), Scoreboard, Dashboard |
| `api.myTeam()`, `api.createTeam()`, `api.joinTeam()` | `/api/teams/*` | Dashboard |

Règles communes (`request()` dans `api.js`) : cookie envoyé automatiquement (`credentials: "same-origin"`, jamais lu par JavaScript), corps toujours en JSON pour les `POST` (exigé par la protection CSRF), toute réponse non 2xx devient une `ApiError { status, message, retryAfter }` dont le message (générique, venant du serveur) est affiché tel quel.
