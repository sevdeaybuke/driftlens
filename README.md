# DriftLens

**Detect Helm values.yaml config drift across Kubernetes deployments.**

Compare canonical (default) values against customer/environment overrides. Get smart warnings, track drift history, connect to GitHub repos.

## The Problem

When you manage Helm charts for multiple customers or environments, `values.yaml` files drift over time. Upgrades break because someone changed a key, removed a config, or the canonical chart added new required fields. DriftLens catches this before it hits production.

## Features

- **YAML-aware deep diff** — Not just text diff. Understands nested keys, arrays, objects
- **GitHub integration** — Connect repos, browse branches, select files directly
- **Manual paste** — Don't have a repo? Paste your YAML directly
- **Smart warnings** — Image tag mismatches, timezone drift, missing critical configs
- **Drift score** — Single percentage showing how far a config has drifted
- **Snapshot history** — Track drift over time per customer
- **Multi-customer** — One canonical, many customer configs
- **Ad-hoc diff** — Quick compare without saving anything

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |

| Add Repo | Ad-hoc Diff |
|---|---|
| ![Add Repo](docs/screenshots/03-add-repo.png) | ![Ad-hoc Diff](docs/screenshots/04-adhoc-diff.png) |

## Quick Start

```bash
git clone https://github.com/YOUR_USERNAME/driftlens.git
cd driftlens
chmod +x setup.sh
./setup.sh
```

The setup script will:
1. Check Node.js version
2. Walk you through GitHub OAuth App creation
3. Generate a secure JWT secret
4. Install all dependencies

Then run in two terminals:

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

Open http://localhost:5173

## Manual Setup

### 1. Create GitHub OAuth App

Go to https://github.com/settings/developers → **New OAuth App**:

| Field | Value |
|---|---|
| Application name | DriftLens |
| Homepage URL | `http://localhost:5173` |
| Authorization callback URL | `http://localhost:3001/api/auth/github/callback` |

Copy the **Client ID** and generate a **Client Secret**.

### 2. Configure

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` with your values:

```
PORT=3001
NODE_ENV=development
GITHUB_CLIENT_ID=your_client_id_here
GITHUB_CLIENT_SECRET=your_client_secret_here
GITHUB_CALLBACK_URL=http://localhost:3001/api/auth/github/callback
FRONTEND_URL=http://localhost:5173
JWT_SECRET=run_openssl_rand_-hex_32
DB_PATH=./data/driftlens.db
```

Generate a JWT secret:
```bash
openssl rand -hex 32
```

### 3. Install & Run

```bash
cd backend && npm install && npm run dev
# In another terminal:
cd frontend && npm install && npm run dev
```

## Docker Deployment

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with production values

docker compose up -d --build
```

Put behind Nginx/Caddy reverse proxy for HTTPS.

## How It Works

```
1. Sign in with GitHub
2. Add a tracked repo (select canonical values.yaml)
3. Add customers:
   - From a different GitHub repo (their own config repo)
   - Or paste YAML manually
4. Hit "Scan" → see drift score, changes, warnings
5. Track drift over time with snapshot history
```

## Architecture

```
frontend/           React + Vite + React Router
  src/App.jsx       All pages (Dashboard, RepoDetail, AdhocDiff)
  src/hooks/        Auth context (GitHub OAuth)
  src/utils/        API helper

backend/            Express + SQLite + Octokit
  src/index.js      Server entry
  src/db.js         SQLite schema (users, repos, customers, snapshots)
  src/routes/
    auth.js         GitHub OAuth flow
    repos.js        Repo CRUD + GitHub file/branch browsing
    customers.js    Customer CRUD + diff engine + snapshots
  src/utils/
    diff.js         YAML-aware deep diff engine
    github.js       GitHub API (Tree API for fast file listing)
```

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/auth/github` | Start GitHub OAuth |
| GET | `/api/auth/me` | Current user |
| GET | `/api/repos` | List tracked repos |
| POST | `/api/repos` | Add tracked repo |
| GET | `/api/repos/github/repos` | List GitHub repos |
| GET | `/api/repos/github/branches` | List branches |
| GET | `/api/repos/github/files` | List YAML files (Tree API) |
| POST | `/api/customers` | Add customer (github or manual) |
| POST | `/api/customers/:id/scan` | Scan single customer |
| POST | `/api/customers/repo/:id/scan-all` | Scan all customers |
| POST | `/api/customers/diff` | Ad-hoc YAML diff |

## Contributing

PRs welcome! Some ideas:

- [ ] GitHub webhook for auto-scan on push
- [ ] Slack/Teams notifications
- [ ] Version comparison (diff between chart versions)
- [ ] Export to PDF/Confluence
- [ ] GitLab/Bitbucket support
- [ ] Helm chart version detection

## License

AGPL-3.0 — See [LICENSE](LICENSE)

If you use DriftLens as a hosted service, you must open-source your modifications.
Free to self-host, modify, and use internally.
