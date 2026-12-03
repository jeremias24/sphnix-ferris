<div align="center">

<img src=".github/social-preview.png" alt="Sphnix Ferris: React 19 + Laravel for Rust starter kit" width="100%">

# Sphnix Ferris

**A full-stack starter kit: React 19 frontend + Laravel for Rust API + MySQL, in Docker.**

Sign-in, a CRUD module with pagination and search, a dashboard, and tests. Clone it and
run one command.

[![CI](https://github.com/jeremias24/sphnix-ferris/actions/workflows/ci.yml/badge.svg)](https://github.com/jeremias24/sphnix-ferris/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Laravel for Rust](https://img.shields.io/badge/Laravel_for_Rust-0.1-FF2D20?logo=laravel&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-1.99%2B-000000?logo=rust&logoColor=white)
![MySQL 8](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

[Quick start](#-quick-start) · [Features](#-features) · [API](#-api) · [Project structure](#-project-structure) · [FAQ](#-troubleshooting)

</div>

---

## Why this exists

[Laravel for Rust](https://laravel.com/rust/docs) brings Laravel's developer experience
(routing, validation, migrations, seeders, a CLI like `artisan`) to Rust. Its starter app
bundles an Inertia frontend in the same project. Many teams want something else:

- a **separate React SPA** and **JSON API**, each in its own folder and container
- **token auth** that mobile apps and other clients can use too
- **MySQL**, which many existing apps already run on

Sphnix Ferris gives you that, already working, with an example module you can copy for your
own features.

## ✨ Features

| | |
|---|---|
| ⚛️ **React 19 + Vite + Tailwind 4** | TypeScript, React Router, Base UI components, dark mode, form validation errors under each field |
| 🦀 **Laravel for Rust API** | Typed handlers, `Valid<T>` validation, schema-builder migrations, seeders, rate limiting |
| 🔐 **Bearer-token auth** | Sanctum-style `{id}\|{secret}` tokens, stored as SHA-256 hashes; login by username or email; 12-hour or "remember me" tokens; logout; change password signs out other devices |
| 🔑 **argon2id passwords** | Compatible with Python's `pwdlib`, so a FastAPI (or other) backend can share the same `users` table |
| 📦 **Inventory example module** | Items with categories, units of measure, stock on hand, search, filters, sorting, pagination, soft delete and restore |
| 📊 **Dashboard endpoint** | KPIs, items to reorder, stock value by category, recent activity |
| 🐳 **One-command Docker setup** | MySQL 8.4, Redis 8, hot reload for both Rust and React, compiled dependencies cached between restarts |
| ✅ **Tests and CI** | HTTP feature tests (`cargo test`), clippy, rustfmt, frontend type-check, lint, format and build on GitHub Actions |

## 🚀 Quick start

**You need:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker
Engine with Compose v2.24+) and Git. Rust and Node run inside the containers, so you don't
install them.

```bash
git clone https://github.com/jeremias24/sphnix-ferris.git
cd sphnix-ferris
./setup.sh
```

`setup.sh` does the following:

1. Copies the three `.env.example` files to `.env`.
2. Generates the Laravel `APP_KEY`.
3. Builds and starts the containers.
4. Waits for the API. The **first start compiles every Rust dependency, which takes 5-10
   minutes**. Later starts take seconds.
5. Creates the tables and demo data, and prints the `admin` password.

Then open **http://localhost:3020** and sign in as `admin`.

| Service | URL |
|---|---|
| React app | http://localhost:3020 |
| API | http://localhost:9400/api/v1 (health check: http://localhost:9400/up) |
| MySQL | `localhost:3307`, database `sphnix`, user `sphnix`, password `secret` (change it in `.env`) |

<details>
<summary><b>Windows users</b></summary>

Run the commands in a **WSL 2** terminal (Ubuntu), with the repository cloned inside WSL
(for example `~/projects`), not under `C:\`. File watching and Rust builds are much faster
there. Docker Desktop needs "Use the WSL 2 based engine" turned on.

</details>

<details>
<summary><b>Manual setup (without setup.sh)</b></summary>

```bash
cp .env.example .env
cp src/backend/.env.example src/backend/.env
cp src/frontend/.env.example src/frontend/.env

# APP_KEY: 32 random bytes, base64
sed -i "s|^APP_KEY=$|APP_KEY=base64:$(head -c 32 /dev/urandom | base64)|" src/backend/.env

docker compose up -d --build
docker logs -f sphnix-ferris-api        # wait for "Server running at http://0.0.0.0:8000"
docker exec -it sphnix-ferris-api laravel migrate --seed
```

</details>

<details>
<summary><b>Use a MySQL server you already run in Docker</b></summary>

If MySQL already runs in another container, use it instead of the bundled one. In the root
`.env`:

```env
COMPOSE_FILE=docker-compose.yml:docker-compose.shared-mysql.yml
SHARED_MYSQL_NETWORK=mysql-network   # the Docker network that MySQL container is on
DB_HOST=mysql                        # that MySQL container's name
DB_DATABASE=sphnix
DB_USERNAME=sphnix
DB_PASSWORD=your-password
```

The database and user must already exist. The migrations add tables next to yours. If a
`users` table already exists with the columns below, it's used as it is (see
[Sharing users with another backend](#-sharing-users-with-another-backend)).

> ⚠️ On a shared database never run `laravel migrate:fresh`. It drops **every** table in the
> database, not just this project's.

</details>

## 🧭 Project structure

```
sphnix-ferris/
├── setup.sh                          one-command setup
├── docker-compose.yml                web + api + mysql + redis
├── docker-compose.shared-mysql.yml   optional: use an existing MySQL container
├── docker/
│   ├── backend/Dockerfile            Rust + Node (nodemon) + Laravel CLI
│   └── mysql/init/                   lets the app user create test databases
└── src/
    ├── backend/                      Laravel for Rust API
    │   ├── src/
    │   │   ├── app.rs                app configuration: routing, password rules
    │   │   ├── routes/api.rs         every /api/v1 route
    │   │   ├── http/handlers/        session, password, items, dashboard
    │   │   ├── http/guards.rs        bearer-token guard
    │   │   ├── http/resources.rs     JSON shapes (camelCase)
    │   │   └── models/               User, PersonalAccessToken, Item, Uom, ItemCategory
    │   ├── database/migrations/
    │   ├── database/seeders/         admin login + demo catalog
    │   └── tests/                    HTTP feature tests
    └── frontend/                     React 19 SPA
        └── src/
            ├── features/             auth, items, dashboard (API calls live here)
            ├── pages/                Login, Dashboard, Items, Item form, Profile, Change password
            ├── components/           form fields, table, dialogs, toasts, tabs …
            └── lib/http.ts           fetch wrapper that adds the bearer token
```

If you know Laravel PHP, here's where things moved:

| Laravel PHP | Here (`src/backend`) |
|---|---|
| `routes/api.php` | `src/routes/api.rs` |
| Controllers | `src/http/handlers/*.rs` |
| Form requests | `#[laravel::input]` structs in the handler files |
| API resources | `src/http/resources.rs` |
| `app/Models` | `src/models/` |
| `php artisan …` | `laravel …` |
| Sanctum | `src/http/guards.rs` + `PersonalAccessToken` |

## 📡 API

Base URL: `/api/v1`. Every route except `/login` needs `Authorization: Bearer <token>`.

| Method | Path | Description |
|---|---|---|
| `POST` | `/login` | `{ username, password, remember }` → `{ data: user, token }`. `username` may be an email. 5 attempts/min |
| `POST` | `/verify-token` | The signed-in user. `401` means not signed in |
| `POST` | `/logout` | Revokes the current token |
| `POST` | `/change-password` | `{ current_password, password, password_confirmation }`. Signs out other devices. 5/min |
| `GET` | `/dashboard` | KPIs, reorder list, value by category, recent activity |
| `GET` | `/items` | `?search=&item_category_id=&tracking_type=&active=&trashed=with\|only&sort_by=&sort_dir=&per_page=&page=` |
| `GET` | `/items/options` | Categories, units and tracking types for forms |
| `GET` | `/items/{id}` | One item |
| `POST` | `/items` | Create (`201`) |
| `PUT` | `/items/{id}` | Update |
| `DELETE` | `/items/{id}` | Soft delete. `422` while the item has stock on hand |
| `PATCH` | `/items/{id}/restore` | Undo a delete |

Validation errors use Laravel's format, so any Laravel-aware client handles them:

```json
{
  "message": "The name field is required. (and 1 more error)",
  "errors": { "name": ["The name field is required."], "baseUomId": ["The base unit of measure field is required."] }
}
```

Try it with curl:

```bash
TOKEN=$(curl -s -X POST localhost:9400/api/v1/login -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"<the generated password>"}' | jq -r .token)

curl -s localhost:9400/api/v1/items -H "Authorization: Bearer $TOKEN" | jq
```

## 🔐 Sharing users with another backend

The `users` table uses the schema of a FastAPI + Tortoise ORM app, and passwords are
**argon2id**, the format Python's [`pwdlib`](https://github.com/frankie567/pwdlib) writes.
This means:

- People can sign in to this app with accounts created by the other backend, and the other way round.
- The users migration **only creates `users` when it doesn't exist**, so an existing table is left as it is.
- Point both backends at the same database and they share accounts. Each keeps its own sessions.

On a fresh database, the migration creates the same columns: `username`, `email`,
`password_hash`, `first_name`, `last_name`, `employee_no`, `is_active`, and the rest.

## 🛠️ Everyday commands

```bash
# Backend (like php artisan)
docker exec -it sphnix-ferris-api laravel route:list
docker exec -it sphnix-ferris-api laravel make:migration create_orders_table
docker exec -it sphnix-ferris-api laravel migrate
docker exec -it sphnix-ferris-api laravel db:seed
docker exec -it sphnix-ferris-api cargo test
docker exec -it sphnix-ferris-api cargo clippy --all-targets
docker logs -f sphnix-ferris-api

# Frontend
docker exec -it sphnix-ferris-web npm run check     # types, lint, format
docker exec -it sphnix-ferris-web npm run build

# Stack
docker compose ps
docker compose down          # stop (data is kept)
docker compose down -v       # stop and DELETE the database and build caches
```

Saving a `.rs` file, `Cargo.toml` or `src/backend/.env` makes the API rebuild and restart
by itself. React changes hot-reload in the browser.

### Add your own module

The `items` module is the example to copy:

1. Add a migration: `laravel make:migration create_orders_table`.
2. Add a model in `src/models/` and export it from `src/models/mod.rs`.
3. Add a handler file in `src/http/handlers/` (`index`, `show`, `store`, `update`, `destroy`).
4. Add the routes in `src/routes/api.rs`, inside the authenticated group.
5. On the frontend, add `src/features/orders/api.ts`, the pages, and a route in `src/app/router.tsx`.
6. Add a test in `src/backend/tests/`.

The installed framework docs are bundled with the crate. Run
`docker exec sphnix-ferris-api .agents/skills/writing-laravel-rust-apps/scripts/docs-path.sh`
to find them.

## 🧪 Tests

```bash
docker exec -it sphnix-ferris-api cargo test
```

Each test gets its own copy of the database (`sphnix_1`, `sphnix_2`, …), so tests run in
parallel and never touch your data. The bundled MySQL lets the app user create those copies.
With your own MySQL server, grant it: ``GRANT ALL ON `sphnix\_%`.* TO 'sphnix'@'%';``

GitHub Actions runs the backend tests, clippy and rustfmt, and the frontend type-check, lint,
format and build, on every push and pull request.

## ❓ Troubleshooting

<details>
<summary><b>The first start takes very long</b></summary>

That's normal. Cargo compiles the whole framework once, which takes 5-10 minutes. The
`cargo-build` and `cargo-registry` volumes keep the result, so restarts take seconds. Follow
the progress with `docker logs -f sphnix-ferris-api`.

</details>

<details>
<summary><b>Port already in use</b></summary>

Change `WEB_PORT`, `API_PORT` or `DB_PORT` in the root `.env`, then `docker compose up -d`.

</details>

<details>
<summary><b>Login says "Vite could not reach http://api:8000 (502)"</b></summary>

The API is still compiling or has crashed. Check `docker logs sphnix-ferris-api`.

</details>

<details>
<summary><b>Edits to src/frontend/.env don't apply</b></summary>

Vite reads them at startup only. Run `docker restart sphnix-ferris-web`.

</details>

<details>
<summary><b>Permission denied on target/ or node_modules/</b></summary>

Set `UID` and `GID` in the root `.env` to the output of `id -u` and `id -g`, then run
`docker compose up -d --build`. `setup.sh` does this for you.

</details>

## 🗺️ Roadmap

- [ ] Roles and permissions (policies)
- [ ] Password reset by email
- [ ] Production Dockerfiles (release build + static frontend behind nginx)
- [ ] Stock movements (receive, issue, transfer)

Ideas and pull requests are welcome.

## 🤝 Contributing

1. Fork the repo and create a branch: `git checkout -b feature/my-change`.
2. Make your change with a test, then run `cargo test`, `cargo clippy` and `npm run check`.
3. Open a pull request describing what changed and why.

## ⚠️ Status

Laravel for Rust is in **beta**. Releases before 1.0 may include breaking changes, so
`Cargo.lock` pins the exact version this template was tested with (`laravel-rust 0.1.5`).

## 📄 License

[MIT](LICENSE). Use it for anything, including commercial projects.

---

<div align="center">

If this template saved you time, please ⭐ **star the repo** so other developers can find it.

**Keywords:** Laravel Rust starter kit · React Laravel Rust template · Rust REST API boilerplate ·
full-stack Rust · React 19 + Rust · Laravel for Rust MySQL · Docker Rust React

</div>
