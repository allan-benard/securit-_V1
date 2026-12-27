# Architecture

## Vue d'ensemble du dépôt

```
securité/
├── frontend/            ✅ Site React, branché sur l'API
├── backend/             ✅ API Express + MongoDB (voir backend/README.md)
├── challenges/          ⏳ Un dossier par challenge + _template/
├── docs/                Architecture, API, sécurité
├── docker-compose.yml   Toute la plateforme (Nginx HTTPS + API + MongoDB)
├── docker-compose.dev.yml  Ouvre MongoDB sur 127.0.0.1 pour le développement
├── certs/               Certificat HTTPS (jamais commité)
└── .github/workflows/   CI : lint, build, npm audit, build Docker
```

En production (`docker compose up -d --build`) :

```
Navigateur ──HTTPS (443)──► frontend (Nginx) ──[réseau edge]──► backend (Express) ──[réseau data, interne]──► mongo
   http (80) → redirigé       ├── /      → site React
                              └── /api/  → API
```

Seuls les ports 80 et 443 sont ouverts sur la machine. L'API et MongoDB ne sont joignables que par les réseaux Docker internes.

Le même Nginx sert le site et transmet `/api` au back-end. Le front et l'API sont donc sur la même adresse : le cookie de session marche sans configuration CORS.

## Le front-end

### Stack (volontairement simple)

| Outil | Rôle |
|---|---|
| **React 19** | Les pages et les composants, écrits en **JavaScript** (`.jsx`) |
| **Vite 8** | Lance le site en développement (`npm run dev`) et le compile (`npm run build`) |
| **React Router 8** | Associe chaque URL à une page |
| **Un seul fichier CSS** (`src/styles.css`) | Tout le style, sans framework |
| lucide-react | Icônes |
| react-markdown | Affiche les descriptions des challenges (sans HTML brut) |
| @fontsource | Polices Inter et JetBrains Mono incluses dans le site |
| **Nginx** (dans Docker) | Sert le site compilé et ajoute les en-têtes de sécurité |

Pas de TypeScript, de Tailwind, de framework UI ni de librairie d'animation : les animations sont faites en CSS et le graphique du scoreboard est dessiné en SVG.

### Fichiers

```
frontend/
├── index.html              La page HTML de base (React s'affiche dans <div id="root">)
├── vite.config.js          Configuration de Vite
├── nginx.conf              Nginx dans Docker : en-têtes de sécurité, CSP, routes
├── Dockerfile              1) compile avec Node  2) sert avec Nginx
├── public/                 favicon.svg, robots.txt (copiés tels quels)
└── src/
    ├── main.jsx            Démarre React, charge les polices et le CSS
    ├── App.jsx             La liste des pages et leurs URL
    ├── styles.css          Tout le style du site
    ├── utils.js            Constantes, validation des formulaires, force du mot de passe, dates
    ├── api.js              ★ Le SEUL endroit qui parle à l'API (fetch vers /api) + hook useApi
    ├── auth.js             Contexte « qui est connecté » (rempli par App.jsx via /api/auth/me)
    ├── components/         Morceaux réutilisés
    │   ├── Navbar.jsx          barre du haut, menu du compte, menu mobile
    │   ├── Footer.jsx          pied de page
    │   ├── ChallengeCard.jsx   carte d'un challenge (+ badge de difficulté, icône de catégorie)
    │   ├── Terminal.jsx        terminal animé de l'accueil
    │   ├── Counter.jsx         chiffre qui compte jusqu'à sa valeur
    │   ├── ScoreChart.jsx      graphique du scoreboard (SVG, axe du temps réel)
    │   ├── Status.jsx          « Loading » et message d'erreur avec « Try again »
    │   └── PasswordInput.jsx   champ mot de passe avec bouton afficher/masquer
    └── pages/              Une page = un fichier
        ├── Home.jsx, Challenges.jsx, ChallengeDetail.jsx, Scoreboard.jsx
        ├── Login.jsx, Register.jsx, Dashboard.jsx, NotFound.jsx
```

### Pages

| URL | Fichier |
|---|---|
| `/` | `pages/Home.jsx` |
| `/challenges` | `pages/Challenges.jsx` (filtres dans l'URL : `?q=rsa&cat=crypto&diff=hard`) |
| `/challenges/:id` | `pages/ChallengeDetail.jsx` |
| `/scoreboard` | `pages/Scoreboard.jsx` |
| `/login` | `pages/Login.jsx` |
| `/register` | `pages/Register.jsx` |
| `/dashboard` | `pages/Dashboard.jsx` |
| toute autre URL | `pages/NotFound.jsx` |

### Flux de données

```
API Express ◄──fetch /api──  src/api.js  ──►  pages/*.jsx  ──►  components/*.jsx
 (session,                  (seul point        (useApi : chargement,
  scores, flags)             d'accès)           erreur, données)
```

Les pages appellent `api.js` (voir [API.md](API.md)). Le navigateur ne contient **aucune donnée secrète** : pas de flag, pas de hash, pas de texte d'indice non payé, pas de score calculé côté client. Ce qu'affiche le front (page dashboard réservée, challenge verrouillé…) n'est que du confort : chaque route `/api` revérifie la session, l'équipe et le rôle.

En développement, `npm run dev` (port 3000) envoie `/api` vers l'API sur `localhost:4000` (proxy Vite) : même origine pour le navigateur, comme derrière Nginx.

### Commandes

```bash
cd frontend
npm install      # une seule fois
npm run dev      # site sur http://localhost:3000, rechargé à chaque modification
npm run build    # compile dans dist/
npm run lint     # vérifie le code
```
