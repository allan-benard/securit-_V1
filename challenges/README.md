# Challenges

Un dossier par challenge, rangé par catégorie : `web/`, `crypto/`, `forensic/`, `network/`.
Copier `_template/` pour en créer un :

```
challenges/web/cookie-monster/
├── challenge.json       Fiche : titre, catégorie (web|crypto|forensic|network), difficulté (easy|medium|hard), flag, indices, prérequis
├── description.md       Énoncé affiché aux joueurs
├── files/               Fichiers à télécharger par les joueurs
├── docker/              Service vulnérable à lancer, si le challenge en a un
└── solution/WRITEUP.md  Solution détaillée (jamais servie aux joueurs)
```

`cd backend && npm run seed` importe ces dossiers dans MongoDB. Le flag y est **haché** (HMAC-SHA-256) : la base ne le contient jamais en clair. Les points sont calculés à partir de la difficulté (100 / 250 / 500).

Les 24 challenges de démonstration sont dans `backend/db/demo-challenges.json` ; supprimer ce fichier quand les vrais challenges seront prêts.
Règles du sujet : services vulnérables lancés **en local uniquement**, jamais sur le réseau de l'ISEP, et aucune donnée personnelle dans les challenges.
