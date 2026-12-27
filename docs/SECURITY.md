# Sécurité — OWASP Top 10 2025

Chaque ligne reprend une **prévention citée dans le Cours 3** et dit où elle est faite dans le projet, et quel test la prouve. Audit complet refait le 27/12/2026 : tous les tests passent (75 unitaires + 8 front + 55 API + 11 Playwright), 0 vulnérabilité connue dans les dépendances, analyse statique (ESLint Security) sans alerte.

## A01 — Broken Access Control

| Le cours demande | Dans le projet | Preuve |
|---|---|---|
| Contrôle côté serveur, sur **chaque** route | `allowIfLoggedin` + `grantAccess` (accesscontrol) sur toutes les routes privées | `access-control.test.js` : anonyme → 401 partout |
| Refus par défaut, RBAC, moindre privilège | Rôles `user` / `admin`, tout ce qui n'est pas accordé est refusé ; l'API utilise un compte MongoDB `ctf_app` limité à la base `ctf` | rôle inconnu → refusé ; user → 403 sur l'admin |
| IDOR | L'équipe et l'utilisateur viennent **toujours de la session**, jamais de la requête ; pas d'id séquentiel | une équipe envoyée dans la requête est ignorée |
| Élévation de privilège (`role=user → admin`) | Rôle imposé par le serveur à l'inscription ; relu en base à chaque requête | `role: "admin"` à l'inscription → compte `user` ; changement de rôle immédiat |
| Manipulation de JWT | Pas de JWT : session côté serveur, cookie signé | cookie forgé → 401 |
| SSRF | L'API ne télécharge jamais une URL fournie par un utilisateur | — (pas de fonctionnalité concernée) |
| Journaliser succès et échecs d'accès, alerter | `access.denied`, `access.unauthenticated`, logins, actions admin | `access.denied` vérifié dans les tests |

## A02 — Security Misconfiguration

| Le cours demande | Dans le projet | Preuve |
|---|---|---|
| Durcissement, en-têtes | Nginx : CSP stricte, HSTS, `X-Frame-Options`, `nosniff`… ; `helmet` sur l'API ; `server_tokens off`, `X-Powered-By` retiré | Playwright : en-têtes présents |
| Pas d'identifiants par défaut | Tous les secrets générés (`openssl rand`), l'API **refuse de démarrer** si un secret manque ou est faible ; admin créé par script uniquement | `config.test.js` |
| Pas d'erreurs détaillées | Gestionnaire d'erreurs central : message générique, détail seulement dans le journal | `middleware.test.js` : 500 sans détail |
| Retirer le superflu | Conteneurs en lecture seule, sans capabilities, non root ; MongoDB et l'API non publiés | ports ouverts : 80 et 443 seulement |
| XXE | **Aucun XML** : l'API n'accepte que du JSON (415 sinon) — c'est la 1ʳᵉ prévention du cours | formulaire / `text/plain` → 415 |
| Scans automatisés | `npm audit` + ESLint Security en CI ; ZAP prévu à l'étape 13 | CI |

## A03 — Software Supply Chain Failures

| Le cours demande | Dans le projet |
|---|---|
| Inventaire des composants (SBOM) | `package-lock.json` (versions exactes + empreintes) ; **SBOM CycloneDX** généré par la CI |
| Surveiller les CVE, appliquer les correctifs | `npm audit` bloquant en CI ; **Dependabot** chaque semaine (npm, Docker, GitHub Actions) ; correctifs appliqués le 27/12 |
| Retirer l'inutile, sources officielles | Peu de dépendances, toutes utilisées, registre npm officiel ; polices hébergées sur le site (pas de CDN) |
| Paquets malveillants | Installation avec `npm ci --ignore-scripts` (front, API, CI) : aucun script d'installation n'est exécuté |
| CI/CD protégée | Workflow en lecture seule (`permissions: contents: read`) |

## A04 — Cryptographic Failures

| Le cours demande | Dans le projet | Preuve |
|---|---|---|
| Chiffrer en transit, préférer TLS 1.3 | TLS 1.2/1.3 seulement, chiffrements AEAD, HTTP → HTTPS, HSTS, cookie `Secure` | openssl : 1.0/1.1 refusés |
| Mots de passe : Argon2id | Argon2id (19 Mio, 2 itérations), salé | `crypto.test.js` |
| Algorithmes modernes, pas de MD5/SHA-1 pour protéger | Flags : **HMAC-SHA-256** avec clé serveur ; secret MFA : **AES-256-GCM** (chiffrement authentifié) | `crypto.test.js`, `mfa.test.js` (falsification détectée) |
| Aléa sûr | `crypto.randomInt` / `randomBytes` (codes d'invitation, secrets MFA, id de session) | 10 000 codes sans doublon |
| Clés jamais en dur | Dans `.env` (jamais commité, chmod 600) ; une clé par usage (session, flags, MFA) | — |

## A05 — Injection

| Le cours demande | Dans le projet | Preuve |
|---|---|---|
| Validation par liste blanche | Regex strictes (username, équipe, slug, flag, code) côté serveur, mêmes règles côté front | `validation.test.js`, test front = back |
| Données séparées des requêtes (NoSQL) | Mongoose + `sanitizeFilter` ; seules des chaînes sont acceptées | `{"$ne": null}` refusé partout |
| XSS : encodage, pas d'`innerHTML`/`eval`, CSP | React échappe tout, Markdown sans HTML, CSP sans script inline, cookie `HttpOnly` | Playwright : XSS affichée comme du texte, 0 violation CSP |
| Injection dans les journaux | Logs en JSON (retours à la ligne échappés) | `logger.test.js` |

## A06 — Insecure Design

| Le cours demande | Dans le projet |
|---|---|
| Sécurité dès la conception, composants éprouvés | Architecture Nginx → API → base interne ; reprise du TP2 (Argon2id, sessions, accesscontrol) |
| Cas d'abus (*misuse cases*) | 55 tests d'API qui jouent des attaques (brute force, IDOR, rejeu, course…) |
| Logique métier | Un challenge compte une fois par équipe (index unique, testé en simultané) ; indice payé une fois ; points imposés par la difficulté ; challenges verrouillés ; 6 membres max |
| Limiter les abus | Rate limiting à 2 niveaux (Nginx 20 req/s + API par route) |

## A07 — Authentication Failures

| Le cours demande | Dans le projet | Preuve |
|---|---|---|
| Mots de passe longs, gestionnaires | 12 à 128 caractères, phrases de passe, indicateur de force, `autocomplete` | `validation.test.js` |
| Hachage salé | Argon2id | `crypto.test.js` |
| **MFA, surtout pour les comptes privilégiés** | **TOTP obligatoire pour l'admin** (Google Authenticator…), secret chiffré, code à usage unique, admin sans MFA refusé | `mfa.test.js` (unitaire + API) |
| Limiter les essais | 10 échecs / 15 min / IP, **verrouillage** 15 min après 5 échecs (mot de passe ou code MFA) | `bruteforce.test.js` |
| Pas d'énumération | Même message et même temps de réponse (hash factice) | utilisateur inconnu = mauvais mot de passe |
| Cookie `HttpOnly`, `Secure`, `SameSite` | `__Host-sid; HttpOnly; Secure; SameSite=Lax` | Playwright |
| Régénérer l'id après login | `session.regenerate` (et après la MFA) | ancien id refusé |
| Invalider à la déconnexion, l'inactivité, l'expiration | Logout détruit la session ; 1 h d'inactivité ; **durée maximale absolue** 12 h (7 jours avec « remember me ») | cookie volé inutile après logout ; session trop vieille → 401 |

## A08 — Software or Data Integrity Failures

| Le cours demande | Dans le projet |
|---|---|
| Vérifier l'intégrité (signatures, hash, MAC) | Cookie de session signé (HMAC) ; secret MFA en AES-GCM (modification détectée) ; empreintes `sha512` du lockfile |
| Pas de code venant de CDN non vérifiés | Aucun CDN : tout est servi par notre Nginx |
| Ne pas faire confiance aux données du client | Le client n'envoie jamais de score, de rôle ni d'équipe ; schémas stricts (champ inconnu refusé) |
| SBOM | CycloneDX en CI |

## A09 — Logging & Alerting Failures

| Le cours demande | Dans le projet | Preuve |
|---|---|---|
| Quoi, quand, qui, d'où, succès/échec | Une ligne JSON par événement (logins, MFA, accès refusés, flags, indices, équipes, admin, erreurs) | `logger.test.js` |
| Seuils d'alerte | Niveau `alert` : compte verrouillé, limite atteinte, admin sans MFA | vérifié dans les tests |
| Journaux protégés | Écrits sur la sortie standard : gardés par Docker hors du conteneur, avec rotation (10 Mo × 5) | — |
| Ne jamais journaliser de secret | Mots de passe, flags, cookies, tokens, hash filtrés automatiquement | test dédié |

## A10 — Mishandling of Exceptional Conditions

| Le cours demande | Dans le projet | Preuve |
|---|---|---|
| Valider les entrées | Partout côté serveur (type, longueur, format) | tests de validation |
| Gestion centralisée, erreurs génériques | `errorHandler` ; erreur non attrapée → journalisée, processus redémarré par Docker | `middleware.test.js` |
| Limites, quotas, délais | Corps ≤ 10 ko, rate limits, délai MongoDB 5 s, **limites mémoire et processus** des conteneurs | corps > 10 ko → 413 |
| Échouer fermé | Rôle inconnu, admin sans MFA, base indisponible → refus | tests |
| Concurrence | Index uniques (solve, indice, équipe) ; nombre de membres revérifié | test de soumissions simultanées |

## Limites connues (acceptées)

| Constat | Pourquoi c'est accepté |
|---|---|
| L'inscription dit si un username / e-mail est déjà pris | Nécessaire pour s'inscrire ; limité à 5 inscriptions / h / IP ; les usernames sont publics (scoreboard) |
| Les flags de démo sont en clair dans `backend/db/demo-challenges.json` | Données de démonstration : à supprimer avec les vrais challenges ; garder le dépôt des challenges privé |
| La base MongoDB n'est pas chiffrée sur le disque | Seules les données sensibles sont protégées (hash, HMAC, AES-GCM) ; MongoDB Atlas chiffre au repos si on y passe |
| Certificat auto-signé en local | Normal en développement ; en ligne : Let's Encrypt |
| Pas de réinitialisation de mot de passe | Pas de flux de récupération = pas de flux de récupération vulnérable ; l'admin peut recréer un compte |

## Outils d'analyse (cours Software Security)

| Type | Outil | Quand |
|---|---|---|
| SAST (lit le code) | ESLint + `eslint-plugin-security` (`npm run lint`) | CI, à chaque push |
| SCA (dépendances) | `npm audit`, Dependabot, SBOM CycloneDX | CI + chaque semaine |
| Tests de sécurité | `node:test` (unitaires, API) + Playwright | CI, à chaque push |
| DAST (attaque le site en marche) | OWASP ZAP | étape 13 |
