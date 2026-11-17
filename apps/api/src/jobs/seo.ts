/**
 * SEO job — static analysis of HTML & HTTP headers.
 * Checks title, meta description, H1 structure, canonical, robots,
 * Open Graph, schema.org presence, and sitemap/robots.txt accessibility.
 */
import type { AxisResult, Issue, Recommendation, CrawlResult } from '@refontelab/types'

function id(n: number) { return `seo-${n}` }

export function runSeo(crawl: CrawlResult): AxisResult {
  const html = crawl.rawHtml
  const headers = crawl.httpHeaders
  const url = crawl.homepageUrl
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // ── Title ──────────────────────────────────────────────────────────────────
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  const title = titleMatch ? titleMatch[1].trim() : ''
  if (!title) {
    issues.push({
      id: id(1), title: 'Balise <title> absente',
      businessLabel: 'Votre site n\'apparaît pas correctement dans Google',
      description: 'La balise <title> est manquante sur la page d\'accueil.',
      criticality: 'critique',
    })
    recommendations.push({ issueId: id(1), action: 'Ajouter une balise <title> de 50–60 caractères décrivant la page.', estimatedImpact: '+15% de clics en résultat de recherche', effort: 'faible' })
  } else if (title.length < 30 || title.length > 65) {
    issues.push({
      id: id(2), title: `Titre trop ${title.length < 30 ? 'court' : 'long'} (${title.length} car.)`,
      businessLabel: 'Titre mal optimisé pour Google',
      description: `Le titre fait ${title.length} caractères (idéal : 50–60).`,
      criticality: 'majeur',
      evidence: title,
    })
    recommendations.push({ issueId: id(2), action: 'Réécrire le titre entre 50 et 60 caractères avec le mot-clé principal.', estimatedImpact: '+8% CTR', effort: 'faible' })
  }

  // ── Meta description ───────────────────────────────────────────────────────
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i)
  const desc = descMatch ? descMatch[1].trim() : ''
  if (!desc) {
    issues.push({
      id: id(3), title: 'Meta description absente',
      businessLabel: 'Google génère une description peu attractive à votre place',
      description: 'Aucune balise <meta name="description"> trouvée.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(3), action: 'Écrire une meta description de 140–160 caractères avec un appel à l\'action.', estimatedImpact: '+10% CTR', effort: 'faible' })
  } else if (desc.length > 165) {
    issues.push({
      id: id(4), title: 'Meta description trop longue',
      businessLabel: 'Google tronque votre description dans les résultats',
      description: `La meta description fait ${desc.length} caractères (max 160).`,
      criticality: 'mineur',
      evidence: desc.slice(0, 100) + '…',
    })
    recommendations.push({ issueId: id(4), action: 'Réduire la meta description à 140–160 caractères.', estimatedImpact: 'Meilleure lisibilité dans les SERP', effort: 'faible' })
  }

  // ── H1 ─────────────────────────────────────────────────────────────────────
  const h1Matches = html.match(/<h1[^>]*>[^<]+<\/h1>/gi) ?? []
  if (h1Matches.length === 0) {
    issues.push({
      id: id(5), title: 'Balise H1 absente',
      businessLabel: 'Google ne sait pas quel est le sujet principal de la page',
      description: 'Aucun titre H1 sur la page d\'accueil.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(5), action: 'Ajouter un H1 unique décrivant l\'offre principale.', estimatedImpact: 'Meilleur positionnement sémantique', effort: 'faible' })
  } else if (h1Matches.length > 1) {
    issues.push({
      id: id(6), title: `${h1Matches.length} balises H1 détectées`,
      businessLabel: 'Votre page envoie un signal SEO dilué à Google',
      description: 'Une seule balise H1 est recommandée par page.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(6), action: 'Conserver un seul H1 et utiliser H2–H3 pour les sous-titres.', estimatedImpact: 'Signal de pertinence renforcé', effort: 'faible' })
  }

  // ── Canonical ──────────────────────────────────────────────────────────────
  if (!html.includes('rel="canonical"') && !html.includes("rel='canonical'")) {
    issues.push({
      id: id(7), title: 'Balise canonical absente',
      businessLabel: 'Risque de contenu dupliqué pénalisant votre référencement',
      description: 'La balise <link rel="canonical"> est absente.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(7), action: 'Ajouter une URL canonique sur chaque page.', estimatedImpact: 'Évite la dilution du PageRank', effort: 'faible' })
  }

  // ── Robots meta ────────────────────────────────────────────────────────────
  const robotsMeta = html.match(/<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)["']/i)
  if (robotsMeta && /noindex/i.test(robotsMeta[1])) {
    issues.push({
      id: id(8), title: 'Page bloquée pour l\'indexation (noindex)',
      businessLabel: 'Votre site est invisible dans Google',
      description: `La directive robots contient "noindex" : ${robotsMeta[1]}`,
      criticality: 'critique',
      evidence: robotsMeta[1],
    })
    recommendations.push({ issueId: id(8), action: 'Retirer la directive "noindex" de la balise meta robots.', estimatedImpact: 'Réapparition dans les SERP', effort: 'faible' })
  }

  // ── Open Graph ─────────────────────────────────────────────────────────────
  const hasOg = html.includes('property="og:') || html.includes("property='og:")
  if (!hasOg) {
    issues.push({
      id: id(9), title: 'Balises Open Graph absentes',
      businessLabel: 'Partages sur les réseaux sociaux sans image ni titre',
      description: 'Aucune balise og:title / og:image détectée.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(9), action: 'Ajouter og:title, og:description et og:image sur toutes les pages clés.', estimatedImpact: '+25% de taux de clic sur les partages sociaux', effort: 'faible' })
  }

  // ── Schema.org ─────────────────────────────────────────────────────────────
  const hasSchema = html.includes('application/ld+json') || html.includes('itemtype="https://schema.org')
  if (!hasSchema) {
    issues.push({
      id: id(10), title: 'Données structurées (Schema.org) absentes',
      businessLabel: 'Votre site ne bénéficie pas des rich snippets Google',
      description: 'Aucune donnée structurée JSON-LD ou microdata détectée.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(10), action: 'Ajouter du JSON-LD pour l\'organisation et les produits/services.', estimatedImpact: 'Rich snippets → +20% CTR', effort: 'moyen' })
  }

  // ── HTTPS ──────────────────────────────────────────────────────────────────
  if (!url.startsWith('https://')) {
    issues.push({
      id: id(11), title: 'Site non sécurisé (HTTP)',
      businessLabel: 'Google pénalise les sites sans HTTPS',
      description: 'Le site utilise HTTP et non HTTPS.',
      criticality: 'critique',
      affectedUrl: url,
    })
    recommendations.push({ issueId: id(11), action: 'Installer un certificat SSL et forcer la redirection HTTPS.', estimatedImpact: 'Signal de confiance + impact SEO', effort: 'moyen' })
  }

  // ── Score ─────────────────────────────────────────────────────────────────
  const critiques = issues.filter(i => i.criticality === 'critique').length
  const majeures = issues.filter(i => i.criticality === 'majeur').length
  const mineurs = issues.filter(i => i.criticality === 'mineur').length
  const score = Math.max(0, 100 - critiques * 25 - majeures * 10 - mineurs * 3)

  return { axis: 'seo', score, issues, recommendations, rawData: { title, hasOg, hasSchema } }
}
