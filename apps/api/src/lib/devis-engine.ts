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

function lignesDesign(needsFullDesign: boolean): DevisLigne[] {
  if (needsFullDesign) {
    return [
      ligne('Audit UX & wireframes', 'Analyse parcours, zoning basse fidélité, validation client', 1.5, 2, 'design'),
      ligne('Maquettes UI haute fidélité', 'Design system, 5–8 pages types, declinaisons mobile', 3, 4, 'design'),
      ligne('Prototype interactif', 'Figma/prototype cliquable pour validation avant dev', 1, 1.5, 'design'),
    ]
  }
  return [
    ligne('Refonte graphique partielle', 'Ajustements charte, typographies, couleurs, cohérence visuelle', 1, 1.5, 'design'),
  ]
}

function lignesSeo(seoScore: number): DevisLigne[] {
  const heavy = seoScore < 50
  return [
    ligne('Audit SEO technique', 'Balises, structure, canonical, sitemap, robots.txt', 0.5, 1, 'optimisation'),
    ligne('Optimisation on-page', `Titres, métas, maillage interne${heavy ? ', refonte des URLs' : ''}`, heavy ? 2 : 1, heavy ? 3 : 1.5, 'contenu'),
    ...(heavy ? [ligne('Rédaction SEO (5 pages)', 'Pages stratégiques réécrites avec ciblage sémantique', 2, 3, 'contenu')] : []),
  ]
}

function lignesPerf(perfScore: number): DevisLigne[] {
  return [
    ligne('Optimisation performance', `Core Web Vitals, images WebP, lazy load, cache${perfScore < 50 ? ', migration hébergement' : ''}`, perfScore < 50 ? 2 : 1, perfScore < 50 ? 3 : 1.5, 'optimisation'),
  ]
}

function lignesAccessibilite(): DevisLigne[] {
  return [
    ligne('Mise en conformité RGAA', 'Contrastes, alt, focus, ordre de lecture, formulaires accessibles', 1.5, 2.5, 'optimisation'),
  ]
}

function lignesLeadGen(score: number): DevisLigne[] {
  return [
    ligne('Parcours de conversion', `CTA, formulaires de contact, ${score < 50 ? 'landing page dédiée, ' : ''}pop-in de capture`, score < 50 ? 2 : 1, score < 50 ? 3 : 1.5, 'developpement'),
  ]
}

function lignesMarque(): DevisLigne[] {
  return [
    ligne('Identité visuelle & charte', 'Logo, palette, typographies, iconographie, guidelines usage', 2, 3, 'design'),
  ]
}

// ─── Option WordPress ─────────────────────────────────────────────────────────

function buildWordPressOption(axes: AxisName[], scores: Record<string, number>, needsFullDesign: boolean): DevisOption {
  const hasPerf   = axes.includes('performance')
  const hasSeo    = axes.includes('seo')
  const hasAccess = axes.includes('accessibilite')
  const hasLead   = axes.includes('lead_gen')
  const hasMarque = axes.includes('marque')

  const lignes: DevisLigne[] = [
    ...lignesCadrage(),
    ...lignesDesign(needsFullDesign),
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
  }
}

// ─── Option Fullstack ─────────────────────────────────────────────────────────

function buildFullstackOption(axes: AxisName[], scores: Record<string, number>, needsFullDesign: boolean): DevisOption {
  const hasPerf   = axes.includes('performance')
  const hasSeo    = axes.includes('seo')
  const hasAccess = axes.includes('accessibilite')
  const hasLead   = axes.includes('lead_gen')
  const hasMarque = axes.includes('marque')

  const lignes: DevisLigne[] = [
    ...lignesCadrage(),
    ligne('Architecture technique', 'Choix stack, modèle de données, API, stratégie déploiement (Vercel/Fly.io)', 1, 1.5, 'cadrage'),
    ...lignesDesign(needsFullDesign),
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

  const needsFullDesign = (scores.ux_ui ?? 100) < 65 || (scores.marque ?? 100) < 65

  const wpOption        = buildWordPressOption(criticalAxes, scores, needsFullDesign)
  const fullstackOption = buildFullstackOption(criticalAxes, scores, needsFullDesign)

  return {
    options: [wpOption, fullstackOption],
    tjm: TJM,
    mentionLegale: 'Tarifs en euros HT, hors hébergement, noms de domaine et licences tierces (WordPress, Elementor Pro, WP Rocket, etc.).',
  }
}
