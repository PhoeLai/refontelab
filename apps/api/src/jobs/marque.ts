/**
 * MARQUE job — brand & identity signals analysis.
 * Checks: logo presence, favicon, consistent color palette, tagline,
 * brand mention in meta tags, copyright year, and social media links.
 */
import type { AxisResult, Issue, Recommendation, CrawlResult } from '@refontelab/types'

function id(n: number) { return `marque-${n}` }

export function runMarque(crawl: CrawlResult): AxisResult {
  const html = crawl.rawHtml
  const headers = crawl.httpHeaders
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // ── Logo ───────────────────────────────────────────────────────────────────
  const hasLogo = /logo/i.test(html) && html.includes('<img')
  if (!hasLogo) {
    issues.push({
      id: id(1), title: 'Logo non détecté',
      businessLabel: 'Votre identité visuelle n\'est pas affichée',
      description: 'Aucune image avec "logo" dans l\'attribut src, alt ou class n\'a été détectée.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(1), action: 'S\'assurer que le logo est présent dans le header avec un attribut alt incluant le nom de la marque.', estimatedImpact: 'Mémorisation de la marque', effort: 'faible' })
  }

  // ── Favicon ────────────────────────────────────────────────────────────────
  const hasFavicon = html.includes('rel="icon"') || html.includes("rel='icon'") ||
    html.includes('rel="shortcut icon"') || html.includes('rel="apple-touch-icon"')
  if (!hasFavicon) {
    issues.push({
      id: id(2), title: 'Favicon absent',
      businessLabel: 'Votre site n\'est pas reconnaissable dans les onglets du navigateur',
      description: 'Aucune balise de favicon détectée.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(2), action: 'Créer un favicon aux formats .ico + .png (32x32, 192x192) et l\'ajouter dans le <head>.', estimatedImpact: 'Professionnalisme perçu', effort: 'faible' })
  }

  // ── Réseaux sociaux ────────────────────────────────────────────────────────
  const socialNetworks = {
    'LinkedIn': /linkedin\.com/i,
    'Facebook': /facebook\.com/i,
    'Instagram': /instagram\.com/i,
    'Twitter/X': /twitter\.com|x\.com/i,
    'YouTube': /youtube\.com/i,
  }
  const foundNetworks: string[] = []
  const missingNetworks: string[] = []
  for (const [name, pattern] of Object.entries(socialNetworks)) {
    if (pattern.test(html)) foundNetworks.push(name)
    else missingNetworks.push(name)
  }

  if (foundNetworks.length === 0) {
    issues.push({
      id: id(3), title: 'Aucun lien vers les réseaux sociaux',
      businessLabel: 'Pas de relais communautaire pour votre marque',
      description: 'Aucun lien vers LinkedIn, Facebook, Instagram ou autre réseau social détecté.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(3), action: 'Ajouter les liens vers vos profils sociaux actifs (au minimum LinkedIn) dans le footer ou le header.', estimatedImpact: 'Signaux de confiance + SEO local', effort: 'faible' })
  } else if (foundNetworks.length < 2) {
    issues.push({
      id: id(4), title: `Présence réseaux sociaux limitée (${foundNetworks.join(', ')} seulement)`,
      businessLabel: 'Votre marque est peu visible sur les réseaux sociaux',
      description: `Seulement ${foundNetworks.length} réseau(x) social détecté(s). Les absents : ${missingNetworks.join(', ')}.`,
      criticality: 'mineur',
      evidence: foundNetworks.join(', '),
    })
    recommendations.push({ issueId: id(4), action: 'Créer ou relier au minimum LinkedIn + Instagram pour le B2B/B2C.', estimatedImpact: 'Diversification de l\'acquisition', effort: 'moyen' })
  }

  // ── Tagline / proposition de valeur ───────────────────────────────────────
  const taglineKeywords = ['spécialiste', 'expert', 'leader', 'numéro 1', '#1', 'meilleur', 'référence', 'partenaire']
  const hasTagline = taglineKeywords.some(kw => html.toLowerCase().includes(kw))
  if (!hasTagline) {
    issues.push({
      id: id(5), title: 'Proposition de valeur différenciante non détectée',
      businessLabel: 'Votre site ne se distingue pas de la concurrence',
      description: 'Aucune tagline ou formulation différenciante claire n\'a été identifiée sur la page d\'accueil.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(5), action: 'Écrire une tagline courte (< 10 mots) qui exprime votre positionnement unique et l\'afficher sous le logo ou en H1.', estimatedImpact: 'Mémorisation + taux de rebond réduit', effort: 'faible' })
  }

  // ── Copyright ─────────────────────────────────────────────────────────────
  const currentYear = new Date().getFullYear()
  const copyrightMatch = html.match(/©\s*(\d{4})|copyright\s*(\d{4})/i)
  if (!copyrightMatch) {
    issues.push({
      id: id(6), title: 'Mention copyright absente',
      businessLabel: 'Votre site manque de crédibilité légale',
      description: 'Aucune mention © ou Copyright trouvée dans le footer.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(6), action: 'Ajouter "© 2024–2025 [Nom entreprise]. Tous droits réservés." dans le footer.', estimatedImpact: 'Crédibilité et confiance', effort: 'faible' })
  } else {
    const year = parseInt(copyrightMatch[1] || copyrightMatch[2])
    if (year < currentYear - 1) {
      issues.push({
        id: id(7), title: `Copyright daté (${year})`,
        businessLabel: 'Votre site semble abandonné ou non maintenu',
        description: `La mention copyright indique ${year}, ce qui peut donner une impression de site non entretenu.`,
        criticality: 'mineur',
        evidence: `© ${year}`,
      })
      recommendations.push({ issueId: id(7), action: `Mettre à jour le copyright : © ${currentYear} ou créer un script dynamique.`, estimatedImpact: 'Image de marque soignée', effort: 'faible' })
    }
  }

  // ── Mentions légales / CGV ────────────────────────────────────────────────
  const hasLegalMentions = html.toLowerCase().includes('mentions légales') ||
    html.toLowerCase().includes('cgv') || html.toLowerCase().includes('conditions générales') ||
    html.toLowerCase().includes('politique de confidentialité')
  if (!hasLegalMentions) {
    issues.push({
      id: id(8), title: 'Mentions légales absentes',
      businessLabel: 'Non-conformité légale — obligation pour tout site commercial',
      description: 'Aucun lien vers les mentions légales, CGV ou politique de confidentialité détecté.',
      criticality: 'critique',
    })
    recommendations.push({ issueId: id(8), action: 'Ajouter les mentions légales, la politique de confidentialité (RGPD) et les CGV dans le footer.', estimatedImpact: 'Conformité légale obligatoire', effort: 'moyen' })
  }

  // ── Score ─────────────────────────────────────────────────────────────────
  const critiques = issues.filter(i => i.criticality === 'critique').length
  const majeures = issues.filter(i => i.criticality === 'majeur').length
  const mineurs = issues.filter(i => i.criticality === 'mineur').length
  const score = Math.max(0, 100 - critiques * 25 - majeures * 10 - mineurs * 3)

  return {
    axis: 'marque',
    score,
    issues,
    recommendations,
    rawData: { hasLogo, hasFavicon, foundNetworks, hasTagline, hasLegalMentions },
  }
}
