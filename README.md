# Propulse — Audit de site web automatisé

Propulse analyse automatiquement n'importe quel site web et génère un rapport commercial clé-en-main : score global, diagnostics par axe (SEO, performance, accessibilité, UX/UI, lead gen, marque) et proposition commerciale avec devis estimatif.

**Stack** : Next.js 14 · Express · BullMQ · Redis · Socket.IO · Playwright · TypeScript (Turborepo)

---

## Prérequis

| Outil | Version minimum |
|---|---|
| Node.js | 20+ (22 recommandé) |
| npm | 9+ |
| Redis | 7+ |
| Git | 2.x |

> **WSL2 (Windows)** : Node doit être installé *dans* WSL, pas dans Windows. Utilisez `nvm install 22`.

---

## Installation

```bash
# 1. Cloner le dépôt
git clone https://github.com/PhoeLai/refontelab.git
cd refontelab

# 2. Installer les dépendances (tous les workspaces)
npm install

# 3. Compiler les types partagés
npx tsc -p packages/types/tsconfig.json
```

---

## Variables d'environnement

Créer un fichier `.env.local` à la racine de `apps/api/` :

```env
# Redis (défaut : localhost:6379)
REDIS_URL=redis://localhost:6379

# Frontend URL pour CORS
FRONTEND_URL=http://localhost:3003

# API port (défaut : 4000)
PORT=4000

# Google PageSpeed Insights API key (optionnel — améliore les quotas)
PAGESPEED_API_KEY=your_key_here
```

Créer un fichier `.env.local` à la racine de `apps/web/` :

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_WS_URL=http://localhost:4000
```

---

## Démarrage en développement

### Terminal 1 — API + Worker

```bash
# Démarrer Redis (si pas déjà actif)
redis-server --daemonize yes

# Compiler l'API
cd apps/api
npx tsc --noEmitOnError false

# Démarrer l'API (inclut le worker BullMQ)
node dist/index.js
```

### Terminal 2 — Frontend Next.js

```bash
# Depuis la racine du monorepo
npm run dev --workspace=apps/web
```

L'application est disponible sur **http://localhost:3003**.

---

## Architecture du pipeline d'audit

```
POST /api/audits
      │
      ▼
   BullMQ Queue
      │
      ▼
  audit-worker.ts
      │
      ├─ [1] CRAWL      → Playwright (homepage + 5 pages clés)
      ├─ [2] LIGHTHOUSE → Google PageSpeed Insights API
      │
      └─ [3–7] Parallèle
           ├─ SEO          → analyse HTML statique
           ├─ ACCESSIBILITE → WCAG 2.1 AA heuristique
           ├─ UX_UI        → CTA, formulaires, mobile
           ├─ LEAD_GEN     → tracking, formulaires, chat
           └─ MARQUE       → logo, réseaux, mentions légales
                │
                ▼
           [8] SCORE → score pondéré global (0–100)
```

La progression est diffusée en temps réel via **Redis pub/sub → Socket.IO**.

---

## Commandes utiles

```bash
# Vérification TypeScript (sans build)
npm run type-check

# Build complet
npm run build

# Tests unitaires
npx vitest run apps/api/src/jobs/score.test.ts

# Vérifier que Redis tourne
redis-cli ping   # → PONG

# Vérifier que l'API répond
curl http://localhost:4000/health
```

---

## Structure du projet

```
refontelab/
├── apps/
│   ├── api/                # Express + BullMQ
│   │   └── src/
│   │       ├── index.ts       # Entry point
│   │       ├── jobs/          # Logique par axe d'audit
│   │       ├── workers/       # BullMQ worker
│   │       ├── lib/           # Queue, Redis, store, proposal engine
│   │       └── routes/        # REST API
│   ├── web/                # Next.js 14 (App Router)
│   └── crawler/            # (placeholder — intégré dans jobs/crawl.ts)
├── packages/
│   └── types/              # Types TypeScript partagés
└── .github/
    └── workflows/ci.yml    # GitHub Actions
```

---

## CI/CD

Le workflow GitHub Actions (`.github/workflows/ci.yml`) s'exécute à chaque push sur `main` ou `develop` :

1. **Type-check** — `tsc --noEmit` sur api + web
2. **Tests unitaires** — Vitest sur `score.test.ts`
3. **Lint** — ESLint web
4. **Build** — build complet api + web

---

## Contribuer

```bash
# Branches
git checkout -b feat/ma-fonctionnalite   # nouvelle feature
git checkout -b fix/mon-correctif        # bug fix

# Convention de commits (Conventional Commits)
git commit -m "feat(seo): ajouter la vérification des meta robots"
git commit -m "fix(worker): gérer l'erreur Redis ECONNREFUSED"
git commit -m "docs: mettre à jour le README"
```
