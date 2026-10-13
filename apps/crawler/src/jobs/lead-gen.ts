/**
 * LEAD GEN job — US-10
 * Detects trackers, analytics, pixels, forms, chat widgets.
 */
import type { AxisResult, Issue, Recommendation } from '@refontelab/types'

interface TrackerDetection {
  name: string
  detected: boolean
  pattern: RegExp
}

const TRACKERS: TrackerDetection[] = [
  { name: 'Google Analytics 4', detected: false, pattern: /gtag\('config'|G-[A-Z0-9]+/ },
  { name: 'Google Tag Manager', detected: false, pattern: /GTM-[A-Z0-9]+|googletagmanager\.com/ },
  { name: 'Meta Pixel (Facebook)', detected: false, pattern: /fbq\(|connect\.facebook\.net/ },
  { name: 'Hotjar', detected: false, pattern: /hotjar\.com|hjBootstrap/ },
  { name: 'Clarity (Microsoft)', detected: false, pattern: /clarity\.ms|clarity\.js/ },
  { name: 'LinkedIn Insight', detected: false, pattern: /linkedin\.com\/insight|_linkedin_partner_id/ },
]

const CHAT_WIDGETS = [
  { name: 'Intercom', pattern: /intercom\.io|IntercomSDK/ },
  { name: 'Drift', pattern: /drift\.com|DriftWorker/ },
  { name: 'Tawk.to', pattern: /tawk\.to/ },
  { name: 'LiveChat', pattern: /livechatinc\.com/ },
  { name: 'HubSpot Chat', pattern: /hs-analytics|hubspot\.com/ },
  { name: 'Crisp', pattern: /crisp\.chat/ },
  { name: 'Tidio', pattern: /tidio\.com/ },
  { name: 'Zendesk', pattern: /zendesk\.com|zopim\.com/ },
]

/**
 * Détecte la présence d'un formulaire ou moyen de contact.
 * Un formulaire peut être dans une modal JS (non visible dans le HTML brut)
 * ou sur une page contact séparée — on détecte les deux cas.
 */
function detectContactCapability(html: string): { hasForm: boolean; hasContactLink: boolean; inputCount: number } {
  const hasForm = (html.match(/<form[\s>]/gi) || []).length > 0
  const inputCount = (html.match(/<input[^>]+type=["']?(?:text|email|tel|phone)[^>]*/gi) || []).length

  // Lien ou bouton vers une page/section contact (modal ou page dédiée)
  const hasContactLink =
    /href=["'][^"']*(?:contact|devis|formulaire|nous-contacter|nous_contacter)[^"']*["']/i.test(html)
    || /href=["'](?:mailto:|tel:)/i.test(html)
    || /<a[^>]*>[\s\S]{0,50}(?:contact|devis|nous écrire|nous appeler|rendez-vous)[\s\S]{0,20}<\/a>/i.test(html)
    || /<button[^>]*>[\s\S]{0,50}(?:contact|devis|nous écrire|nous appeler|rendez-vous)[\s\S]{0,20}<\/button>/i.test(html)

  return { hasForm, hasContactLink, inputCount }
}

export async function runLeadGenJob(html: string): Promise<AxisResult> {
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // Tracker detection
  const detectedTrackers = TRACKERS.filter(t => t.pattern.test(html))

  if (detectedTrackers.length === 0) {
    issues.push({
      id: 'leadgen-no-analytics',
      title: 'Aucun outil de suivi des visiteurs',
      businessLabel: 'Le prospect ne sait pas qui visite son site, ni d\'où viennent ses leads',
      description: 'Aucun tracker analytics détecté (GA4, GTM, Meta Pixel, etc.)',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'leadgen-no-analytics',
      action: 'Installer Google Analytics 4 + Google Tag Manager a minima',
      estimatedImpact: 'Mesure du ROI, identification des sources de trafic, optimisation des campagnes',
      effort: 'faible',
    })
  } else if (!detectedTrackers.find(t => t.name.includes('Google Analytics'))) {
    issues.push({
      id: 'leadgen-no-ga4',
      title: 'Google Analytics 4 absent',
      businessLabel: 'Pas de mesure du trafic Google — impact SEO invisible',
      description: 'GA4 non détecté.',
      criticality: 'majeur',
    })
  }

  // GTM missing
  if (!html.includes('GTM-') && !html.includes('googletagmanager')) {
    issues.push({
      id: 'leadgen-no-gtm',
      title: 'Google Tag Manager absent',
      businessLabel: 'Ajout de trackers futur impossible sans redéveloppement',
      description: 'GTM non détecté.',
      criticality: 'mineur',
    })
  }

  // Retargeting pixels (Meta, LinkedIn, etc.)
  const hasRetargeting = TRACKERS.some(t =>
    (t.name.includes('Meta') || t.name.includes('LinkedIn')) && t.pattern.test(html)
  )
  if (!hasRetargeting) {
    issues.push({
      id: 'leadgen-no-retargeting',
      title: 'Aucun pixel de retargeting',
      businessLabel: 'Visiteurs perdus définitivement — impossible de les recibler en publicité',
      description: 'Aucun pixel Meta (Facebook) ou LinkedIn Insight détecté.',
      criticality: 'mineur',
    })
    recommendations.push({
      issueId: 'leadgen-no-retargeting',
      action: 'Installer le pixel Meta et/ou LinkedIn Insight Tag pour recibler les visiteurs',
      estimatedImpact: 'Réduit le coût d\'acquisition publicitaire de 20 à 40% selon les études',
      effort: 'faible',
    })
  }

  // Chat widget
  const detectedChat = CHAT_WIDGETS.find(c => c.pattern.test(html))
  if (!detectedChat) {
    issues.push({
      id: 'leadgen-no-chat',
      title: 'Pas de chat ou chatbot',
      businessLabel: 'Aucun moyen de contacter l\'entreprise en temps réel — leads froids perdus',
      description: 'Aucun widget de chat en direct détecté.',
      criticality: 'mineur',
    })
    recommendations.push({
      issueId: 'leadgen-no-chat',
      action: 'Installer un widget de chat (Tidio, Crisp, HubSpot) pour capter les visiteurs hésitants',
      estimatedImpact: '+10 à +20% de leads selon les études Drift',
      effort: 'faible',
    })
  }

  // Forms — avec détection des modals et pages contact séparées
  const { hasForm, hasContactLink, inputCount } = detectContactCapability(html)

  if (!hasForm && !hasContactLink) {
    // Aucun moyen de contact détectable
    issues.push({
      id: 'leadgen-no-form',
      title: 'Aucun formulaire ni lien de contact',
      businessLabel: 'Impossible pour un visiteur de laisser ses coordonnées ou de contacter l\'entreprise',
      description: 'Aucune balise <form> ni lien/bouton de contact détecté sur la page.',
      criticality: 'critique',
    })
    recommendations.push({
      issueId: 'leadgen-no-form',
      action: 'Ajouter un formulaire de contact ou de devis en haut de page',
      estimatedImpact: '+25 à +50% de leads captés selon les études Unbounce',
      effort: 'moyen',
    })
  } else if (!hasForm && hasContactLink) {
    // Contact accessible mais formulaire caché dans une modal ou page séparée
    issues.push({
      id: 'leadgen-form-hidden',
      title: 'Formulaire non visible au chargement de la page',
      businessLabel: 'Le formulaire est dans une modal ou sur une autre page — la majorité des visiteurs ne le trouve pas',
      description: 'Un lien de contact est présent mais aucun formulaire n\'est visible directement sur la page d\'accueil.',
      criticality: 'mineur',
    })
    recommendations.push({
      issueId: 'leadgen-form-hidden',
      action: 'Afficher un formulaire court directement sur la homepage (nom + email + message)',
      estimatedImpact: 'Réduit la friction : +15 à +30% de leads supplémentaires',
      effort: 'moyen',
    })
  } else if (hasForm && inputCount > 6) {
    issues.push({
      id: 'leadgen-form-friction',
      title: `Formulaire trop long (${inputCount} champs)`,
      businessLabel: `${inputCount} champs = friction élevée — taux d'abandon estimé > 50%`,
      description: `${inputCount} champs de formulaire détectés. Recommandé : ≤ 4.`,
      criticality: 'majeur',
    })
  }

  // Lead magnet
  const hasMagnet = /télécharg|download|guide|ebook|livre blanc|checklist|devis gratuit/i.test(html)
  if (!hasMagnet) {
    issues.push({
      id: 'leadgen-no-magnet',
      title: 'Aucun lead magnet détecté',
      businessLabel: 'Aucune incitation à laisser ses coordonnées (guide, devis, essai gratuit…)',
      description: 'Pas de lead magnet détecté.',
      criticality: 'mineur',
    })
  }

  // Newsletter / email capture
  const hasNewsletter = /newsletter|abonner|abonnement|s'inscrire|inscription/i.test(html)
  if (!hasNewsletter) {
    issues.push({
      id: 'leadgen-no-newsletter',
      title: 'Pas de capture email / newsletter',
      businessLabel: 'Aucune constitution de base email — impossible de recibler les visiteurs via emailing',
      description: 'Aucun formulaire de capture email ou newsletter détecté.',
      criticality: 'mineur',
    })
  }

  let score = 100
  for (const issue of issues) {
    if (issue.criticality === 'critique') score -= 25
    else if (issue.criticality === 'majeur') score -= 12
    else score -= 5
  }
  score = Math.max(0, score)

  return {
    axis: 'lead_gen',
    score,
    issues,
    recommendations,
    rawData: {
      trackers: detectedTrackers.map(t => t.name),
      formCount: hasForm ? 1 : 0,
      hasContactLink,
      hasChat: !!detectedChat,
      chatWidget: detectedChat?.name,
      hasNewsletter,
      hasMagnet,
    },
  }
}
