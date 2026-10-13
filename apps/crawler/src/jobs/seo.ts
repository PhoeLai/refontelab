/**
 * SEO job — on-page analysis from raw HTML
 */
import type { AxisResult, Issue, Recommendation } from '@refontelab/types'

function extractMeta(html: string, name: string): string | null {
  const m = html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i'))
    || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${name}["']`, 'i'))
  return m?.[1] ?? null
}

function extractTitle(html: string): string | null {
  const m = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  return m?.[1]?.trim() ?? null
}

function extractH1s(html: string): string[] {
  const matches = [...html.matchAll(/<h1[^>]*>([^<]*(?:<[^/][^>]*>[^<]*<\/[^>]+>[^<]*)*)<\/h1>/gi)]
  return matches.map(m => m[1].replace(/<[^>]+>/g, '').trim())
}

function countImagesWithoutAlt(html: string): number {
  const imgs = html.match(/<img[^>]+>/gi) || []
  return imgs.filter(img => !img.match(/alt=["'][^"']+["']/i)).length
}

function hasSchema(html: string): boolean {
  return html.includes('application/ld+json') || html.includes('itemtype')
}

export async function runSeoJob(url: string, html: string): Promise<AxisResult> {
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // Title
  const title = extractTitle(html)
  if (!title) {
    issues.push({
      id: 'seo-no-title',
      title: 'Balise <title> absente',
      businessLabel: 'La page n\'a pas de titre — Google ne peut pas l\'afficher dans les résultats',
      description: 'La balise <title> est manquante ou vide.',
      criticality: 'critique',
    })
  } else if (title.length < 30) {
    issues.push({
      id: 'seo-title-short',
      title: 'Titre trop court',
      businessLabel: `Titre trop court (${title.length} caractères) — peu accrocheur dans Google`,
      description: `Titre : "${title}" — recommandé : 50–60 caractères.`,
      criticality: 'majeur',
    })
  } else if (title.length > 70) {
    issues.push({
      id: 'seo-title-long',
      title: 'Titre trop long',
      businessLabel: `Titre trop long (${title.length} caractères) — tronqué dans Google`,
      description: `Titre : "${title}" — recommandé : 50–60 caractères.`,
      criticality: 'mineur',
    })
  }

  // Meta description
  const desc = extractMeta(html, 'description')
  if (!desc) {
    issues.push({
      id: 'seo-no-desc',
      title: 'Meta description absente',
      businessLabel: 'Aucune description dans Google → moins de clics depuis les résultats de recherche',
      description: 'La balise <meta name="description"> est manquante.',
      criticality: 'majeur',
    })
    recommendations.push({
      issueId: 'seo-no-desc',
      action: 'Ajouter une meta description de 150–160 caractères sur chaque page',
      estimatedImpact: '+5 à +15% de taux de clic (CTR) dans les SERPs',
      effort: 'faible',
    })
  } else if (desc.length > 160) {
    issues.push({
      id: 'seo-desc-long',
      title: 'Meta description trop longue',
      businessLabel: `Description tronquée dans Google (${desc.length} caractères)`,
      description: 'Recommandé : 150–160 caractères.',
      criticality: 'mineur',
    })
  }

  // H1
  const h1s = extractH1s(html)
  if (h1s.length === 0) {
    issues.push({
      id: 'seo-no-h1',
      title: 'Aucune balise H1',
      businessLabel: 'La page ne dit pas à Google de quoi elle parle — mot-clé principal absent',
      description: 'Aucune balise <h1> détectée.',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'seo-no-h1',
      action: 'Ajouter une balise H1 unique avec le mot-clé principal de la page',
      estimatedImpact: 'Signal SEO on-page fort — améliore le positionnement sur les mots-clés cibles',
      effort: 'faible',
    })
  } else if (h1s.length > 1) {
    issues.push({
      id: 'seo-multiple-h1',
      title: `${h1s.length} balises H1 sur la même page`,
      businessLabel: `Trop de H1 confondent Google sur le sujet principal de la page`,
      description: `H1 détectés : ${h1s.slice(0, 3).map(h => `"${h}"`).join(', ')}`,
      criticality: 'majeur',
    })
  }

  // Images without alt
  const imgsNoAlt = countImagesWithoutAlt(html)
  if (imgsNoAlt > 0) {
    issues.push({
      id: 'seo-imgs-no-alt',
      title: `${imgsNoAlt} image(s) sans attribut alt`,
      businessLabel: `${imgsNoAlt} image(s) ignorées par Google — opportunité SEO manquée`,
      description: `${imgsNoAlt} balises <img> sans attribut alt.`,
      criticality: imgsNoAlt > 5 ? 'majeur' : 'mineur',
    })
  }

  // Canonical tag
  const hasCanonical = /<link[^>]+rel=["']canonical["'][^>]*/i.test(html)
  if (!hasCanonical) {
    issues.push({
      id: 'seo-no-canonical',
      title: 'Balise canonical absente',
      businessLabel: 'Risque de contenu dupliqué — Google peut pénaliser le positionnement',
      description: 'Aucune balise <link rel="canonical"> détectée.',
      criticality: 'majeur',
    })
    recommendations.push({
      issueId: 'seo-no-canonical',
      action: 'Ajouter une balise canonical sur chaque page pour éviter le duplicate content',
      estimatedImpact: 'Consolide le "link juice" et protège le positionnement SEO',
      effort: 'faible',
    })
  }

  // Sitemap.xml
  try {
    const { default: axios } = await import('axios')
    const sitemapUrl = new URL('/sitemap.xml', url).toString()
    const res = await axios.head(sitemapUrl, { timeout: 5000, maxRedirects: 3 })
    if (res.status >= 400) throw new Error('not found')
  } catch {
    issues.push({
      id: 'seo-no-sitemap',
      title: 'Sitemap.xml absent',
      businessLabel: 'Google ne dispose pas d\'une carte du site — indexation incomplète probable',
      description: '/sitemap.xml inaccessible ou absent.',
      criticality: 'majeur',
    })
    recommendations.push({
      issueId: 'seo-no-sitemap',
      action: 'Créer et soumettre un sitemap.xml dans Google Search Console',
      estimatedImpact: 'Améliore l\'indexation de toutes les pages du site',
      effort: 'faible',
    })
  }

  // Robots.txt
  try {
    const { default: axios } = await import('axios')
    const robotsUrl = new URL('/robots.txt', url).toString()
    const res = await axios.get(robotsUrl, { timeout: 5000, maxRedirects: 3 })
    if (res.status >= 400) throw new Error('not found')
    // Check for Disallow: / (blocks all crawlers)
    if (/Disallow:\s*\/\s*$/m.test(res.data)) {
      issues.push({
        id: 'seo-robots-blocked',
        title: 'Robots.txt bloque tous les robots',
        businessLabel: 'Le site est interdit aux crawlers Google — désindexation totale probable',
        description: 'robots.txt contient "Disallow: /" qui bloque tous les moteurs de recherche.',
        criticality: 'critique',
      })
    }
  } catch {
    issues.push({
      id: 'seo-no-robots',
      title: 'Robots.txt absent',
      businessLabel: 'Google ne sait pas quelles pages explorer — crawl budget mal utilisé',
      description: '/robots.txt inaccessible ou absent.',
      criticality: 'mineur',
    })
  }

  // Schema.org
  if (!hasSchema(html)) {
    issues.push({
      id: 'seo-no-schema',
      title: 'Aucune donnée structurée (Schema.org)',
      businessLabel: 'Aucun rich snippet possible dans Google — visibilité réduite',
      description: 'Aucun balisage Schema.org ou microdata détecté.',
      criticality: 'mineur',
    })
  }

  // OG tags
  const ogTitle = extractMeta(html, 'og:title')
  if (!ogTitle) {
    issues.push({
      id: 'seo-no-og',
      title: 'Balises Open Graph absentes',
      businessLabel: 'Partages sur les réseaux sociaux peu attrayants (pas de titre ni image par défaut)',
      description: 'Les balises og:title, og:description, og:image sont absentes.',
      criticality: 'mineur',
    })
  }

  // Heading hierarchy: H2 without H1 is already caught above; check if H2 exists
  const h2Count = (html.match(/<h2[\s>]/gi) || []).length
  const h3Count = (html.match(/<h3[\s>]/gi) || []).length
  if (h1s.length > 0 && h2Count === 0) {
    issues.push({
      id: 'seo-no-h2',
      title: 'Aucune balise H2 — structure de contenu pauvre',
      businessLabel: 'Contenu non structuré — Google a du mal à identifier les sujets secondaires',
      description: 'Aucune balise <h2> détectée. Un contenu bien structuré (H1 > H2 > H3) améliore le SEO.',
      criticality: 'mineur',
    })
  }

  // Score: start at 100, deduct per severity
  let score = 100
  for (const issue of issues) {
    if (issue.criticality === 'critique') score -= 25
    else if (issue.criticality === 'majeur') score -= 12
    else score -= 5
  }
  score = Math.max(0, score)

  return {
    axis: 'seo',
    score,
    issues,
    recommendations,
    rawData: {
      title: title ?? undefined,
      descLength: desc?.length,
      h1Count: h1s.length,
      h2Count,
      h3Count,
      hasCanonical,
      hasSchema: hasSchema(html),
      hasOg: !!ogTitle,
    },
  }
}
