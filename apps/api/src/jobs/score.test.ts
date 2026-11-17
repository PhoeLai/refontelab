/**
 * Unit tests for score.ts — computeGlobalScore
 *
 * Run with: npx vitest run apps/api/src/jobs/score.test.ts
 */
import { describe, it, expect } from 'vitest'
import { computeGlobalScore, DEFAULT_WEIGHTS } from './score'
import type { AxisResult } from '@refontelab/types'

function makeAxis(axis: AxisResult['axis'], score: number): AxisResult {
  return { axis, score, issues: [], recommendations: [] }
}

describe('computeGlobalScore', () => {
  it('returns 0 for an empty axes array', () => {
    expect(computeGlobalScore([])).toBe(0)
  })

  it('returns the axis score when only one axis is present', () => {
    const axes = [makeAxis('seo', 80)]
    // With a single axis, its weight is 100% of the total
    expect(computeGlobalScore(axes)).toBe(80)
  })

  it('computes a weighted average across all axes', () => {
    // All axes at 100 → global score should be 100
    const axes: AxisResult[] = [
      makeAxis('performance', 100),
      makeAxis('seo', 100),
      makeAxis('accessibilite', 100),
      makeAxis('ux_ui', 100),
      makeAxis('lead_gen', 100),
      makeAxis('marque', 100),
    ]
    expect(computeGlobalScore(axes)).toBe(100)
  })

  it('computes a weighted average with mixed scores', () => {
    // performance (0.20) = 60, seo (0.20) = 80, ux_ui (0.20) = 70
    // accessibilite (0.10) = 50, lead_gen (0.15) = 90, marque (0.10) = 40
    // total weight present = 0.95, missing rge (0.05)
    // normalized: each weight / 0.95
    const axes: AxisResult[] = [
      makeAxis('performance', 60),
      makeAxis('seo', 80),
      makeAxis('ux_ui', 70),
      makeAxis('accessibilite', 50),
      makeAxis('lead_gen', 90),
      makeAxis('marque', 40),
    ]
    const result = computeGlobalScore(axes)
    // Compute expected manually
    const totalW = 0.20 + 0.20 + 0.20 + 0.10 + 0.15 + 0.10  // 0.95
    const expected = Math.round(
      (60 * 0.20 + 80 * 0.20 + 70 * 0.20 + 50 * 0.10 + 90 * 0.15 + 40 * 0.10) / totalW
    )
    expect(result).toBe(expected)
  })

  it('redistributes weight for missing axes (no rge axis)', () => {
    const withRge = [
      makeAxis('performance', 50),
      makeAxis('seo', 50),
      makeAxis('accessibilite', 50),
      makeAxis('ux_ui', 50),
      makeAxis('lead_gen', 50),
      makeAxis('marque', 50),
      makeAxis('rge', 50),
    ]
    const withoutRge = withRge.filter(a => a.axis !== 'rge')
    // All axes have the same score (50), so the weighted average is 50 regardless of rge
    expect(computeGlobalScore(withRge)).toBe(50)
    expect(computeGlobalScore(withoutRge)).toBe(50)
  })

  it('clamps result to integer', () => {
    const axes = [makeAxis('seo', 33), makeAxis('performance', 66)]
    const result = computeGlobalScore(axes)
    expect(Number.isInteger(result)).toBe(true)
  })

  it('accepts custom weights', () => {
    const customWeights = { ...DEFAULT_WEIGHTS, seo: 0.80, performance: 0.20, accessibilite: 0, ux_ui: 0, lead_gen: 0, marque: 0, rge: 0 }
    const axes = [makeAxis('seo', 90), makeAxis('performance', 10)]
    const result = computeGlobalScore(axes, customWeights)
    // seo weight 0.80 / 1.00 = 80% of score
    expect(result).toBe(Math.round(90 * 0.80 + 10 * 0.20))
  })
})
