/**
 * SCORE job — computes the global audit score from all axis results.
 *
 * Weights reflect the business impact of each axis for the target persona
 * (agence / commercial selling web refonte services).
 *
 * Axis weights (sum = 1):
 *   performance   0.20  — Google Core Web Vitals = SEO direct impact
 *   seo           0.20  — organic visibility
 *   accessibilite 0.10  — RGAA / legal obligation + inclusivity
 *   ux_ui         0.20  — conversion rate
 *   lead_gen      0.15  — commercial conversion infrastructure
 *   marque        0.10  — brand credibility
 *   rge           0.05  — renewable energy label (optional axis)
 */
import type { AxisResult, AuditResult, ScoreLevel } from '@refontelab/types'
import { getScoreLevel } from '@refontelab/types'

export interface AxisWeightMap {
  performance: number
  seo: number
  accessibilite: number
  ux_ui: number
  lead_gen: number
  marque: number
  rge: number
}

export const DEFAULT_WEIGHTS: AxisWeightMap = {
  performance: 0.20,
  seo: 0.20,
  accessibilite: 0.10,
  ux_ui: 0.20,
  lead_gen: 0.15,
  marque: 0.10,
  rge: 0.05,
}

/**
 * Compute the global score from an array of axis results.
 *
 * - If an axis is missing from `axes`, its weight is redistributed
 *   proportionally among the present axes.
 * - Returns a value rounded to the nearest integer (0–100).
 */
export function computeGlobalScore(
  axes: AxisResult[],
  weights: AxisWeightMap = DEFAULT_WEIGHTS
): number {
  if (axes.length === 0) return 0

  // Build a map for O(1) lookup
  const axisMap = new Map(axes.map(a => [a.axis, a]))

  // Sum weights of present axes to normalize
  let totalWeight = 0
  for (const ax of axes) {
    const w = weights[ax.axis as keyof AxisWeightMap] ?? 0
    totalWeight += w
  }

  if (totalWeight === 0) return 0

  let weightedSum = 0
  for (const ax of axes) {
    const w = weights[ax.axis as keyof AxisWeightMap] ?? 0
    weightedSum += ax.score * (w / totalWeight)
  }

  return Math.round(weightedSum)
}

/**
 * Finalizes the AuditResult with the computed global score.
 * Mutates and returns the audit object.
 */
export function finalizeAuditScore(audit: AuditResult): AuditResult {
  audit.globalScore = computeGlobalScore(audit.axes)
  audit.scoreLevel = getScoreLevel(audit.globalScore)
  audit.status = 'completed'
  audit.completedAt = new Date().toISOString()
  audit.progress.globalPct = 100
  return audit
}
