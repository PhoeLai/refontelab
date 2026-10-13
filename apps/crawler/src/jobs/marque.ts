/**
 * MARQUE job — brand consistency + legal compliance
 */
import type { AxisResult, Issue, Recommendation } from '@refontelab/types'

export async function runMarqueJob(html: string, url: string, httpHeaders: Record<string, string> = {}): Promise<AxisResult> {
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // Mentions légales
  const hasMentionsLegales = /mentions[\s-]?légales|mentions-legales|mentions_legales/i.test(html)
  if (!hasMentionsLegales) {
    issues.push({
      id: 'marque-no-mentions',
      title: 'Mentions légales absentes',
      businessLabel: 'Obligation légale non respectée — amende possible (art. 6 LCEN)',
      description: 'Lien vers les mentions légales non détecté.',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'marque-no-mentions',
      action: 'Ajouter une page "Mentions légales" avec les informations requises par la LCEN',
      estimatedImpact: 'Conformité légale obligatoire en France',
      effort: 'faible',
    })
  }

  // Politique de confidentialité
  const hasPrivacyPolicy = /politique[\s-]?(de[\s-]?)?confidentialit|privacy[\s-]?policy|données[\s-]?personnelles/i.test(html)
  if (!hasPrivacyPolicy) {
    issues.push({
      id: 'marque-no-privacy',
      title: 'Politique de confidentialité absente',
      businessLabel: 'Non-conformité RGPD — risque légal et perte de confiance des utilisateurs',
      description: 'Lien vers la politique de confidentialité non détecté.',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'marque-no-privacy',
      action: 'Ajouter une page "Politique de confidentialité" conforme RGPD',
      estimatedImpact: 'Conformité RGPD obligatoire — évite les sanctions CNIL',
      effort: 'faible',
    })
  }

  // Cookies banner
  const hasCookieBanner = /cookie|rgpd|gdpr|consentement/i.test(html)
  if (!hasCookieBanner) {
    issues.push({
      id: 'marque-no-cookie-banner',
      title: 'Bandeau cookies absent',
      businessLabel: 'Non-conformité CNIL — amende jusqu\'à 4% du CA mondial (RGPD)',
      description: 'Aucun bandeau de consentement cookies détecté.',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'marque-no-cookie-banner',
      action: 'Implémenter une solution de gestion du consentement cookies conforme CNIL',
      estimatedImpact: 'Conformité RGPD obligatoire',
      effort: 'faible',
    })
  }

  // HTTPS
  const isHttps = url.startsWith('https://')
  if (!isHttps) {
    issues.push({
      id: 'marque-no-https',
      title: 'Site non sécurisé (HTTP)',
      businessLabel: 'Chrome affiche "Non sécurisé" — perte de crédibilité immédiate',
      description: 'Le site utilise HTTP au lieu de HTTPS.',
      criticality: 'critique',
    })
  }

  // Security headers
  const hasHsts = !!httpHeaders['strict-transport-security']
  const hasXFrame = !!httpHeaders['x-frame-options'] || !!httpHeaders['content-security-policy']
  const hasXContent = !!httpHeaders['x-content-type-options']

  if (!hasHsts || !hasXFrame || !hasXContent) {
    const missing = [
      !hasHsts && 'Strict-Transport-Security',
      !hasXFrame && 'X-Frame-Options',
      !hasXContent && 'X-Content-Type-Options',
    ].filter(Boolean).join(', ')

    issues.push({
      id: 'marque-missing-sec-headers',
      title: 'En-têtes de sécurité manquants',
      businessLabel: 'Site vulnérable aux attaques XSS, clickjacking — perte de confiance et risque RGPD',
      description: `Headers manquants : ${missing}.`,
      criticality: 'majeur',
    })
    recommendations.push({
      issueId: 'marque-missing-sec-headers',
      action: `Configurer les headers HTTP : ${missing}`,
      estimatedImpact: 'Protection contre les attaques courantes + signal de confiance',
      effort: 'faible',
    })
  }

  // Favicon
  const hasFavicon = /rel=["'](?:shortcut )?icon["']|favicon/i.test(html)
  if (!hasFavicon) {
    issues.push({
      id: 'marque-no-favicon',
      title: 'Pas de favicon',
      businessLabel: 'Onglet de navigateur sans icône — image de marque incomplète',
      description: 'Aucun favicon détecté.',
      criticality: 'mineur',
    })
  }

  // Phone number
  const hasPhone = /(?:tel:|href=["']tel:|0[1-9][\s.-]?(?:[0-9]{2}[\s.-]?){4})/i.test(html)
  if (!hasPhone) {
    issues.push({
      id: 'marque-no-phone',
      title: 'Numéro de téléphone absent',
      businessLabel: 'Les visiteurs ne peuvent pas appeler directement — friction de contact',
      description: 'Aucun numéro de téléphone détecté.',
      criticality: 'mineur',
    })
  }

  // Email address or mailto link
  const hasEmail = /href=["']mailto:|[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/i.test(html)
  if (!hasEmail) {
    issues.push({
      id: 'marque-no-email',
      title: 'Adresse email absente',
      businessLabel: 'Aucun moyen de contact par email — perte de prospects qui préfèrent écrire',
      description: 'Aucune adresse email ni lien mailto détecté.',
      criticality: 'mineur',
    })
  }

  // Social media presence
  const socialNetworks = [
    { name: 'LinkedIn', pattern: /linkedin\.com/i },
    { name: 'Facebook', pattern: /facebook\.com/i },
    { name: 'Instagram', pattern: /instagram\.com/i },
    { name: 'Twitter/X', pattern: /twitter\.com|x\.com/i },
    { name: 'YouTube', pattern: /youtube\.com/i },
  ]
  const detectedSocials = socialNetworks.filter(s => s.pattern.test(html))
  if (detectedSocials.length === 0) {
    issues.push({
      id: 'marque-no-social',
      title: 'Aucun lien vers les réseaux sociaux',
      businessLabel: 'Présence en ligne limitée — l\'entreprise semble isolée de sa communauté',
      description: 'Aucun lien vers LinkedIn, Facebook, Instagram ou autres réseaux sociaux détecté.',
      criticality: 'mineur',
    })
    recommendations.push({
      issueId: 'marque-no-social',
      action: 'Ajouter des liens vers les profils sociaux de l\'entreprise (LinkedIn, Facebook…)',
      estimatedImpact: 'Renforce la crédibilité et augmente les signaux sociaux',
      effort: 'faible',
    })
  }

  // Copyright / footer
  const hasFooter = /<footer[\s>]/i.test(html)
  const hasCopyright = /©|copyright|tous droits réservés/i.test(html)
  if (!hasFooter || !hasCopyright) {
    issues.push({
      id: 'marque-no-footer',
      title: 'Footer ou copyright absent',
      businessLabel: 'Site sans pied de page structuré — professionnalisme insuffisant',
      description: 'Footer ou mention copyright non détecté.',
      criticality: 'mineur',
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
    axis: 'marque',
    score,
    issues,
    recommendations,
    rawData: {
      isHttps,
      hasMentionsLegales,
      hasPrivacyPolicy,
      hasCookieBanner,
      hasPhone,
      hasEmail,
      socialNetworks: detectedSocials.map(s => s.name),
      securityHeaders: { hasHsts, hasXFrame, hasXContent },
    },
  }
}
