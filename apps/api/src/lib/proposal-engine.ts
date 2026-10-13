import { buildDevisProjet } from './devis-engine'
import type {
  AuditResult,
  ProposalContent,
  ProposalAxisDiagnostic,
  RefontePlanItem,
  ROIEstimate,
  AxisName,
} from '@refontelab/types'

const TJM = 600  // euros/jour

const AXIS_LABELS: Record<AxisName, string> = {
  performance: 'Performance & Vitesse',
  seo: 'Référencement SEO',
  accessibilite: 'Accessibilité RGAA',
  ux_ui: 'Expérience Utilisateur',
  lead_gen: 'Génération de Leads',
  marque: 'Image de Marque',
  rge: 'Certifications RGE',
}

const ROI_BY_AXIS: Record<AxisName, (score: number) => string> = {
  performance: (s) => `Site trop lent — perte estimée de ${Math.round((100 - s) * 2.5)} visiteurs/mois`,
  seo: (s) => `Visibilité SEO insuffisante — jusqu'à ${Math.round((100 - s) * 3)}% de trafic organique manqué`,
  accessibilite: (_s) => `Non-conformité RGAA — risque légal et exclusion de ~15% des utilisateurs`,
  ux_ui: (s) => `UX dégradée — taux de rebond estimé +${Math.round((100 - s) * 0.4)}% vs. la moyenne`,
  lead_gen: (s) => `Outils de conversion absents — jusqu'à ${Math.round((100 - s) * 1.5)} leads/mois manqués`,
  marque: (_s) => `Image de marque incohérente — crédibilité et confiance impactées`,
  rge: (_s) => `Certifications RGE non mises en valeur — perte de visibilité sur les aides publiques`,
}

/**
 * Nombre de jours estimés par axe à corriger.
 * Basé sur la sévérité (plus le score est bas, plus c'est long).
 */
function daysForAxis(score: number): number {
  if (score < 40) return 5
  if (score < 55) return 4
  if (score < 70) return 3
  return 2
}

/**
 * Calcule le prix d'un plan en fonction des axes couverts.
 * Ajoute une base fixe (cadrage, recette, mise en prod) + jours par axe.
 */
function pricePlan(axes: AxisName[], scores: Record<string, number>, baseFixeDays: number): { min: number; max: number } {
  const axisDays = axes.reduce((acc, ax) => acc + daysForAxis(scores[ax] ?? 60), 0)
  const totalDaysMin = baseFixeDays + axisDays
  const totalDaysMax = Math.round(totalDaysMin * 1.35)  // +35% marge haute
  return {
    min: Math.round(totalDaysMin * TJM / 100) * 100,   // arrondi centaine
    max: Math.round(totalDaysMax * TJM / 100) * 100,
  }
}

function estimateTargetScore(currentScore: number): number {
  return Math.min(100, Math.round(currentScore + (100 - currentScore) * 0.65))
}

function buildROIEstimate(diagnostics: ProposalAxisDiagnostic[], globalScore: number): ROIEstimate {
  const hasPerf = diagnostics.find(d => d.axis === 'performance')
  const hasSeo = diagnostics.find(d => d.axis === 'seo')
  const hasLead = diagnostics.find(d => d.axis === 'lead_gen')
  const hasAccess = diagnostics.find(d => d.axis === 'accessibilite')

  const trafficGain = hasSeo ? Math.round((100 - hasSeo.currentScore) * 0.35) : undefined
  const convGain = hasLead
    ? Math.round((100 - hasLead.currentScore) * 0.25)
    : hasPerf
    ? Math.round((100 - hasPerf.currentScore) * 0.15)
    : undefined

  const summaryParts: string[] = []
  if (trafficGain) summaryParts.push(`+${trafficGain}% de trafic organique estimé`)
  if (convGain) summaryParts.push(`+${convGain}% de leads potentiels`)
  if (hasAccess) summaryParts.push(`conformité RGAA`)

  return {
    trafficGainPct: trafficGain,
    conversionGainPct: convGain,
    legalRiskLabel: hasAccess ? 'Risque légal RGAA identifié' : undefined,
    summary: summaryParts.length
      ? `Gain estimé après refonte : ${summaryParts.join(', ')}.`
      : `Amélioration significative de la performance globale estimée à +${Math.round((100 - globalScore) * 0.5)}%.`,
  }
}

function buildPlans(criticalAxes: AxisName[], axisScores: Record<string, number>): RefontePlanItem[] {
  const essentielAxes = criticalAxes.slice(0, 2)
  const completAxes = criticalAxes.slice(0, Math.min(4, criticalAxes.length))
  const premiumAxes = criticalAxes

  // Jours de base par plan : cadrage + intégration + recette + mise en prod
  const essentielPrice = pricePlan(essentielAxes, axisScores, 3)   // 3j base
  const completPrice   = pricePlan(completAxes,   axisScores, 5)   // 5j base (nouveau design)
  const premiumPrice   = pricePlan(premiumAxes,   axisScores, 8)   // 8j base (stratégie + formation)

  return [
    {
      level: 'essentiel',
      title: 'Refonte Essentielle',
      description: 'Correction des points bloquants, mise aux normes minimales.',
      axes: essentielAxes,
      estimatedPrice: { min: essentielPrice.min, max: essentielPrice.max, currency: 'EUR' },
      duration: '4–6 semaines',
    },
    {
      level: 'complet',
      title: 'Refonte Complète',
      description: 'Nouveau design, refonte technique, optimisation SEO et conversion.',
      axes: completAxes,
      estimatedPrice: { min: completPrice.min, max: completPrice.max, currency: 'EUR' },
      duration: '8–12 semaines',
    },
    {
      level: 'premium',
      title: 'Refonte Premium',
      description: 'Accompagnement complet : stratégie, design, développement, formation.',
      axes: premiumAxes,
      estimatedPrice: { min: premiumPrice.min, max: premiumPrice.max, currency: 'EUR' },
      duration: '12–16 semaines',
    },
  ]
}

export function buildProposal(audit: AuditResult, prospectName: string): ProposalContent {
  const criticalAxes = audit.axes
    .filter(a => a.score < 70)
    .sort((a, b) => a.score - b.score)
    .slice(0, 5)

  // Index score par axe pour le calcul de prix
  const axisScores: Record<string, number> = {}
  for (const ax of audit.axes) axisScores[ax.axis] = ax.score

  const diagnostics: ProposalAxisDiagnostic[] = criticalAxes.map(ax => ({
    axis: ax.axis,
    axisLabel: AXIS_LABELS[ax.axis],
    currentScore: ax.score,
    targetScore: estimateTargetScore(ax.score),
    topProblem: ax.issues[0]?.businessLabel || ROI_BY_AXIS[ax.axis](ax.score),
    estimatedImpact: ROI_BY_AXIS[ax.axis](ax.score),
    recommendation: ax.recommendations[0]?.action || 'Refonte recommandée',
  }))

  const targetScore = estimateTargetScore(audit.globalScore)
  const roiEstimate = buildROIEstimate(diagnostics, audit.globalScore)
  const refondePlans = buildPlans(criticalAxes.map(a => a.axis), axisScores)

  // Fourchette globale = min du plan essentiel → max du plan premium
  const priceRange = refondePlans.length > 0 ? {
    min: refondePlans[0].estimatedPrice!.min,
    max: refondePlans[refondePlans.length - 1].estimatedPrice!.max,
    currency: 'EUR' as const,
    note: `Basé sur un TJM de ${TJM} €/jour`,
  } : undefined

  const headline =
    audit.globalScore < 40
      ? `${prospectName} perd des opportunités commerciales chaque jour`
      : audit.globalScore < 60
      ? `Le site de ${prospectName} freine sa croissance en ligne`
      : `Le site de ${prospectName} peut être significativement optimisé`

  return {
    prospectName,
    prospectDomain: audit.domain,
    generatedAt: new Date().toISOString(),
    executiveSummary: {
      currentScore: audit.globalScore,
      targetScore,
      headline,
    },
    diagnostics,
    refondePlans,
    roiEstimate,
    priceRange,
    nextStep: 'Planifier un échange de 30 minutes pour affiner cette proposition',
    devisProjet: buildDevisProjet(audit),
  }
}
