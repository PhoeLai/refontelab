/**
 * UX/UI job — heuristic analysis from HTML
 */
import type { AxisResult, Issue, Recommendation } from '@refontelab/types'

export async function runUxUiJob(html: string, _url: string): Promise<AxisResult> {
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // Navigation: detect nav element
  if (!html.match(/<nav[\s>]/i)) {
    issues.push({
      id: 'ux-no-nav',
      title: 'Pas de navigation HTML5 (<nav>)',
      businessLabel: 'Structure de navigation non identifiable — difficile à parcourir pour l\'utilisateur',
      description: 'Aucune balise <nav> détectée.',
      criticality: 'majeur',
    })
  }

  // CTA detection
  const ctaPatterns = /\b(devis|contact|appel|rendez-vous|essai|découvrir|commencer|acheter|réserver|télécharger)\b/gi
  const ctaMatches = html.match(ctaPatterns) || []
  if (ctaMatches.length === 0) {
    issues.push({
      id: 'ux-no-cta',
      title: 'Aucun appel à l\'action détecté',
      businessLabel: 'Les visiteurs ne savent pas quoi faire — taux de conversion très bas',
      description: 'Aucun bouton CTA visible (contact, devis, appel, etc.).',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'ux-no-cta',
      action: 'Ajouter des CTA visibles : "Demander un devis", "Nous appeler", "Prendre rendez-vous"',
      estimatedImpact: '+20% à +40% de leads estimés selon l\'étude HubSpot 2023',
      effort: 'faible',
    })
  }

  // Mobile viewport
  if (!html.includes('viewport')) {
    issues.push({
      id: 'ux-no-viewport',
      title: 'Meta viewport absent',
      businessLabel: 'Site non adapté aux mobiles — 60% du trafic web est mobile',
      description: 'La balise <meta name="viewport"> est absente.',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'ux-no-viewport',
      action: 'Ajouter <meta name="viewport" content="width=device-width, initial-scale=1"> dans le <head>',
      estimatedImpact: 'Indispensable pour l\'affichage mobile — impact SEO fort (mobile-first indexing)',
      effort: 'faible',
    })
  }

  // Font size (heuristic: look for very small px values in style attributes)
  const smallFont = html.match(/font-size:\s*([0-9]+)px/gi)?.find(m => {
    const v = parseInt(m.replace(/[^0-9]/g, ''))
    return v > 0 && v < 12
  })
  if (smallFont) {
    issues.push({
      id: 'ux-small-font',
      title: 'Tailles de police trop petites',
      businessLabel: 'Textes difficiles à lire — abandon des visiteurs sur mobile',
      description: `Taille détectée : ${smallFont}`,
      criticality: 'majeur',
    })
  }

  // Form detection — inclut les modals JS et pages contact séparées
  const hasForm = (html.match(/<form[\s>]/gi) || []).length > 0
  const hasContactLink =
    /href=["'][^"']*(?:contact|devis|formulaire|nous-contacter|nous_contacter)[^"']*["']/i.test(html)
    || /href=["'](?:mailto:|tel:)/i.test(html)
    || /<a[^>]*>[\s\S]{0,50}(?:contact|devis|nous écrire|nous appeler|rendez-vous)[\s\S]{0,20}<\/a>/i.test(html)
    || /<button[^>]*>[\s\S]{0,50}(?:contact|devis|nous écrire|nous appeler|rendez-vous)[\s\S]{0,20}<\/button>/i.test(html)

  if (!hasForm && !hasContactLink) {
    issues.push({
      id: 'ux-no-form',
      title: 'Aucun formulaire ni lien de contact',
      businessLabel: 'Impossible pour un visiteur de contacter l\'entreprise depuis cette page',
      description: 'Aucune balise <form> ni lien/bouton de contact détecté sur la page.',
      criticality: 'majeur',
    })
    recommendations.push({
      issueId: 'ux-no-form',
      action: 'Ajouter un formulaire de contact ou un bouton "Nous contacter" bien visible',
      estimatedImpact: 'Réduit la friction de contact et augmente les conversions',
      effort: 'faible',
    })
  } else if (!hasForm && hasContactLink) {
    issues.push({
      id: 'ux-form-hidden',
      title: 'Formulaire non visible au chargement',
      businessLabel: 'Le formulaire est dans une modal ou sur une autre page — certains visiteurs ne le trouvent pas',
      description: 'Un lien de contact est présent mais aucun formulaire n\'est directement visible.',
      criticality: 'mineur',
    })
  }

  // Social proof
  const socialProof = /avis|témoignage|client|étoile|star|trustpilot|google|5\/5/gi
  if (!html.match(socialProof)) {
    issues.push({
      id: 'ux-no-social-proof',
      title: 'Aucune preuve sociale visible',
      businessLabel: 'Aucun avis client ou témoignage — crédibilité réduite pour les nouveaux visiteurs',
      description: 'Aucun avis, note ou témoignage détecté.',
      criticality: 'mineur',
    })
    recommendations.push({
      issueId: 'ux-no-social-proof',
      action: 'Intégrer des avis clients (Google, Trustpilot) ou des témoignages sur la homepage',
      estimatedImpact: '+15 à +30% de conversions selon les études Nielsen Norman',
      effort: 'moyen',
    })
  }

  // Above the fold: hero section or prominent H1 visible high in page
  const hasHero = /<section[^>]*(?:hero|banner|jumbotron)[^>]*>/i.test(html)
    || /<div[^>]*(?:hero|banner|jumbotron)[^>]*>/i.test(html)
  // Not a critical issue — just informational

  // Cookie banner (UX concern — separate from legal in marque.ts)
  if (!html.match(/cookie|rgpd|gdpr/i)) {
    issues.push({
      id: 'ux-no-cookie',
      title: 'Pas de bandeau cookies visible',
      businessLabel: 'Non-conformité RGPD — risque légal et perte de confiance des utilisateurs',
      description: 'Aucun bandeau de consentement aux cookies détecté.',
      criticality: 'majeur',
    })
  }

  // Images: check for lazy loading
  const images = html.match(/<img[^>]+>/gi) || []
  const imagesWithoutLazy = images.filter(img => !img.includes('loading=') && !img.includes('lazy'))
  if (images.length > 3 && imagesWithoutLazy.length === images.length) {
    issues.push({
      id: 'ux-no-lazy-load',
      title: 'Images sans chargement différé (lazy load)',
      businessLabel: 'Toutes les images se chargent en même temps — site lent sur mobile',
      description: `${images.length} images détectées sans attribut loading="lazy".`,
      criticality: 'mineur',
    })
    recommendations.push({
      issueId: 'ux-no-lazy-load',
      action: 'Ajouter loading="lazy" sur les images hors écran',
      estimatedImpact: 'Réduit le temps de chargement initial de 20 à 50% selon la quantité d\'images',
      effort: 'faible',
    })
  }

  // Accessibility quick checks (alt on images)
  const imgsNoAlt = images.filter(img => !img.match(/alt=["'][^"']+["']/i)).length
  if (imgsNoAlt > 0) {
    issues.push({
      id: 'ux-imgs-no-alt',
      title: `${imgsNoAlt} image(s) sans texte alternatif`,
      businessLabel: 'Images illisibles par les lecteurs d\'écran — accessibilité dégradée',
      description: `${imgsNoAlt} balises <img> sans attribut alt ou avec alt vide.`,
      criticality: imgsNoAlt > 5 ? 'majeur' : 'mineur',
    })
  }

  let score = 100
  for (const issue of issues) {
    if (issue.criticality === 'critique') score -= 20
    else if (issue.criticality === 'majeur') score -= 10
    else score -= 5
  }
  score = Math.max(0, score)

  return {
    axis: 'ux_ui',
    score,
    issues,
    recommendations,
    rawData: {
      hasNav: !!html.match(/<nav[\s>]/i),
      ctaCount: ctaMatches.length,
      hasViewport: html.includes('viewport'),
      hasForm,
      hasContactLink,
      hasSocialProof: !!html.match(socialProof),
      hasHero,
      imageCount: images.length,
      imagesWithoutLazy: imagesWithoutLazy.length,
    },
  }
}
