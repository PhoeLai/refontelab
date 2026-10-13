/**
 * ACCESSIBILITE job — US-09
 * Runs axe-core via Playwright to detect WCAG 2.1 A/AA violations.
 */
import { chromium } from 'playwright'
import type { AxisResult, Issue, Recommendation } from '@refontelab/types'

// Simplified axe violation result shape
interface AxeViolation {
  id: string
  description: string
  help: string
  helpUrl: string
  impact: 'critical' | 'serious' | 'moderate' | 'minor' | null
  nodes: Array<{ html: string; target: string[] }>
  tags: string[]
}

const BUSINESS_LABELS: Record<string, string> = {
  'color-contrast': 'Textes illisibles pour les personnes malvoyantes — 1 utilisateur sur 12 affecté',
  'image-alt': 'Images sans description — invisibles pour les utilisateurs de lecteur d\'écran',
  'label': 'Formulaires inutilisables pour les personnes en situation de handicap',
  'button-name': 'Boutons sans texte — incompréhensibles pour les lecteurs d\'écran',
  'link-name': 'Liens sans texte descriptif — navigation impossible au clavier',
  'html-has-lang': 'Langue de la page non déclarée — lecteurs d\'écran mal configurés',
  'document-title': 'Page sans titre — navigation entre onglets impossible',
  'frame-title': 'Iframes sans titre — contenu inaccessible',
  'duplicate-id': 'Identifiants dupliqués — comportement imprévisible avec les aides techniques',
  'landmark-one-main': 'Structure de navigation non accessible',
}

export async function runAccessibiliteJob(url: string): Promise<AxisResult> {
  const executablePath = process.env.PLAYWRIGHT_BROWSERS_PATH
    ? `${process.env.PLAYWRIGHT_BROWSERS_PATH}/chromium`
    : undefined

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  let violations: AxeViolation[] = []

  try {
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })

    // Inject axe-core from CDN
    await page.addScriptTag({
      url: 'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.0/axe.min.js',
    })

    // Run axe analysis
    violations = await page.evaluate(async (): Promise<AxeViolation[]> => {
      const result = await (window as any).axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return result.violations
    })

    await context.close()
  } finally {
    await browser.close()
  }

  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  for (const violation of violations.slice(0, 20)) {
    const criticality =
      violation.impact === 'critical' ? 'critique'
      : violation.impact === 'serious' ? 'majeur'
      : 'mineur'

    issues.push({
      id: `a11y-${violation.id}`,
      title: violation.help,
      businessLabel: BUSINESS_LABELS[violation.id] || violation.description,
      description: `${violation.description} — ${violation.nodes.length} occurrence(s) détectée(s)`,
      criticality,
      evidence: violation.nodes[0]?.html?.slice(0, 200),
    })

    if (criticality === 'critique' || criticality === 'majeur') {
      recommendations.push({
        issueId: `a11y-${violation.id}`,
        action: `Corriger la règle WCAG : ${violation.help}. Voir : ${violation.helpUrl}`,
        estimatedImpact: 'Conformité RGAA + accès aux 15% d\'utilisateurs en situation de handicap',
        effort: 'moyen',
      })
    }
  }

  const critiques = violations.filter(v => v.impact === 'critical').length
  const serious = violations.filter(v => v.impact === 'serious').length
  const total = violations.length

  // Score: 100 - penalties
  let score = 100
  score -= critiques * 15
  score -= serious * 8
  score -= Math.min(30, (total - critiques - serious) * 2)
  score = Math.max(0, score)

  return {
    axis: 'accessibilite',
    score,
    issues,
    recommendations,
    rawData: { total, critiques, serious, moderate: total - critiques - serious },
  }
}
