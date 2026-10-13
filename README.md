# Propulse — Outil d'audit et de proposition de refonte web

Propulse analyse n'importe quel site web et génère automatiquement une proposition de refonte commerciale avec diagnostic, ROI estimé et devis projet détaillé.

## Architecture

Monorepo [Turborepo](https://turbo.build/) avec 3 applications :

| App | Tech | Port | Rôle |
|-----|------|------|------|
| `apps/web` | Next.js 14 | 3003 | Interface utilisateur |
| `apps/api` | Express + TypeScript | 4000 | API REST + WebSocket |
| `apps/crawler` | Playwright + BullMQ | — | Moteur d'audit (worker) |

## Prérequis

- **Node.js** ≥ 18
- **Redis** (utilisé par BullMQ pour la queue d'audit)
- **Clé API Google PageSpeed Insights** (gratuite) → [console.developers.google.com](https://console.developers.google.com)

## Installation

```bash
# 1. Cloner le projet
git clone https://github.com/PhoeLai/refontelab.git
cd refontelab

# 2. Installer les dépendances (toutes les apps d'un coup)
npm install

# 3. Configurer les variables d'environnement
cp apps/crawler/.env.example apps/crawler/.env
cp apps/api/.env.example     apps/api/.env
cp apps/web/.env.example     apps/web/.env.local
```

Editer `apps/crawler/.env` et renseigner votre clé PSI :
```
PSI_API_KEY=votre_clé_google_pagespeed_ici
```

## Lancer en développement

```bash
# Démarrer Redis (dans un terminal séparé)
redis-server

# Lancer toutes les apps en parallèle
npm run dev
```

Accès :
- **Interface** → http://localhost:3003
- **API** → http://localhost:4000/api

## Lancer les apps séparément

```bash
# API seule
cd apps/api && npm run dev

# Crawler (worker BullMQ) seul
cd apps/crawler && npm run dev

# Front seul
cd apps/web && npm run dev
```

## Fonctionnalités

### Audit de site
Lance une analyse complète en 6 axes :
- **Performance** — Core Web Vitals via Google PageSpeed Insights
- **SEO** — Balises, structure, maillage interne
- **Accessibilité** — Conformité RGAA (axe-core)
- **UX/UI** — Analyse de l'expérience utilisateur
- **Lead Gen** — CTAs, formulaires, parcours de conversion
- **Marque** — Cohérence identité visuelle

### Proposition commerciale
Génère automatiquement :
- Résumé exécutif avec score actuel → score cible
- Diagnostic par axe avec impact business
- ROI estimé (trafic, conversion, risque légal)
- Plans de refonte Essentiel / Complet / Premium

### Devis projet détaillé
Deux options techstack comparées :
- **WordPress + Elementor Pro** — recommandé TPE/PME
- **Next.js + Sanity** — projets complexes haute performance

Chaque option liste toutes les phases (cadrage, design, développement, contenu, recette, formation) avec jours et prix HT basés sur un **TJM de 600 €/jour**.

### Partage
Génère un lien public pour partager la proposition avec le client (lecture seule).

## Variables d'environnement

### `apps/crawler/.env`
```
REDIS_URL=redis://localhost:6379
NODE_ENV=development
PSI_API_KEY=your_google_pagespeed_api_key
```

### `apps/api/.env`
```
PORT=4000
REDIS_URL=redis://localhost:6379
FRONTEND_URL=http://localhost:3003
NODE_ENV=development
```

### `apps/web/.env.local`
```
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:4000
PORT=3003
```

## Structure du projet

```
refontelab/
├── apps/
│   ├── api/          # Express API — routes audit & proposal
│   ├── crawler/      # BullMQ worker — 6 jobs d'analyse en parallèle
│   └── web/          # Next.js — interface audit, rapport, proposition
├── packages/
│   └── types/        # Types TypeScript partagés entre les apps
├── turbo.json
└── package.json
```

## Licence

Projet privé — usage interne.
