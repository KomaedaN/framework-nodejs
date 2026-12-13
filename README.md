# framework-nodejs

Framework HTTP écrit en TypeScript sur Node.js, avec une API d'exemple (carnets de voyage).

- `packages/framework` : le framework (`@koma/framework`)
- `apps/api` : l'API d'exemple (`@koma/api`)

## Prérequis

- Docker avec Docker Compose
- Sans Docker : Node.js 22 ou plus (l'image utilise Node 26) et PostgreSQL 17

## Installation avec Docker

```bash
git clone https://github.com/KomaedaN/framework-nodejs.git
cd framework-nodejs
cp .env.example .env
docker compose up --build
```

L'API répond sur `http://localhost:8000` :

```bash
curl http://localhost:8000/v1/status
```

Le schéma SQL est chargé au premier démarrage de la base uniquement. Pour repartir d'une base vide (**toutes les données sont perdues**) :

```bash
docker compose down -v
```

## Installation sans Docker

1. Créer la base et charger le schéma :

```bash
createdb carnet
psql -d carnet -f apps/api/sql/schema.sql
```

2. Préparer la configuration, puis dans `.env` remplacer `@postgres:5432` par `@localhost:5432` et adapter le mot de passe :

```bash
cp .env.example .env
```

3. Lancer :

```bash
npm install
npm run dev
```

## Variables d'environnement

| Variable | Rôle | Utilisée en |
|---|---|---|
| `PORT` | Port d'écoute (8000 en production) | dev, prod |
| `HOST` | Adresse d'écoute | dev, prod |
| `DATABASE_URL` | Connexion PostgreSQL | dev, prod |
| `JWT_SECRET` | Clé de signature des jetons | dev, prod |
| `POSTGRES_PASSWORD` | Mot de passe de la base | prod |
| `DOMAIN` | Nom de domaine servi en HTTPS | prod |
| `ACME_EMAIL` | E-mail pour Let's Encrypt | prod |

Les fichiers `.env` et `.env.production` ne doivent jamais être commités.

Les autres réglages (CORS, taille des uploads, rate limit, coût bcrypt) sont dans `apps/api/src/config.ts`.

## Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | Lance l'API avec rechargement automatique |
| `npm test` | Tests avec couverture (seuil bloquant : 100 %) |
| `npm run test:watch` | Tests en continu |
| `npm run typecheck` | Vérification des types |
| `npm run build` | Produit `dist/index.js` |

## Routes

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/v1/status` | `{"status":"ok"}`, ou 503 si la base est injoignable |
| GET | `/v1/metrics` | Requêtes, refus du rate limit, octets économisés par la compression |

## Utiliser le framework

```ts
import {
  Database, Kernel, Route, auth, from, object, string, validate,
} from "@koma/framework";
import { config } from "./config";

const app = new Kernel(config);
const database = new Database(config);
app.onClose(() => database.close());

const journeys = { name: "journeys", columns: ["id", "title", "visibility"] };
const row = object({ id: string(), title: string() });

Route.group({ prefix: "/journeys", name: "journeys." }, () => {
  Route.get("", async () =>
    database.run(
      from(journeys).select("id", "title").where("visibility", "=", "public"),
      row,
    ),
  ).name("list");

  Route.post(
    "/check",
    async (ctx) => validate(object({ title: string(1, 100) }), ctx.body),
    auth(config),
  );
});

await app.listen();
```

Pour lire un corps JSON, ajouter `app.use(bodyParser(config))`.

## Hébergement (production)

Il faut un serveur avec Docker, les ports 80 et 443 ouverts, et un enregistrement DNS de type A qui pointe le domaine vers ce serveur.

```bash
git clone https://github.com/KomaedaN/framework-nodejs.git
cd framework-nodejs
cp .env.production.example .env.production
```

Remplacer toutes les valeurs d'exemple dans `.env.production`. Le mot de passe de `DATABASE_URL` doit être le même que `POSTGRES_PASSWORD`. Puis :

```bash
docker compose -f compose.production.yml --env-file .env.production up -d --build
```

Traefik obtient le certificat HTTPS automatiquement. Vérifier :

```bash
curl https://VOTRE-DOMAINE/v1/status
docker compose -f compose.production.yml --env-file .env.production logs -f node
```

Pour mettre à jour :

```bash
git pull
docker compose -f compose.production.yml --env-file .env.production up -d --build
```
