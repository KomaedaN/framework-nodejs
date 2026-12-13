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

Le schéma SQL est chargé au premier démarrage de la base uniquement. Après une modification de `schema.sql`, il faut donc repartir d'une base vide. Pour repartir d'une base vide (**toutes les données sont perdues**) :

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

Toutes les routes sont préfixées par la version (`/v1` par défaut). Sauf indication, elles exigent l'en-tête `Authorization: Bearer <jeton>`.

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/v1/status` | `{"status":"ok"}`, ou 503 si la base est injoignable (public) |
| GET | `/v1/metrics` | Requêtes, refus du rate limit, octets économisés par la compression (public) |
| GET | `/v1/files/{name}` | Fichier téléversé (public) |
| POST | `/v1/auth/register` | Inscription `{ email, password, name }` (public) |
| POST | `/v1/auth/login` | Jeton `{ token }` (public) |
| GET, PATCH | `/v1/me` | Profil courant, changement du nom |
| POST | `/v1/me/avatar` | Avatar (corps : l'image, `Content-Type: image/png` ou `image/jpeg`) |
| GET | `/v1/users` | Liste des comptes, rôle `admin` uniquement |
| GET | `/v1/journeys` | Liste réduite. Filtres `author`, `visibility`, `q`, tri `sort=date|steps|comments`, `limit` (50 max), `offset` |
| GET | `/v2/journeys` | Liste détaillée (auteur, couverture, tags, dates) |
| POST | `/v1/journeys` | Création `{ title, summary, visibility }` |
| GET | `/v1/journeys/{id}` | Carnet, auteur, étapes triées, nombre de commentaires |
| GET | `/v2/journeys/{id}` | Idem, plus la première page des commentaires |
| PATCH, DELETE | `/v1/journeys/{id}` | Modification, suppression (propriétaire seulement) |
| POST | `/v1/journeys/{id}/cover` | Image de couverture |
| POST | `/v1/journeys/{id}/steps` | Ajout d'une étape `{ title, description, position, step_date }` |
| PATCH | `/v1/journeys/{id}/steps/{stepId}` | Déplacement `{ position }` |
| POST | `/v1/journeys/{id}/steps/{stepId}/photo` | Photo de l'étape |
| GET, POST | `/v1/journeys/{id}/comments` | Commentaires paginés du plus ancien au plus récent, ajout `{ content }` |
| DELETE | `/v1/journeys/{id}/comments/{commentId}` | Suppression logique par son auteur |

## Architecture

Le cycle d'une requête :

```
requête HTTP
  -> Kernel.handle : Route.find (version, motif, paramètres) puis création du contexte
  -> middlewares globaux (logger, metrics, en-têtes, CORS, rate limit, compression, body)
  -> middlewares des groupes, du plus externe au plus interne (auth, role)
  -> middlewares de la route
  -> contrôleur : validation, Query Builder, Database
  -> send : sérialisation, compression, une seule réponse
  (toute erreur remonte au Kernel et part au format { error: { code, message, details } })
```

Choix :

- **Workspaces npm** : `apps/api` importe `@koma/framework` comme un paquet, mais c'est un lien vers `packages/framework`. Une modification du framework est visible tout de suite, sans publication.
- **`moduleResolution: "bundler"`** : les imports s'écrivent sans extension, comme le permettent tsx en développement et rolldown pour le build. `tsc` ne fait que vérifier les types (`--noEmit`).
- **Vue SQL `journey_stats`** : elle calcule le nombre d'étapes et de commentaires visibles par carnet. La liste peut ainsi trier sur ces nombres avec une simple jointure.
- **Pas de directive de suppression d'erreur TypeScript** dans le projet.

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

Si un autre serveur web (Caddy, Nginx) occupe déjà les ports 80 et 443, on ne lance pas Traefik : le fichier `compose.caddy.yml` ouvre l'API sur `127.0.0.1:8000` seulement, et le serveur web existant fait le HTTPS. C'est le cas de notre déploiement sur `https://nodejs.roarr.fr`, servi par Caddy :

```bash
docker compose -f compose.production.yml -f compose.caddy.yml --env-file .env.production up -d node postgres
```

```
nodejs.roarr.fr {
	reverse_proxy 127.0.0.1:8000
}
```

Les images téléversées sont gardées dans le volume nommé `uploads`, et la base dans `pgdata`.

Pour mettre à jour :

```bash
git pull
docker compose -f compose.production.yml --env-file .env.production up -d --build
```
