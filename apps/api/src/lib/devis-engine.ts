/**
 * Génère un devis projet complet avec deux options techstack :
 *   - WordPress (Elementor Pro / ACF)
 *   - Fullstack (Next.js + CMS headless)
 *
 * Chaque option liste toutes les phases avec jours min/max et prix.
 * TJM = 600 €/jour (hors hébergement et licences tierces).
 */
import type {
  AuditResult,
  DevisProjet,
  DevisOption,
  DevisLigne,
  DevisPhase,
  DevisTimeline,
  TimelinePhase,
  AxisName,
} from '@refontelab/types'

const TJM = 600

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ligne(
  poste: string,
  detail: string,
  joursMin: number,
  joursMax: number,
  phase: DevisPhase,
): DevisLigne {
  return {
    poste,
    detail,
    joursMin,
    joursMax,
    prixMin: Math.round(joursMin * TJM),
    prixMax: Math.round(joursMax * TJM),
    phase,
  }
}

function totalOption(lignes: DevisLigne[]): Pick<DevisOption, 'totalJoursMin' | 'totalJoursMax' | 'totalPrixMin' | 'totalPrixMax'> {
  const joursMin = lignes.reduce((s, l) => s + l.joursMin, 0)
  const joursMax = lignes.reduce((s, l) => s + l.joursMax, 0)
  return {
    totalJoursMin: joursMin,
    totalJoursMax: joursMax,
    totalPrixMin: joursMin * TJM,
    totalPrixMax: joursMax * TJM,
  }
}

// ─── Lignes communes (présentes dans les deux options) ────────────────────────

function lignesCadrage(): DevisLigne[] {
  return [
    ligne('Atelier de lancement', 'Kick-off, présentation équipe, planning, outils de collaboration (Notion/Drive)', 0.5, 0.5, 'cadrage'),
    ligne('Recueil des exigences client', 'Interviews parties prenantes, formulaire de brief détaillé, objectifs business, personas, benchmark concurrentiel', 1.5, 2, 'cadrage'),
    ligne('Spécifications fonctionnelles', 'Arborescence validée, parcours utilisateurs, liste des fonctionnalités, contraintes techniques', 1, 2, 'cadrage'),
    ligne('Audit du contenu existant', 'Inventaire des pages actuelles, textes à conserver/réécrire, images, documents, vidéos', 0.5, 1, 'cadrage'),
  ]
}

function lignesContenuClient(nbPages: number): DevisLigne[] {
  return [
    ligne('Récupération et tri du contenu', 'Collecte des textes, photos, logos, documents fournis par le client ; vérifications droits et formats', 0.5, 1, 'contenu'),
    ligne(`Intégration du contenu dans le CMS`, `Saisie et mise en forme du contenu client sur ${nbPages} pages types dans le CMS`, Math.round(nbPages * 0.3), Math.round(nbPages * 0.5), 'contenu'),
  ]
}

function lignesValidation(): DevisLigne[] {
  return [
    ligne('Validation maquettes (2 cycles)', 'Présentation des maquettes, collecte des retours client, intégration des modifications (2 rounds max)', 1, 1.5, 'recette'),
    ligne('Validation intégration (2 cycles)', 'Présentation du site intégré, retours client, corrections avant recette finale (2 rounds max)', 1, 1.5, 'recette'),
    ligne('Réunions de suivi projet', 'Points hebdomadaires (30 min), compte-rendus partagés, gestion des demandes de changement', 1, 2, 'cadrage'),
  ]
}

function lignesRecette(): DevisLigne[] {
  return [
    ligne('Tests qualité & recette', 'Navigation, formulaires, responsive, performances, accessibilité', 1, 1.5, 'recette'),
    ligne('Mise en production', 'Déploiement, redirection 301, configuration DNS/SSL, monitoring', 0.5, 1, 'recette'),
  ]
}

// ─── Lignes conditionnelles selon les axes en défaut ─────────────────────────

/**
 * Lignes UX/UI — structurées selon les bonnes pratiques 2025 :
 * Discovery → IA → Wireframes → Design System → Maquettes → Tests → Handoff
 *
 * @param level
 *   'partial'  — score ux_ui 65–79 : ajustements visuels, pas de refonte complète
 *   'standard' — score ux_ui 40–64 : refonte UI complète avec design system léger
 *   'full'     — score ux_ui < 40  : refonte UX/UI complète avec research & tests
 */
function lignesDesign(level: 'partial' | 'standard' | 'full'): DevisLigne[] {
  if (level === 'partial') {
    // Refonte cosmétique : charte existante insuffisante, pas de refonte UX
    return [
      ligne('Audit UX heuristique', 'Évaluation des 10 heuristiques de Nielsen, identification des frictions majeures dans les parcours existants', 0.5, 1, 'design'),
      ligne('Refonte visuelle (charte & composants)', 'Mise à jour typographies, palette, espacements ; cohérence visuelle cross-pages ; export tokens Figma', 1.5, 2, 'design'),
      ligne('Maquettes UI (3 pages clés)', 'Home, page service/produit, contact — desktop + mobile (375px)', 1.5, 2, 'design'),
      ligne('Handoff Figma', 'Specs développeur, annotations composants, export assets (SVG, WebP)', 0.5, 0.5, 'design'),
    ]
  }

  if (level === 'standard') {
    // Refonte UI complète : nouveau design system, maquettes multi-pages, pas de user research approfondi
    return [
      ligne('Audit UX heuristique + analytics', 'Évaluation heuristique (Nielsen), analyse Google Analytics / Hotjar (heatmaps, funnels, enregistrements de sessions), identification des opportunités', 1, 1.5, 'design'),
      ligne('Atelier brief design', 'Workshop références visuelles (moodboard), positionnement de marque, attentes graphiques, contraintes techniques', 0.5, 1, 'design'),
      ligne("Arborescence & architecture de l'information", "Sitemap optimisé, hiérarchie des contenus, parcours utilisateurs principaux (customer journey map)", 1, 1.5, 'design'),
      ligne('Wireframes UX (basse fidélité)', 'Zoning desktop + mobile-first pour 5–8 pages types, validation client avant le visuel', 1.5, 2, 'design'),
      ligne('Design system léger', 'Tokens (couleurs, typographies, espacements, rayons), bibliothèque de composants Figma (boutons, formulaires, cartes, navigation)', 2, 3, 'design'),
      ligne('Maquettes UI haute fidélité', '5–8 pages types en desktop (1280px) + mobile (375px) + tablette (768px), dark/light si besoin', 3, 4, 'design'),
      ligne('Prototype interactif & validation', 'Prototype Figma cliquable pour validation client (2 cycles de retours inclus)', 1, 1.5, 'design'),
      ligne('Handoff design → développement', 'Figma Dev Mode activé, annotations techniques, redlines, export assets optimisés, documentation composants', 0.5, 1, 'design'),
    ]
  }

  // level === 'full' : refonte UX/UI profonde, avec user research et tests utilisateurs
  return [
    // ── Phase 1 : Discovery & Research ──────────────────────────────────────
    ligne('User research qualitatif', "3\u20135 interviews utilisateurs (guide d'entretien, verbatims, synthèse insights) + analyse des avis clients existants", 2, 3, 'cadrage'),
    ligne('Analyse data & comportementale', 'Audit Google Analytics 4 (segments, funnels, pages de sortie), Hotjar (heatmaps, session recordings, polls), benchmark 3–5 concurrents directs', 1.5, 2, 'cadrage'),
    ligne('Personas & Jobs-to-be-done', 'Création de 2–3 personas validés, cartographie des JTBD, matrice besoins/douleurs', 1, 1.5, 'design'),
    // ── Phase 2 : Architecture & UX ─────────────────────────────────────────
    ligne('Cartographie des parcours (Customer Journey Map)', 'Parcours actuels vs. parcours cibles, identification des points de friction, opportunités de conversion', 1, 1.5, 'design'),
    ligne("Architecture de l'information", 'Card sorting (ouvert + fermé), tree testing si nécessaire, sitemap optimisé, taxonomie des contenus', 1.5, 2, 'design'),
    ligne('Wireframes UX annotés', 'Wireframes basse fidélité desktop + mobile-first pour toutes les pages (8–12 templates), flux de navigation complets, annotations UX', 2.5, 3.5, 'design'),
    // ── Phase 3 : Design System ──────────────────────────────────────────────
    ligne('Design system complet (Figma)', 'Tokens de design (couleurs, typographie, espacements, ombres, radius — variables Figma), atomic design (atomes → molécules → organismes), documentation composants, variantes états (default/hover/focus/disabled/error)', 3, 4, 'design'),
    // ── Phase 4 : UI & Prototypage ───────────────────────────────────────────
    ligne('Maquettes UI haute fidélité', 'Toutes les pages (8–15 templates) en 3 breakpoints : desktop 1280px + tablette 768px + mobile 375px. Micro-interactions documentées, guidelines animations (prefers-reduced-motion)', 4, 6, 'design'),
    ligne('Prototype interactif navigable', 'Prototype Figma haute fidélité, flux complets testables sans développement', 1, 1.5, 'design'),
    // ── Phase 5 : Tests utilisateurs ────────────────────────────────────────
    ligne("Tests d'utilisabilité (modérés)", '3\u20135 sessions de tests avec utilisateurs réels (guide de test, enregistrements, rapport de synthèse, recommandations priorisées)', 2, 3, 'recette'),
    ligne('Itérations post-tests', 'Ajustements maquettes suite aux tests, validation des corrections avec 1 cycle de retours client', 1, 1.5, 'design'),
    // ── Phase 6 : Handoff ────────────────────────────────────────────────────
    ligne("Handoff design → développement", "Figma Dev Mode, annotations techniques complètes, spécifications d'accessibilité (contrastes WCAG 2.2 AA, ordre de lecture, focus visible), export assets optimisés (SVG, WebP), session de passation avec les développeurs", 1, 1.5, 'design'),
  ]
}

/** Détermine le niveau de refonte UX/UI en fonction des scores */
function getDesignLevel(scores: Record<string, number>): 'partial' | 'standard' | 'full' {
  const uxScore = scores.ux_ui ?? 100
  const marqueScore = scores.marque ?? 100
  const minScore = Math.min(uxScore, marqueScore)
  if (minScore < 40) return 'full'
  if (minScore < 65) return 'standard'
  return 'partial'
}

function lignesSeo(seoScore: number): DevisLigne[] {
  const heavy = seoScore < 50
  const lines = [
    ligne('Audit SEO complet', 'Crawl Screaming Frog/Ahrefs : balises, canonical, sitemap.xml, robots.txt, données structurées (Schema.org), Core Web Vitals SEO, maillage interne, détection duplicate content', 1, 1.5, 'optimisation'),
    ligne('Stratégie de mots-clés', 'Recherche sémantique (volume, intention, concurrence), clustering thématique, mapping pages/mots-clés, opportunités de longue traîne', heavy ? 1.5 : 1, heavy ? 2 : 1.5, 'optimisation'),
    ligne('Optimisation on-page', `Titles (55–60 car.), meta descriptions (150–160 car.), Hn structurés, alt attributs images, maillage interne optimisé${heavy ? ', refonte complète des URLs + redirections 301' : ''}`, heavy ? 2 : 1, heavy ? 3 : 1.5, 'contenu'),
    ligne('Données structurées (Schema.org)', 'Balisage JSON-LD : Organization, LocalBusiness, BreadcrumbList, FAQPage, Product/Service selon le secteur — validation Google Rich Results', 0.5, 1, 'optimisation'),
  ]
  if (heavy) {
    lines.push(ligne('Rédaction SEO (5–8 pages stratégiques)', 'Pages piliers réécrites avec ciblage sémantique (TF-IDF), cocon sémantique, structure E-E-A-T', 2.5, 4, 'contenu'))
    lines.push(ligne('Stratégie netlinking', "Audit des backlinks existants (disavow si toxiques), plan d'acquisition de liens (partenaires, presse, annuaires sectoriels)", 1, 1.5, 'optimisation'))
  }
  return lines
}

function lignesPerf(perfScore: number): DevisLigne[] {
  const heavy = perfScore < 50
  const lines = [
    ligne('Audit performance (Core Web Vitals)', 'PageSpeed Insights + WebPageTest : LCP, CLS, INP, TTFB, FCP, TBT — analyse desktop + mobile, waterfall réseau, identification des ressources bloquantes', 0.5, 1, 'optimisation'),
    ligne('Optimisation des ressources', `Images WebP/AVIF + srcset responsive, lazy loading natif, compression CSS/JS (minify + tree-shaking), fonts subsetting + font-display:swap${heavy ? ", audit et remplacement du prestataire d’hébergement" : ''}`, heavy ? 2 : 1, heavy ? 3 : 1.5, 'optimisation'),
  ]
  if (heavy) {
    lines.push(ligne('Stratégie de cache & CDN', 'Configuration cache navigateur (Cache-Control, ETag), mise en place CDN (Cloudflare/BunnyCDN), prefetch/preconnect DNS, HTTP/2 ou HTTP/3', 1, 1.5, 'optimisation'))
    lines.push(ligne('Optimisation serveur & base de données', `Activation OPcache PHP, Redis object cache, optimisation des requêtes SQL, configuration gzip/brotli, TLS 1.3`, 1, 1.5, 'optimisation'))
  }
  return lines
}

function lignesAccessibilite(): DevisLigne[] {
  return [
    ligne('Mise en conformité RGAA', 'Contrastes, alt, focus, ordre de lecture, formulaires accessibles', 1.5, 2.5, 'optimisation'),
  ]
}

function lignesLeadGen(score: number): DevisLigne[] {
  const heavy = score < 50
  const lines = [
    ligne('Audit conversion (CRO)', 'Analyse du tunnel de conversion actuel, identification des points de fuite, heatmaps des pages clés, benchmark CTR boutons/formulaires', 0.5, 1, 'optimisation'),
    ligne('Optimisation des CTA & formulaires', `CTA contextuels (above the fold, fin d'article, sidebar), formulaires en multi-étapes si > 4 champs, intégration CRM/Brevo/Mailchimp, confirmation + relance automatique`, heavy ? 2 : 1, heavy ? 3 : 1.5, 'developpement'),
  ]
  if (heavy) {
    lines.push(ligne('Landing page dédiée conversion', 'Page sans navigation (squeeze page), A/B testing prévu, tracking événementiel GA4 (form_submit, cta_click, scroll_depth)', 1.5, 2, 'developpement'))
    lines.push(ligne('Stratégie de réassurance', 'Avis clients (schema Review), logos partenaires/certifications, compteurs de réalisations, FAQ conversion, preuve sociale dynamique', 0.5, 1, 'developpement'))
    lines.push(ligne('Suivi & analytics de conversion', 'Mise en place Google Tag Manager, événements GA4 personnalisés, tableau de bord conversion (taux, coût par lead), paramétrage Looker Studio', 1, 1.5, 'optimisation'))
  }
  return lines
}

function lignesMarque(): DevisLigne[] {
  return [
    ligne('Identité visuelle & charte', 'Logo, palette, typographies, iconographie, guidelines usage', 2, 3, 'design'),
  ]
}


// ─── Timeline / planning ─────────────────────────────────────────────────────

const PHASE_META: Record<DevisPhase, { label: string; color: string; order: number }> = {
  cadrage:       { label: 'Cadrage & Brief',       color: '#60a5fa',   order: 1 },
  design:        { label: 'Design UI/UX',           color: '#c084fc', order: 2 },
  developpement: { label: 'Développement',           color: '#6366f1', order: 3 },
  contenu:       { label: 'Contenu & SEO',           color: '#facc15', order: 4 },
  optimisation:  { label: 'Optimisation',            color: '#fb923c', order: 5 },
  recette:       { label: 'Recette & Validation',    color: '#4ade80',  order: 6 },
  formation:     { label: 'Formation & Livraison',   color: '#2dd4bf',   order: 7 },
}

// Séquence et chevauchements réalistes des phases
const PHASE_SEQUENCE: { phase: DevisPhase; canOverlapWith?: DevisPhase }[] = [
  { phase: 'cadrage' },
  { phase: 'design' },
  { phase: 'developpement' },
  { phase: 'contenu',       canOverlapWith: 'developpement' },
  { phase: 'optimisation',  canOverlapWith: 'developpement' },
  { phase: 'recette' },
  { phase: 'formation',     canOverlapWith: 'recette' },
]

function jrsToWeeks(jours: number): number {
  return Math.max(1, Math.ceil(jours / 5))
}

function buildTimeline(lignes: DevisLigne[]): DevisTimeline {
  // Agréger les jours par phase
  const phaseJours: Partial<Record<DevisPhase, { min: number; max: number }>> = {}
  for (const l of lignes) {
    if (!phaseJours[l.phase]) phaseJours[l.phase] = { min: 0, max: 0 }
    phaseJours[l.phase]!.min += l.joursMin
    phaseJours[l.phase]!.max += l.joursMax
  }

  const phases: TimelinePhase[] = []
  // phaseEndWeek tracks where each phase ends so overlapping phases can reference it
  const phaseEndWeek: Partial<Record<DevisPhase, number>> = {}
  // cursor tracks the next available start week for non-overlapping phases
  let cursor = 1
  // maxEndWeek tracks the furthest end among overlapping phases, so the next sequential phase starts after all of them
  let maxEndWeek = 0

  for (const seq of PHASE_SEQUENCE) {
    const jours = phaseJours[seq.phase]
    if (!jours) continue

    const durationWeeks = jrsToWeeks((jours.min + jours.max) / 2)

    let startWeek: number
    if (seq.canOverlapWith && phaseEndWeek[seq.canOverlapWith] !== undefined) {
      // Phase parallèle : commence pendant la dernière tiers de la phase parente
      const parentEnd = phaseEndWeek[seq.canOverlapWith]!
      const parentStart = phases.find(p => p.phase === seq.canOverlapWith)!.startWeek
      const parentDuration = parentEnd - parentStart + 1
      // Commence au 2/3 de la phase parente (overlap réaliste)
      startWeek = parentStart + Math.floor(parentDuration * 2 / 3)
    } else {
      // Phase séquentielle : commence après tout ce qui précède
      startWeek = Math.max(cursor, maxEndWeek + 1)
    }

    const endWeek = startWeek + durationWeeks - 1

    const phaseMilestones: string[] = []
    if (seq.phase === 'cadrage')       phaseMilestones.push('Validation du brief')
    if (seq.phase === 'design')        phaseMilestones.push('Validation maquettes')
    if (seq.phase === 'developpement') phaseMilestones.push('Recette interne')
    if (seq.phase === 'recette')       phaseMilestones.push('Livraison client')

    phases.push({
      phase: seq.phase,
      label: PHASE_META[seq.phase].label,
      startWeek,
      endWeek,
      joursMin: jours.min,
      joursMax: jours.max,
      color: PHASE_META[seq.phase].color,
      milestones: phaseMilestones,
    })

    phaseEndWeek[seq.phase] = endWeek

    if (!seq.canOverlapWith) {
      // Phase séquentielle : avancer le curseur
      cursor = endWeek + 1
      maxEndWeek = endWeek
    } else {
      // Phase parallèle : mettre à jour le max pour que la prochaine séquentielle
      // démarre après toutes les phases parallèles
      maxEndWeek = Math.max(maxEndWeek, endWeek)
    }
  }

  const totalWeeks = Math.max(...phases.map(p => p.endWeek), 1)

  // Jalons globaux
  const milestones: { week: number; label: string }[] = [
    { week: 1, label: 'Kick-off' },
  ]
  const designPhase   = phases.find(p => p.phase === 'design')
  const devPhase      = phases.find(p => p.phase === 'developpement')
  const recettePhase  = phases.find(p => p.phase === 'recette')
  if (designPhase)  milestones.push({ week: designPhase.endWeek,  label: 'Maquettes validées' })
  if (devPhase)     milestones.push({ week: devPhase.endWeek,     label: 'Dev terminé' })
  if (recettePhase) milestones.push({ week: recettePhase.endWeek, label: '🚀 Mise en ligne' })

  return { phases, totalWeeks, milestones }
}

// ─── Option WordPress ─────────────────────────────────────────────────────────

function buildWordPressOption(axes: AxisName[], scores: Record<string, number>): DevisOption {
  const hasPerf   = axes.includes('performance')
  const hasSeo    = axes.includes('seo')
  const hasAccess = axes.includes('accessibilite')
  const hasLead   = axes.includes('lead_gen')
  const hasMarque = axes.includes('marque')

  const lignes: DevisLigne[] = [
    ...lignesCadrage(),
    ...lignesDesign(getDesignLevel(scores)),
    ligne('Intégration WordPress', 'Installation, thème premium (Astra/GeneratePress), Elementor Pro, ACF', 1, 1.5, 'developpement'),
    ligne('Développement pages', 'Intégration des maquettes, composants réutilisables, responsive', 3, 5, 'developpement'),
    ligne('Configuration CMS', 'Types de contenus personnalisés, champs ACF, menu, médias', 0.5, 1, 'developpement'),
    ligne('Plugins essentiels', 'SEO (Rank Math), cache (WP Rocket), sécurité (Wordfence), RGPD', 0.5, 1, 'developpement'),
    ...lignesContenuClient(8),
    ...(hasSeo    ? lignesSeo(scores.seo ?? 60)          : []),
    ...(hasPerf   ? lignesPerf(scores.performance ?? 60) : []),
    ...(hasAccess ? lignesAccessibilite()                 : []),
    ...(hasLead   ? lignesLeadGen(scores.lead_gen ?? 60) : []),
    ...(hasMarque ? lignesMarque()                        : []),
    ligne('Formation client', 'Prise en main WordPress, gestion des contenus (2h)', 0.5, 0.5, 'formation'),
    ...lignesValidation(),
    ...lignesRecette(),
  ]

  const totaux = totalOption(lignes)

  return {
    techStack: 'wordpress',
    label: 'WordPress + Elementor Pro',
    description: 'Idéal pour les TPE/PME qui souhaitent gérer leur contenu en autonomie. Déploiement rapide, grande communauté, coûts de maintenance maîtrisés.',
    recommended: true,
    lignes,
    ...totaux,
    delaiSemaines: totaux.totalJoursMax <= 15 ? '6–8 semaines' : totaux.totalJoursMax <= 25 ? '8–12 semaines' : '12–16 semaines',
    timeline: buildTimeline(lignes),
  }
}

// ─── Option Fullstack ─────────────────────────────────────────────────────────

function buildFullstackOption(axes: AxisName[], scores: Record<string, number>): DevisOption {
  const hasPerf   = axes.includes('performance')
  const hasSeo    = axes.includes('seo')
  const hasAccess = axes.includes('accessibilite')
  const hasLead   = axes.includes('lead_gen')
  const hasMarque = axes.includes('marque')

  const lignes: DevisLigne[] = [
    ...lignesCadrage(),
    ligne('Architecture technique', 'Choix stack, modèle de données, API, stratégie déploiement (Vercel/Fly.io)', 1, 1.5, 'cadrage'),
    ...lignesDesign(getDesignLevel(scores)),
    ligne('Setup projet Next.js', 'Init repo, CI/CD, ESLint, Tailwind, composants de base, tests', 1.5, 2, 'developpement'),
    ligne('CMS headless (Sanity/Payload)', 'Schémas de contenus, studio, déploiement, GROQ/API', 1.5, 2, 'developpement'),
    ligne('Développement pages & composants', 'Intégration maquettes, SSR/ISR, animations, responsive', 4, 7, 'developpement'),
    ligne('API & intégrations', 'Formulaires (EmailJS/Brevo), Analytics, Tag Manager, scripts tiers', 1, 2, 'developpement'),
    ...lignesContenuClient(8),
    ...(hasSeo    ? lignesSeo(scores.seo ?? 60)          : []),
    ...(hasPerf   ? lignesPerf(scores.performance ?? 60) : []),
    ...(hasAccess ? lignesAccessibilite()                 : []),
    ...(hasLead   ? lignesLeadGen(scores.lead_gen ?? 60) : []),
    ...(hasMarque ? lignesMarque()                        : []),
    ligne('Tests automatisés', 'Tests unitaires (Vitest), E2E (Playwright), accessibilité (axe-core)', 1, 2, 'recette'),
    ...lignesValidation(),
    ...lignesRecette(),
  ]

  const totaux = totalOption(lignes)

  return {
    techStack: 'fullstack',
    label: 'Next.js + CMS headless (Sanity)',
    description: 'Solution sur mesure, performances maximales (Core Web Vitals excellents), évolutivité garantie. Recommandé si le site a des besoins fonctionnels complexes ou une forte volumétrie.',
    recommended: false,
    lignes,
    ...totaux,
    delaiSemaines: totaux.totalJoursMax <= 20 ? '8–12 semaines' : '12–18 semaines',
    timeline: buildTimeline(lignes),
  }
}

// ─── Export principal ─────────────────────────────────────────────────────────

export function buildDevisProjet(audit: AuditResult): DevisProjet {
  const criticalAxes = audit.axes
    .filter(a => a.score < 70)
    .sort((a, b) => a.score - b.score)
    .map((a: any) => a.axis as AxisName)

  const scores: Record<string, number> = {}
  for (const ax of audit.axes as any[]) scores[ax.axis] = ax.score

  const wpOption        = buildWordPressOption(criticalAxes, scores)
  const fullstackOption = buildFullstackOption(criticalAxes, scores)

  return {
    options: [wpOption, fullstackOption],
    tjm: TJM,
    mentionLegale: 'Tarifs en euros HT, hors hébergement, noms de domaine et licences tierces (WordPress, Elementor Pro, WP Rocket, etc.).',
  }
}
