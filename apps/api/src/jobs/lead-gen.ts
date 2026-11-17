/**
 * LEAD_GEN job — analyses the site's commercial conversion capability.
 * Checks: tracking pixels, forms, pop-ups, newsletter, retargeting,
 * chat widget, and lead-magnet presence.
 */
import type { AxisResult, Issue, Recommendation, CrawlResult } from '@refontelab/types'

function id(n: number) { return `leadgen-${n}` }

export function runLeadGen(crawl: CrawlResult): AxisResult {
  const html = crawl.combinedHtml ?? crawl.rawHtml
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // ── Analytics / tracking ──────────────────────────────────────────────────
  const hasGA = html.includes('google-analytics.com') || html.includes('gtag(') || html.includes('UA-') || html.includes('G-')
  const hasFBPixel = html.includes('connect.facebook.net') || html.includes('fbq(')
  const hasGTM = html.includes('googletagmanager.com')

  if (!hasGA && !hasGTM) {
    issues.push({
      id: id(1), title: 'Pas de suivi analytique',
      businessLabel: 'Vous pilotez votre site à l\'aveugle',
      description: 'Aucun outil d\'analytics détecté (Google Analytics, GTM). Vous ne pouvez pas mesurer vos conversions ni l\'efficacité de vos campagnes.',
      criticality: 'critique',
    })
    recommendations.push({ issueId: id(1), action: 'Installer Google Tag Manager + Google Analytics 4 et configurer des événements de conversion (contact form, appel).', estimatedImpact: 'Mesure des conversions = ROI publicitaire visible', effort: 'moyen' })
  }

  if (!hasFBPixel) {
    issues.push({
      id: id(2), title: 'Pixel Meta (Facebook) absent',
      businessLabel: 'Impossible de faire du retargeting sur vos visiteurs',
      description: 'Sans pixel Meta, vous ne pouvez pas recibler les visiteurs de votre site sur Facebook/Instagram.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(2), action: 'Installer le pixel Meta via GTM pour activer le retargeting et les audiences similaires.', estimatedImpact: 'Coût d\'acquisition réduit de 30–50% via le retargeting', effort: 'moyen' })
  }

  // ── Formulaire de lead ────────────────────────────────────────────────────
  const hasLeadForm = html.includes('<form') && (
    html.toLowerCase().includes('email') ||
    html.toLowerCase().includes('téléphone') ||
    html.toLowerCase().includes('telephone')
  )
  if (!hasLeadForm) {
    issues.push({
      id: id(3), title: 'Pas de formulaire de capture de leads',
      businessLabel: 'Aucun visiteur ne peut vous laisser ses coordonnées',
      description: 'Aucun formulaire avec champ email ou téléphone détecté.',
      criticality: 'critique',
    })
    recommendations.push({ issueId: id(3), action: 'Créer un formulaire de contact/devis avec au minimum email + téléphone, au-dessus de la ligne de flottaison.', estimatedImpact: 'Génération directe de leads', effort: 'moyen' })
  }

  // ── Chat widget ────────────────────────────────────────────────────────────
  const hasChatWidget = html.includes('intercom') || html.includes('tawk.to') ||
    html.includes('hubspot') || html.includes('zendesk') || html.includes('crisp.chat') ||
    html.includes('drift.com') || html.includes('tidio')
  if (!hasChatWidget) {
    issues.push({
      id: id(4), title: 'Pas de chat en direct',
      businessLabel: 'Vous perdez des prospects qui ne prennent pas le temps de remplir un formulaire',
      description: 'Aucun widget de chat en temps réel détecté (Intercom, Crisp, Tawk.to…).',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(4), action: 'Installer un widget de chat (Crisp gratuit, ou Intercom) pour capter les prospects en temps réel.', estimatedImpact: '+20% de leads capturés', effort: 'faible' })
  }

  // ── Newsletter / lead magnet ───────────────────────────────────────────────
  const hasNewsletter = html.toLowerCase().includes('newsletter') ||
    html.toLowerCase().includes('s\'inscrire') ||
    html.toLowerCase().includes('télécharger') ||
    html.toLowerCase().includes('guide gratuit') ||
    html.toLowerCase().includes('mailchimp') ||
    html.toLowerCase().includes('sendinblue') ||
    html.toLowerCase().includes('brevo')
  if (!hasNewsletter) {
    issues.push({
      id: id(5), title: 'Pas de capture d\'email (newsletter / lead magnet)',
      businessLabel: 'Vous ne constituez pas de base de prospects à relancer',
      description: 'Aucune mécanique de capture d\'email (newsletter, contenu gratuit) détectée.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(5), action: 'Créer un lead magnet (guide PDF, audit gratuit) pour capturer les emails des visiteurs non encore prêts à acheter.', estimatedImpact: 'Base e-mail = levier de vente récurrent', effort: 'moyen' })
  }

  // ── CTA vers devis/contact ────────────────────────────────────────────────
  const ctaCount = (html.match(/\b(devis|contact|appel|rendez-vous|réservation|inscription)\b/gi) ?? []).length
  if (ctaCount < 2) {
    issues.push({
      id: id(6), title: 'CTA commerciaux insuffisants',
      businessLabel: 'Les visiteurs n\'ont pas assez d\'occasions de vous contacter',
      description: `Seulement ${ctaCount} appel(s) à l\'action commercial détecté(s) sur l\'ensemble des pages analysées.`,
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(6), action: 'Multiplier les points de conversion : header, milieu de page, footer, sticky bar.', estimatedImpact: '+40% de taux de conversion', effort: 'faible' })
  }

  // ── Score ─────────────────────────────────────────────────────────────────
  const critiques = issues.filter(i => i.criticality === 'critique').length
  const majeures = issues.filter(i => i.criticality === 'majeur').length
  const mineurs = issues.filter(i => i.criticality === 'mineur').length
  const score = Math.max(0, 100 - critiques * 25 - majeures * 10 - mineurs * 3)

  return {
    axis: 'lead_gen',
    score,
    issues,
    recommendations,
    rawData: { hasGA, hasGTM, hasFBPixel, hasLeadForm, hasChatWidget, ctaCount },
  }
}
