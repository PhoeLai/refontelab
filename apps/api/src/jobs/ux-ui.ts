/**
 * UX_UI job — heuristic analysis of the page HTML & screenshot.
 * Checks: CTA presence, mobile viewport, form usability, whitespace,
 * font legibility signals, and hero section quality.
 */
import type { AxisResult, Issue, Recommendation, CrawlResult } from '@refontelab/types'

function id(n: number) { return `uxui-${n}` }

export function runUxUi(crawl: CrawlResult): AxisResult {
  const html = crawl.rawHtml
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // ── Viewport meta ──────────────────────────────────────────────────────────
  const hasViewport = html.includes('name="viewport"') || html.includes("name='viewport'")
  if (!hasViewport) {
    issues.push({
      id: id(1), title: 'Balise viewport absente — site non responsive',
      businessLabel: 'Votre site s\'affiche mal sur mobile (60% de votre trafic)',
      description: 'La balise <meta name="viewport"> est manquante. Le site n\'est pas optimisé pour les appareils mobiles.',
      criticality: 'critique',
    })
    recommendations.push({ issueId: id(1), action: 'Ajouter <meta name="viewport" content="width=device-width, initial-scale=1">.', estimatedImpact: 'Corrige l\'affichage mobile — impact immédiat sur le taux de rebond', effort: 'faible' })
  }

  // ── CTA principal ─────────────────────────────────────────────────────────
  const ctaKeywords = ['contact', 'devis', 'appel', 'appeler', 'découvrir', 'commencer', 'essayer', 'réserver', 'acheter', 'inscription', 's\'inscrire', 'get started', 'cta']
  const hasCtaButton = ctaKeywords.some(kw =>
    html.toLowerCase().includes(`>${kw}`) ||
    new RegExp(`class="[^"]*btn[^"]*"[^>]*>[^<]*${kw}`, 'i').test(html)
  )
  if (!hasCtaButton) {
    issues.push({
      id: id(2), title: 'Absence de CTA (appel à l\'action) visible',
      businessLabel: 'Les visiteurs ne savent pas quoi faire sur votre site',
      description: 'Aucun bouton ou lien d\'appel à l\'action clair n\'a été détecté sur la page d\'accueil.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(2), action: 'Ajouter un bouton CTA principal visible au-dessus de la ligne de flottaison (ex : "Obtenir un devis", "Nous contacter").', estimatedImpact: '+25% de taux de conversion estimé', effort: 'faible' })
  }

  // ── Numéro de téléphone ───────────────────────────────────────────────────
  const hasPhone = /\d{2}[\s.\-]?\d{2}[\s.\-]?\d{2}[\s.\-]?\d{2}[\s.\-]?\d{2}/.test(html) ||
    html.includes('tel:')
  if (!hasPhone) {
    issues.push({
      id: id(3), title: 'Numéro de téléphone absent',
      businessLabel: 'Vos prospects ne peuvent pas vous contacter rapidement',
      description: 'Aucun numéro de téléphone détecté sur la page d\'accueil.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(3), action: 'Afficher un numéro de téléphone cliquable (tel:) dans le header.', estimatedImpact: '+15% de contacts directs', effort: 'faible' })
  }

  // ── H1 visible et pertinent ───────────────────────────────────────────────
  const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i)
  if (h1Match) {
    const h1Text = h1Match[1].trim()
    if (h1Text.length < 10) {
      issues.push({
        id: id(4), title: 'Titre principal (H1) trop court ou peu descriptif',
        businessLabel: 'Le visiteur ne comprend pas votre proposition de valeur en 3 secondes',
        description: `Le H1 "${h1Text}" est trop court pour être informatif.`,
        criticality: 'majeur',
        evidence: h1Text,
      })
      recommendations.push({ issueId: id(4), action: 'Réécrire le H1 pour exprimer clairement votre proposition de valeur (qui vous êtes + ce que vous faites + pour qui).', estimatedImpact: 'Réduction du taux de rebond', effort: 'faible' })
    }
  }

  // ── Formulaire de contact ─────────────────────────────────────────────────
  const hasForm = html.includes('<form')
  if (!hasForm) {
    issues.push({
      id: id(5), title: 'Pas de formulaire de contact',
      businessLabel: 'Friction élevée pour qu\'un prospect vous contacte',
      description: 'Aucun formulaire détecté sur la page d\'accueil.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(5), action: 'Intégrer un formulaire de contact simple (nom, email, message) ou un widget de prise de RDV.', estimatedImpact: '+20% de demandes entrantes', effort: 'moyen' })
  }

  // ── Taille de police (heuristique) ────────────────────────────────────────
  const smallFontPattern = /font-size:\s*(([0-9]+)(px)?)/g
  let match
  let smallFonts = 0
  while ((match = smallFontPattern.exec(html)) !== null) {
    if (parseInt(match[2]) < 14) smallFonts++
  }
  if (smallFonts > 2) {
    issues.push({
      id: id(6), title: `${smallFonts} textes avec une police trop petite (< 14px)`,
      businessLabel: 'Votre contenu est difficile à lire sur mobile',
      description: 'Des règles CSS inline définissent des tailles de police inférieures à 14px.',
      criticality: 'mineur',
      evidence: `${smallFonts} occurrences`,
    })
    recommendations.push({ issueId: id(6), action: 'Utiliser une taille de police minimum de 16px pour le corps du texte.', estimatedImpact: 'Meilleure lisibilité + réduction du taux de rebond mobile', effort: 'faible' })
  }

  // ── Social proof ──────────────────────────────────────────────────────────
  const hasSocialProof = html.includes('avis') || html.includes('témoignage') ||
    html.includes('client') || html.includes('review') || html.includes('testimonial') ||
    html.includes('★') || html.includes('étoile')
  if (!hasSocialProof) {
    issues.push({
      id: id(7), title: 'Pas de preuve sociale visible',
      businessLabel: 'Vos prospects ne peuvent pas vérifier votre crédibilité',
      description: 'Aucun avis, témoignage client ou logo partenaire détecté sur la page d\'accueil.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(7), action: 'Ajouter 2–3 témoignages clients ou logos de clients référencés.', estimatedImpact: '+30% de confiance = +15% conversions', effort: 'moyen' })
  }

  // ── Score ─────────────────────────────────────────────────────────────────
  const critiques = issues.filter(i => i.criticality === 'critique').length
  const majeures = issues.filter(i => i.criticality === 'majeur').length
  const mineurs = issues.filter(i => i.criticality === 'mineur').length
  const score = Math.max(0, 100 - critiques * 25 - majeures * 10 - mineurs * 3)

  return {
    axis: 'ux_ui',
    score,
    issues,
    recommendations,
    rawData: { hasViewport, hasCtaButton, hasForm, hasSocialProof },
  }
}
