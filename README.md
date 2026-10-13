# RefonteLab / Propulse

Outil d'audit automatique de sites web et de génération de propositions commerciales de refonte.

## Stack

- **Frontend**: Next.js 14 + TypeScript + Tailwind CSS + Zustand
- **API**: Node.js + Express + Socket.IO
- **Worker**: Playwright + BullMQ
- **Storage**: Redis (90j TTL, pas de base SQL en MVP)

## Prérequis

- Node.js 18+
- Docker (pour Redis)
- Chromium installé (ou Google Chrome)

## Installation

```bash
# 1. Cloner et installer les dépendances
npm install

# 2. Copier les fichiers d'environnement
cp apps/api/.env.example apps/api/.env
cp apps/crawler/.env.example apps/crawler/.env
cp apps/web/.env.example apps/web/.env.local

# 3. Lancer Redis
docker compose up -d

# 4. (Optionnel) Ajouter une clé PageSpeed Insights
# Dans apps/crawler/.env :
# PAGESPEED_API_KEY=votre_cle
# Sans clé, les appels PSI fonctionnent mais avec un rate limit strict
```

## Démarrage

```bash
npm run dev
```

- Frontend: http://localhost:3000
- API: http://localhost:4000

## Variables d'environnement

### apps/api/.env
| Variable | Valeur par défaut | Description |
|----------|-------------------|-------------|
| PORT | 4000 | Port du serveur API |
| REDIS_URL | redis://localhost:6379 | URL Redis |
| FRONTEND_URL | http://localhost:3000 | Pour les CORS |

### apps/crawler/.env
| Variable | Valeur par défaut | Description |
|----------|-------------------|-------------|
| REDIS_URL | redis://localhost:6379 | URL Redis |
| PAGESPEED_API_KEY | (vide) | Clé Google PSI (optionnel) |
| PLAYWRIGHT_BROWSERS_PATH | /opt/pw-browsers | Path Chromium |

### apps/web/.env.local
| Variable | Valeur par défaut | Description |
|----------|-------------------|-------------|
| NEXT_PUBLIC_API_URL | http://localhost:4000/api | URL de l'API |
| NEXT_PUBLIC_SOCKET_URL | http://localhost:4000 | URL Socket.IO |

## Axes d'audit

| Axe | Poids | Description |
|-----|-------|-------------|
| Performance | 25% | Core Web Vitals via Google PageSpeed Insights |
| SEO | 20% | On-page: title, meta, H1, images, sitemap, schema |
| UX/UI | 20% | Navigation, CTA, responsive, formulaires |
| Accessibilité | 15% | WCAG 2.1 A/AA via axe-core |
| Lead Gen | 10% | Trackers, chat, formulaires, friction |
| Marque | 10% | Légales, HTTPS, favicon, identité |
| RGE | bonus | Certification RGE (optionnel, actif si activé) |

## Structure

```
refontelab/
├── apps/
│   ├── api/          # Express + Socket.IO
│   ├── crawler/      # BullMQ workers + Playwright
│   └── web/          # Next.js frontend
├── packages/
│   └── types/        # Types TypeScript partagés
└── docker-compose.yml
```

## Clé PageSpeed Insights (recommandé)

Sans clé API, Google PSI autorise ~25 requêtes/100s. Pour un usage intensif :

1. https://console.developers.google.com/
2. Activer "PageSpeed Insights API"
3. Créer une clé API → ajouter dans `apps/crawler/.env`
