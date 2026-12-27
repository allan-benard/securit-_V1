# Documentation projet — CTF challenges secure website (Projet 3)

> Notes pour préparer le **rapport** et la **soutenance** (mi-janvier 2027).
> Dernière mise à jour : 27/12/2026 — front React branché sur l'API (étapes 1 à 10 faites), restent les tests.
>
> Autres documents : [README](README.md) (lancer le projet) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Sécurité](docs/SECURITY.md)

---

## 1. Le sujet

**Module** : II.3524 Software Security (ISEP, 2026-2027). Équipe de 5 à 6. Livrables : **démo + rapport + présentation**.

**Projet 3 — CTF challenges secure website.** Deux volets :

| Volet « site sécurisé » | Volet « fonctionnalités » |
|---|---|
| Authentification sécurisée (mots de passe robustes…) | Plusieurs utilisateurs se connectent et résolvent des challenges |
| HTTPS | Affichage des challenges |
| Stockage sécurisé | Zone de dépôt de la solution (flag) |
| Protection des données personnelles | Vérification automatique |
| Bonnes pratiques de conception et d'implémentation | Score selon la difficulté |
| Protection contre les attaques web (ex. limiter le nombre de requêtes par période) | Classement |

Sites de référence donnés par le prof : HackTheBox, crackmes.one, Root-Me, VulnHub, CyberDefenders.
Les catégories de challenges (Web, Crypto, Forensic, Network) sont les mêmes que celles du Projet 2.

---

## 2. Ce que les cours imposent au projet

Analyse des 4 cours et des TP 1 à 6. Chaque exigence du sujet, la notion de cours qui la justifie, et où elle est traitée.

| Exigence | Notion de cours | Où | Statut |
|---|---|---|---|
| Mots de passe robustes | Cours 1-2 « Password security policy » ; TP2 : ≥ 12 caractères, phrases de passe autorisées, **pas** de règle de composition imposée | Back (validation) + front (même règle + indicateur de force) | Back : TP2. Front : fait |
| Stockage des mots de passe | Cours 1-2 hachage + sel ; Cours 3 A04 : Argon2id/bcrypt, jamais SHA-256 seul | Back : Argon2id | Fait au TP2 |
| Pas d'énumération de comptes | Cours 3 A07 ; Software Security « log in error messages need to be generic » | Back (message générique + hash factice pour égaliser le temps) + front | Back : TP2. Front : fait |
| Contrôle d'accès | Cours 1-2 RBAC ; Cours 3 A01 (IDOR, refus par défaut, contrôle côté serveur) | Back : rôles user/admin (accesscontrol) | Fait au TP2 |
| Sessions | Cours 3 A07 : cookie HttpOnly, Secure, SameSite, régénération après login, destruction au logout | Back | Fait (`__Host-sid`, Secure en HTTPS) |
| HTTPS | Cours 3 A04 « prefer TLS 1.3 », vol de cookie sur HTTP | Nginx du conteneur front | Fait (TLS 1.2/1.3) |
| Rate limiting / anti-brute-force | Cours 1-2 « rate limiting, account lockout » ; sujet « limited number of packages per period » | Nginx + `express-rate-limit` + verrouillage de compte | Fait |
| XSS | Cours 3 A05 : encodage en sortie, pas d'`innerHTML`, CSP | Front : React échappe tout, Markdown sans HTML brut, CSP stricte dans Nginx | Fait |
| Injection NoSQL | Cours 3 A05 ; TP2 `mongoose.set('sanitizeFilter', true)` | Back | Fait au TP2 |
| Mauvaise configuration | Cours 3 A02 : pas de stack trace, en-têtes de sécurité | Nginx + `helmet` + erreurs génériques | Fait |
| Composants vulnérables | Cours 3 A03 ; Software Security SCA | `npm audit` en CI (front et back) | 0 vulnérabilité |
| Journalisation | Cours 3 A09 : logger les échecs, jamais les mots de passe ni les flags | Back : journal JSON | Fait |
| Vérification des flags | A06 : le flag ne doit jamais arriver dans le navigateur | Back : HMAC-SHA-256, comparaison en temps constant | Fait |
| Tests de sécurité | Software Security : SAST, DAST, SCA ; TP4 : rapport de test ; Cours 3 : OWASP ZAP | 72 tests unitaires, 48 tests d'API (cas d'abus), 11 tests Playwright, tous en CI ; ZAP et rapport à venir | En cours |
| Données personnelles | Cours 1-2 confidentialité | E-mail jamais affiché, scoreboard en pseudos | Fait |

Les cours 5-6 (buffer overflow, format string, ASLR/NX/canary) concernent le C/C++ : ils ne s'appliquent pas au site, mais peuvent donner des idées de challenges.

---

## 3. Choix de la stack du front

1. Le brief demandait **Next.js 14 + TypeScript + Tailwind + shadcn/ui + Framer Motion**. `npm audit` a montré que la dernière Next.js 14 (plus maintenue) avait **environ 25 failles connues, dont des critiques** (exécution de code à distance, SSRF, contournement du middleware) : c'est exactement la catégorie **A03 — composants vulnérables** du cours. Une première version a donc été faite en Next.js 16.
2. Elle marchait, mais elle était **trop complexe** pour l'équipe, alors que le prof s'intéresse surtout au **back-end et à sa sécurité**.
3. **Version finale : React + Vite, en JavaScript, avec un seul fichier CSS.** Même design, mêmes pages.

**Pourquoi React plutôt que HTML/CSS/JS pur ?** En HTML pur, la barre de navigation, les cartes et le pied de page seraient copiés dans les 7 pages, et la recherche en direct, les filtres et le formulaire de flag demanderaient beaucoup de JavaScript écrit à la main. React règle ça avec des composants réutilisables.

Résultat : 7 dépendances, `npm audit` à **0 vulnérabilité**. Le back-end reste en **Express + MongoDB** comme au TP2 : React et Express vont très bien ensemble.

---

## 4. Brancher le back-end du TP2

Hypothèse : le collègue reprend le TP2 (**Express 5, MongoDB/Mongoose, Argon2id, express-session, accesscontrol**). À confirmer avec lui.

**Ce qui colle déjà**
- Le front applique exactement les règles d'inscription du TP2 : username `^[a-zA-Z0-9._-]{3,30}$`, e-mail, mot de passe de 12 à 128 caractères, confirmation.
- Rôle `user` forcé côté serveur, admin créé par script : le front n'envoie jamais de rôle.
- Message d'erreur générique au login.

**Ce qu'il faudra adapter**
1. **Répondre en JSON** (`res.json`) au lieu de pages EJS (`res.render`). Les routes sont décrites dans [docs/API.md](docs/API.md) ; la logique du TP2 ne change pas.
2. **Même adresse pour le site et l'API** : le Nginx du front transmettra `/api` à Express. Le cookie de session marchera sans configuration CORS.
3. **Login par username**, pas par e-mail (c'est ce que fait le TP2 et ce qu'affiche le front).
4. **« Remember me »** : le cookie du TP2 dure 1 h fixe. Le back devra l'allonger si la case est cochée.
5. **Nouveautés** : équipes, challenges, résolutions et indices (modèles déjà prévus dans `backend/src/models/`).
6. **Durcissement** manquant dans le TP2 : voir la check-list de [docs/SECURITY.md](docs/SECURITY.md).

La correspondance fichier par fichier entre le TP2 et le nouveau dossier est dans [backend/README.md](backend/README.md).

---

## 5. Design

Thème sombre « hacker », sobre pour ressembler à une vraie plateforme (CTFd, HackTheBox).

| Couleur | Hex | Usage | Contraste sur le fond |
|---|---|---|---|
| Fond | `#0a0a0f` | page | — |
| Cartes | `#0f0f1a`, bordure `#1e1e3a` | cartes, panneaux | — |
| Vert néon | `#00ff9d` | bouton principal, succès, résolu | 14,9:1 |
| Cyan | `#06b6d4` | liens, focus clavier | 8,1:1 |
| Rouge / ambre / vert | `#ef4444` / `#f59e0b` / `#22c55e` | Hard / Medium / Easy | 5,2 / 9,2 / 8,7:1 |
| Texte | `#f1f5f9`, secondaire `#94a3b8` | texte | 18,0 / 7,7:1 |

Tous les contrastes passent **WCAG AA** (≥ 4,5:1). Polices : Inter pour le texte, JetBrains Mono pour les flags et le terminal.

**Principes suivis**
- La couleur porte du sens : vert = succès/résolu, rouge/ambre/vert = difficulté. Les catégories se distinguent par une **icône**.
- Un seul moment animé fort par page : le terminal sur l'accueil, le podium sur le scoreboard, la validation du flag sur la page d'un challenge.
- Accessibilité : focus visible, navigation au clavier, lien « Skip to content », animations coupées si le système demande « réduire les animations ».

---

## 6. Résultats des tests du front

**Lighthouse** (version compilée servie par Nginx, profil mobile) :

| Page | Performance | Accessibilité | Bonnes pratiques | SEO |
|---|---|---|---|---|
| Accueil | 94 | 100 | 100 | 100 |
| Challenges | 89 | 100 | 100 | 100 |
| Détail d'un challenge | 94 | 100 | 100 | 100 |
| Scoreboard | 95 | 100 | 100 | 100 |
| Login / Register / Dashboard | 95–100 | 100 | 100 | 63 * |

\* Voulu : `robots.txt` demande de ne pas indexer ces pages.

**Vérifié à la main** : les 7 pages + la 404, recherche et filtres, indices, flag faux / juste / trop d'essais, erreurs des formulaires, mobile 375 px sans défilement horizontal, grand écran 1920 px, clavier, aucune erreur dans la console, aucune violation de la CSP, config Nginx testée en local, `docker compose up` OK.

**Bugs trouvés et corrigés** : page noire au chargement (`window.scrollTo()` renvoie une Promise dans Chrome récent), police bloquée par la CSP (Vite l'intégrait en `data:`), affichage lent de la liste des challenges (animation des cartes retirée), contraste trop faible des badges, bande de statistiques décalée sur grand écran, plus quelques alignements.

---

## 7. Avancement

### ✅ Fait
- Analyse du sujet, des 4 cours, des TP 1 à 6 et du code du TP2.
- Design des 7 pages.
- **Données de démo** : 24 challenges (6 par catégorie : 2 Easy, 2 Medium, 2 Hard, comme au Projet 2), dans `backend/db/demo-challenges.json`, importés en base par `npm run seed`. « Log Hunt » reprend l'analyse d'`auth.log` du TP1. (Les équipes, joueurs et le compte `n0va` fictifs du début ont été supprimés à l'étape 10.)
- **Front React** : 7 pages + 404. Toutes les données passent par `frontend/src/api.js`, qui appelle l'API.
- **Sécurité du front** : CSP stricte, en-têtes Nginx, pas de HTML injecté, conteneur non root et en lecture seule.
- **DevOps** : Dockerfile, `docker-compose.yml`, CI GitHub Actions (lint, build, `npm audit`, build Docker).
- **Squelette** du back-end, des challenges et contrat d'API.

### Écarts par rapport au brief
| Brief | Fait | Raison |
|---|---|---|
| Next.js 14 + TypeScript + Tailwind + shadcn/ui + Framer Motion | React + Vite en JavaScript, un fichier CSS | Failles critiques dans Next 14, puis besoin de simplicité (§3) |
| Login par e-mail | Login par username | Le back-end du TP2 identifie par username |
| Graphique du scoreboard pour équipes et joueurs | Top 5 des équipes seulement | Pas d'historique par joueur |
| Téléchargement des fichiers | Liste des fichiers | Les fichiers seront servis par le back-end |

### Plan du back-end (étape par étape, validée ensemble)
Base de données : **MongoDB dans Docker** (jamais exposée sur Internet ; passer à MongoDB Atlas plus tard = changer `MONGO_URI` + activer TLS et la liste d'IP autorisées).

- [x] **1. Socle du serveur** : Express 5 ; refus de démarrer si un secret manque ou fait moins de 32 caractères ; erreurs génériques en JSON (400, 404, 413, 500) sans trace technique, détails dans les logs serveur ; corps limité à 10 ko ; `X-Powered-By` supprimé ; écoute sur `127.0.0.1` par défaut ; arrêt propre. *Cours : A02, A10.*
- [x] **2. MongoDB dans Docker** : authentification obligatoire ; l'API utilise un compte `ctf_app` limité à la lecture/écriture sur la base `ctf` (le compte root ne sert qu'à Docker) ; port ouvert sur `127.0.0.1` seulement ; données dans un volume ; `sanitizeFilter` contre l'injection NoSQL (`{"$ne": null}` neutralisé) ; mot de passe jamais affiché dans les logs ; un seul `.env` à la racine ; passage à Atlas possible via `MONGO_URI`. *Cours : A01, A02, A05, moindre privilège.*
- [x] **3. Modèles et challenges** : modèles `User` (champs du TP2 + équipe), `Team`, `Challenge`, `Solve`, `HintUnlock`, avec validation stricte (champs inconnus refusés, catégories et difficultés en liste fermée) ; points fixés par la difficulté (impossible de les forcer) ; `passwordHash`, `flagHash`, texte des indices et code d'invitation jamais renvoyés par défaut (`select: false`) ; **flags hachés en HMAC-SHA-256** avec une clé secrète (un SHA-256 simple d'un flag court serait cassable si la base fuitait), comparaison en temps constant ; index unique = une équipe ne marque qu'une fois par challenge ; `npm run seed` importe les 24 challenges de démo (et plus tard le dossier `challenges/`). *Cours : A04, A06, stockage sécurisé.*
- [x] **4. Authentification (code du TP2 porté en API JSON)** : inscription validée côté serveur (12 à 128 caractères, mêmes règles que le front), rôle `user` imposé (un `role` envoyé est ignoré), admin créé uniquement par `npm run create-admin` ; mots de passe en **Argon2id** (paramètres OWASP) ; login avec message générique et hash factice (même temps de réponse, pas d'énumération) ; sessions stockées dans MongoDB, cookie `HttpOnly` + `SameSite=Lax` (+ `Secure` et préfixe `__Host-` en HTTPS), **id régénéré après login** (anti-fixation), session détruite au logout, expiration après 1 h d'inactivité (7 jours avec « remember me ») ; la session ne contient que l'id, le rôle est relu en base à chaque requête ; **RBAC** avec accesscontrol (`/api/admin/users` réservé à l'admin) ; script d'installation d'argon2 refusé (`allowScripts`). *Cours : A01, A04, A07, TP2.*
- [x] **5. API des challenges** : liste et détail publics, sans jamais le hash du flag ni le texte des indices (seulement leur coût) ; un challenge verrouillé ne montre rien de son contenu ; soumission et indices réservés aux joueurs connectés **ayant une équipe** ; l'équipe vient toujours de la session, jamais de la requête (anti-IDOR) ; flag vérifié côté serveur (format, type, HMAC) ; **un seul score par équipe** (index unique) ; un indice n'est payé qu'une fois ; slugs et numéros d'indice validés (404). *Cours : A01, A05, A06.*
- [x] **6. Équipes et classement** : créer une équipe ou en rejoindre une avec un code d'invitation généré par `crypto.randomInt` (36⁸ possibilités, code visible seulement par les membres) ; 6 membres maximum (vérifié avant de créer le compte, puis revérifié contre les inscriptions simultanées) ; à l'inscription, un mauvais nom d'équipe ou un mauvais code ne crée **aucun compte** ; même message pour un code faux ou mal formé ; scores calculés **uniquement par le serveur** (points des résolutions − coût des indices), égalité départagée par l'ordre d'arrivée ; classement public par équipes et par joueurs, avec une courbe du top 5, **sans aucun e-mail**. *Cours : A01, A04, données personnelles.*
- [x] **7. Protection contre les attaques web** : **rate limiting** (`express-rate-limit`, réponse 429 + `Retry-After`) : 1000 requêtes / 15 min / IP sur toute l'API, 10 logins ratés / 15 min / IP, 5 inscriptions / h / IP, 5 flags / 30 s / joueur, 10 essais de code d'invitation / 15 min / joueur ; **verrouillage du compte** 15 min après 5 mauvais mots de passe (même message générique, même avec le bon mot de passe) ; `X-Forwarded-For` ignoré hors proxy (`TRUST_PROXY`) pour qu'on ne puisse pas contourner la limite en changeant d'IP ; **`helmet`** (CSP `default-src 'none'`, `X-Frame-Options: DENY`, HSTS, `nosniff`…) ; **CSRF** : cookie `SameSite=Lax` + vérification des en-têtes `Origin` / `Sec-Fetch-Site` + corps obligatoirement en JSON (un formulaire d'un autre site est refusé), aucun en-tête CORS. *Cours : A01, A02, A07, sujet (« limited number of packages per period »).*
- [x] **8. Journalisation de sécurité** : un événement JSON par ligne (quand, quoi, qui, depuis quelle IP, succès ou échec) pour les inscriptions, connexions réussies et ratées (avec la vraie raison, jamais envoyée au client), verrouillages, accès refusés (401/403, sauf le 401 de `GET /api/auth/me` : le site le demande à chaque visite, un visiteur anonyme y est normal et l'écrire noierait les vraies alertes, corrigé après un test de l'étape 10), limites atteintes, attaques CSRF bloquées, soumissions de flags, résolutions, indices, équipes, actions admin et erreurs serveur ; 4 niveaux (`info`, `warn`, `alert` quand un seuil est atteint, `error`) ; **jamais** de mot de passe, flag, cookie ni secret (filtrés automatiquement) ; protégé contre l'injection de fausses lignes (JSON) ; écrit sur la sortie standard, donc gardé par Docker en dehors du conteneur, et en option dans un fichier (`LOG_FILE`). *Cours : A09, AAA (Auditing, Accounting).*
- [x] **9. HTTPS et déploiement Docker** : Nginx = seule porte d'entrée (ports 80 et 443) ; `http://` redirigé vers `https://` ; **TLS 1.2 et 1.3 uniquement** (1.0 et 1.1 refusés, testé avec openssl), chiffrements modernes, HSTS ; Nginx transmet `/api` à l'API et **remplace** l'IP envoyée par le client (une IP falsifiée est ignorée) ; 1re couche de rate limiting dans Nginx (20 req/s/IP) ; API et MongoDB **non publiées** sur la machine, réseau `data` interne (le conteneur Nginx ne peut pas joindre la base) ; API dans un conteneur non root, en lecture seule, sans capabilities, installé avec `--ignore-scripts`, et ne recevant pas le mot de passe root de MongoDB ; cookie de production `__Host-sid; Secure; HttpOnly; SameSite=Lax` ; démarrage ordonné par des healthchecks. *Cours : A02, A04 (TLS), exigence HTTPS du sujet.*
- [x] **10. Front branché sur l'API** : `frontend/src/api.js` réécrit avec `fetch` (cookie de session jamais lu par JavaScript, corps JSON pour passer la protection CSRF, erreurs 401/403/404/429 transformées en messages, compte à rebours avec `Retry-After`) ; **`src/data/` supprimé** : plus aucun hash de flag ni texte d'indice dans le navigateur (vérifié dans le JavaScript compilé) ; session lue via `/api/auth/me` au chargement, vrai logout ; dashboard calculé à partir des vraies données (score, rangs, solves de l'équipe, badges), avec création d'équipe ou entrée par code d'invitation pour un joueur sans équipe ; `/api/teams/mine` renvoie aussi les solves de l'équipe ; graphique du scoreboard sur un vrai axe du temps ; proxy Vite `/api` en développement. Testé de bout en bout sur la plateforme Docker : inscription, mauvais mot de passe, connexion, flag faux puis juste, déverrouillage du challenge suivant, indice payé (score 100 → 90), 6ᵉ flag refusé par le serveur, faux code d'invitation, logout. *Cours : A01, A04, A06, A07.*
- [x] **11. Tests unitaires** (`node:test` + `fetch`, intégrés à Node : aucune dépendance ajoutée ; `npm test` dans `backend/` et `frontend/`, lancés par la CI à chaque push) : **72 tests, tous verts**, sans base de données. *Cours : Software Security (tests de sécurité, misuse cases), A01, A02, A04, A05, A07, A09, A10.*

  | Fichier | Ce qui est vérifié |
  |---|---|
  | `backend/tests/unit/validation.test.js` | Mot de passe 12–128, username en liste blanche, e-mail ; **`{"$ne": null}` refusé** au login et à l'inscription ; `role` envoyé ignoré ; valeurs trop longues refusées avant Argon2 |
  | `backend/tests/unit/crypto.test.js` | Hash **Argon2id** (m=19456, t=2, p=1), salé (2 hash différents), mot de passe jamais en clair ; hash factice jamais valide ; flag en **HMAC** (≠ SHA-256 simple), sensible à la casse, hash abîmé → `false` sans plantage |
  | `backend/tests/unit/middleware.test.js` | **CSRF** : autre origine / `cross-site` → 403 et journalisé, formulaire HTML ou `text/plain` → 415 ; **rate limiting** : 6ᵉ flag → 429 + `Retry-After`, alerte dans le journal, limite par joueur ; **RBAC** : user → 403 sur l'admin (journalisé), admin OK, rôle inconnu refusé ; **erreurs** : JSON mal formé → 400 générique, corps > 10 ko → 413, bug → 500 sans aucun détail (détail dans le journal seulement) |
  | `backend/tests/unit/logger.test.js` | Une ligne JSON par événement ; mots de passe, flags, cookies, tokens, hash **jamais écrits** ; **injection de fausse ligne impossible** ; valeurs coupées à 200 caractères ; `alert`/`error` sur la sortie d'erreur |
  | `backend/tests/unit/config.test.js` | Refus de démarrer si un secret manque ou fait moins de 32 caractères, **sans afficher sa valeur** ; écoute sur 127.0.0.1 et `X-Forwarded-For` ignoré par défaut ; mot de passe MongoDB encodé dans l'URI |
  | `backend/tests/unit/rules.test.js` | Codes d'invitation au bon format et imprévisibles (10 000 sans doublon) ; mauvais nom d'équipe / code refusé **avant** toute requête en base, même 404 pour un code mal formé ou inconnu ; **points imposés par la difficulté** (impossible de les forcer) ; `flagHash`, indices, `passwordHash` cachés par défaut ; champs inconnus refusés ; droits `user` / `admin` |
  | `frontend/tests/utils.test.js` | Règles des formulaires, force du mot de passe, format du flag ; **le front et le back acceptent et refusent exactement les mêmes valeurs** (un test compare les deux) |

  **Les tests détectent vraiment les failles** : en abaissant volontairement le minimum du mot de passe à 8 et en retirant `pass|flag|hash` du filtre du journal, 3 tests passent au rouge (dont celui qui compare front et back) ; ils redeviennent verts une fois le code restauré.
- [x] **12. Tests de l'API et de bout en bout** : **48 tests d'API** qui jouent les *misuse cases* du cours contre la vraie application et une vraie base MongoDB **jetable** (`docker-compose.test.yml` : conteneur séparé, données en mémoire, `127.0.0.1:27018` ; le harnais refuse de vider une autre base que `ctf_test`), et **11 tests Playwright** dans un vrai navigateur, sur la plateforme complète (Nginx HTTPS → React → API → MongoDB). Aucune dépendance ajoutée au back-end (`fetch` + un mini-client qui garde le cookie). *Cours : Software Security (misuse cases, test plan), A01, A04, A05, A06, A07, A09.*

  | Fichier | Cas d'abus vérifiés |
  |---|---|
  | `backend/tests/api/auth.test.js` (13) | `role: "admin"` à l'inscription → compte `user` ; mot de passe faible, doublon, mauvaise équipe → aucun compte ; **même réponse** pour utilisateur inconnu et mauvais mot de passe (la vraie raison seulement dans le journal) ; `{"$ne": null}` → pas de session ; cookie `HttpOnly` + `SameSite=Lax` sans donnée ; **nouvel id de session à chaque login** (l'ancien ne marche plus) ; **cookie volé inutilisable après logout** ; cookie forgé → 401 ; 6ᵉ inscription en 1 h → 429 |
  | `backend/tests/api/bruteforce.test.js` (4) | 5 mauvais mots de passe → **compte verrouillé 15 min** + alerte ; même le bon mot de passe est refusé, avec le même message ; déverrouillage après le délai ; 11ᵉ échec depuis une IP → 429 |
  | `backend/tests/api/access-control.test.js` (9) | Anonyme → 401 partout ; user → 403 sur l'admin (journalisé) ; admin sans aucun hash ; **changement de rôle et suppression d'un compte effectifs immédiatement** ; **IDOR** : une équipe envoyée dans la requête est ignorée ; pas d'e-mail ni de code d'invitation dans les pages publiques |
  | `backend/tests/api/challenges.test.js` (15) | Aucun flag, hash ni texte d'indice dans les réponses ; challenge verrouillé : rien n'est montré, flag et indice refusés ; valeurs injectées → 400 ; indice payé une seule fois ; points selon la difficulté ; **une seule fois par équipe**, même avec **deux soumissions simultanées** (race condition) ; slugs piégés → 404 ; 6ᵉ flag en 30 s → 429 ; aucun flag dans le journal |
  | `backend/tests/api/teams.test.js` (7) | Code d'invitation aléatoire ; pas de 2ᵉ équipe ; **même 404** pour un code mal formé, inconnu ou injecté ; **6 membres maximum** ; inscription dans une équipe pleine → aucun compte ; 11ᵉ essai de code → 429 |
  | `e2e/tests/platform.spec.js` (11, Playwright) | HTTP → HTTPS (301) et en-têtes de sécurité ; dashboard anonyme → login ; inscription, mauvais mot de passe, connexion ; cookie `__Host-sid` `Secure` + `HttpOnly`, **invisible pour JavaScript** ; indice, flag faux puis juste, scoreboard à 90 ; 2ᵉ joueur qui rejoint avec le code ; **6ᵉ flag bloqué par le serveur** ; logout ; **XSS dans la recherche affichée comme du texte** ; et sur chaque page : **aucune erreur JavaScript ni violation de la CSP** |

  **Vérifié que les tests détectent les failles** : en retirant le contrôle des challenges verrouillés et en désactivant le verrouillage des comptes, 8 tests d'API passent au rouge. **Bug trouvé par Playwright et corrigé** : le logout depuis le dashboard menait à `/login` au lieu de l'accueil (la page protégée redirigeait avant la navigation). La CI lance maintenant les tests d'API (MongoDB en *service container*) et Playwright sur la plateforme Docker complète, avec des secrets et un certificat générés pour chaque exécution.
- [x] **Audit OWASP Top 10 2025 (27/12)** : chaque prévention du Cours 3 vérifiée une par une (tableau complet dans [docs/SECURITY.md](docs/SECURITY.md)). Manques trouvés et corrigés : **MFA TOTP obligatoire pour l'admin** (secret chiffré en AES-256-GCM, code à usage unique, 5 mauvais codes verrouillent le compte) ; **durée maximale absolue des sessions** (12 h, 7 jours avec « remember me ») ; **SBOM CycloneDX** et **Dependabot** ; build du front sans scripts d'installation ; **limites mémoire/processus** et rotation des journaux Docker ; erreurs non attrapées journalisées puis redémarrage ; correctifs de dépendances appliqués. **ESLint Security** (SAST) ajouté au back et au front : 34 alertes relues, toutes des faux positifs. Tests : 75 unitaires + 8 front + 55 API + 11 Playwright, tous verts.
- [x] **Nettoyage (27/12)** : copie complète gardée à part dans `../securité-sauvegarde-2026-12-27/` (avec tous les commentaires détaillés) ; dans le projet, une ligne d'en-tête courte par fichier, dossiers générés supprimés. Vérifié que le code n'a pas changé : arbres syntaxiques identiques à la sauvegarde pour les 78 fichiers JavaScript, mêmes instructions pour Nginx / Docker / CI, mêmes règles CSS ; tous les tests repassent.
- [ ] 13. Scan OWASP ZAP, rapport de test (format TP4)

### ⏳ Reste à faire (hors back-end)
- [ ] Initialiser le dépôt Git et le pousser sur GitHub
- [ ] Les vrais challenges (dossier `challenges/`)
- [ ] Rapport + présentation + démo
