# ISEP CTF Arena

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2024-f7df1e?logo=javascript&logoColor=black)
![Nginx](https://img.shields.io/badge/Nginx-1.29-009639?logo=nginx&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed?logo=docker&logoColor=white)

Plateforme CTF sécurisée — **Projet 3, II.3524 Software Security, ISEP 2026-2027**.
Les équipes résolvent des challenges Web, Crypto, Forensic et Network, soumettent des flags et grimpent au classement.

> **État :** plateforme complète — front React branché sur l'API sécurisée (Express + MongoDB), HTTPS, double authentification de l'admin, OWASP Top 10 2025 couvert ([docs/SECURITY.md](docs/SECURITY.md)) et 149 tests automatisés. Le back-end est ajouté étape par étape, une branche `etape-XX` par étape.

## Prérequis

- [Git](https://git-scm.com/)
- [Docker](https://www.docker.com/) avec Docker Compose (sur Kali : `sudo apt install docker-compose`)

Node.js n'est nécessaire que pour modifier le code sans Docker.

## Lancer le projet

```bash
git clone <url-du-depot> isep-ctf && cd isep-ctf
cp .env.example .env    # puis remplir les valeurs vides avec : openssl rand -hex 32

# Certificat HTTPS de développement (une seule fois, jamais commité)
mkdir -p certs && openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -sha256 -days 365 -nodes \
  -keyout certs/key.pem -out certs/cert.pem -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
chmod 644 certs/*.pem   # lisible par l'utilisateur non root de Nginx

docker compose up -d --build                 # front + API + MongoDB
docker compose exec backend npm run seed     # première fois : importe les challenges
```

Ouvrir <https://localhost> (le navigateur prévient que le certificat est auto-signé : « Avancé » → « Accepter le risque »). `http://localhost` redirige vers HTTPS.
Pour arrêter : `docker compose down` (les données restent dans le volume `mongo-data`).

Il n'y a pas de compte de démo : créer un compte sur `/register` (avec une équipe), ou l'admin avec `grep '^ADMIN_' .env | sudo docker compose exec -T backend npm run create-admin` (les identifiants `ADMIN_*` du `.env` sont envoyés au conteneur par l'entrée standard, jamais sur la ligne de commande) : le script affiche une clé à ajouter dans une application d'authentification (Google Authenticator, Aegis…), la **double authentification est obligatoire** pour l'admin.

<details>
<summary>Flags de test (données fictives, à supprimer avec les vrais challenges)</summary>

| Challenge | Flag |
|---|---|
| `cookie-monster` | `ISEP{n3v3r_trust_th3_cl13nt}` |
| `robots-know-best` | `ISEP{r0b0ts_txt_1s_n0t_4cc3ss_c0ntr0l}` |
| `juice-box-login` | `ISEP{n0sql_1nj3ct10n_ne_null}` |
| `template-trouble` | `ISEP{sst1_t3mpl4t3s_4r3_c0d3}` |
| `proxy-pass` | `ISEP{ssrf_t0_th3_1nt3rn4l_4p1}` |
| `jwt-forge` | `ISEP{alg_c0nfus10n_rs256_hs256}` |
| `caesars-salad` | `ISEP{the_croutons_are_the_best_part}` |
| `xor-marks-the-spot` | `ISEP{x0r_w1th_0n3_byt3}` |
| `baby-rsa` | `ISEP{cub3_r00t_n0_p4dd1ng}` |
| `reused-nonce` | `ISEP{n0nc3_m34ns_numb3r_us3d_0nc3}` |
| `padding-oracle-express` | `ISEP{p4dd1ng_0r4cl3_vip_4cc3ss}` |
| `lattice-lockbox` | `ISEP{b14s3d_n0nc3s_l34k_k3ys}` |
| `metadata-matters` | `ISEP{etretat}` |
| `hidden-in-plain-sight` | `ISEP{4pp3nd3d_4ft3r_13nd}` |
| `log-hunt` | `ISEP{sora_203_0_113_42}` |
| `deleted-not-gone` | `ISEP{f1l3_c4rv1ng_w0rks}` |
| `memory-lane` | `ISEP{v0l4t1l1ty_f0und_1t}` |
| `stego-symphony` | `ISEP{s33_th3_s0und}` |
| `cleartext-credentials` | `ISEP{ftp_1s_pl41nt3xt}` |
| `ping-pong` | `ISEP{1cmp_p4yl04d_3xf1l}` |
| `dns-whispers` | `ISEP{dns_tunn3l1ng_d3t3ct3d}` |
| `wifi-handshake` | `ISEP{sunshine2026}` |
| `tls-downgrade` | `ISEP{k3yl0g_d3crypt3d}` |
| `kerberos-roast` | `ISEP{k3rb3r04st1ng_w34k_svc}` |

</details>

### Sans Docker (pour développer)

```bash
cd frontend
npm install
npm run dev
```

Le site est sur <http://localhost:3000> et se recharge à chaque modification. Pour lancer l'API en développement, voir [backend/README.md](backend/README.md).

## Tests

```bash
cd backend && npm test        # 64 tests unitaires, sans base de données
cd frontend && npm test       # 8 tests des règles des formulaires (identiques au back)

# Tests de l'API (cas d'abus) sur une base MongoDB jetable, jamais la vraie :
sudo docker compose -f docker-compose.test.yml up -d
cd backend && npm run test:api                    # 48 tests
sudo docker compose -f docker-compose.test.yml down   # efface la base de test

# Bout en bout dans un vrai navigateur, sur la plateforme lancée (https://localhost) :
cd e2e && npm install && npm test                 # 11 tests Playwright
```

Les comptes créés par Playwright s'appellent `t_e2e_…` ; on les supprime avec `backend/db/clean-test-data.js` (commande en tête du fichier). La CI GitHub Actions lance tous ces tests à chaque push.

## Organisation

```
.
├── frontend/              Site React (pages, composants, style, config Nginx) + tests/
├── backend/               API Express + MongoDB, tests/unit et tests/api
├── e2e/                   Tests de bout en bout (Playwright)
├── challenges/            ⏳ Un dossier par challenge + _template/
├── docs/                  Architecture, contrat d'API, sécurité
├── docker-compose.yml     Toute la plateforme (Nginx HTTPS + API + MongoDB)
├── docker-compose.dev.yml MongoDB ouvert sur 127.0.0.1 pour développer
├── docker-compose.test.yml MongoDB jetable pour les tests de l'API
└── DOCUMENTATION.md       Notes pour le rapport
```

Détail des fichiers : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Contribuer

1. Créer une branche : `git checkout -b feature/nom-court`.
2. Avant de pousser : `npm run lint && npm test && npm run build` dans `frontend/`, `npm test` dans `backend/`.
3. Ouvrir une pull request ; la CI doit être verte (elle échoue aussi si `npm audit` trouve une faille haute ou critique).
4. Ne jamais commiter de secret : utiliser `.env` (ignoré par Git) et documenter les variables dans `.env.example` (racine).

## Documentation

| Fichier | Contenu |
|---|---|
| [DOCUMENTATION.md](DOCUMENTATION.md) | Notes pour le rapport : sujet, lien avec les cours, choix, design, tests, avancement |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Organisation des fichiers, composants, flux de données |
| [docs/API.md](docs/API.md) | Contrat entre le front et le back (à implémenter) |
| [docs/SECURITY.md](docs/SECURITY.md) | Mesures de sécurité, limites corrigées, check-list back-end |
