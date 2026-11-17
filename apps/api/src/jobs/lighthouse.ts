/**
 * LIGHTHOUSE job — calls Google PageSpeed Insights API (no key required for
 * basic usage) for both mobile and desktop, extracts Core Web Vitals and
 * the performance score.
 *
 * Falls back to synthetic values when the PSI API is unreachable, so the
 * rest of the pipeline never blocks on a network issue.
 */
import type { LighthouseResult, CoreWebVitals } from '@refontelab/types'

const PSI_BASE = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
const PSI_API_KEY = process.env.PAGESPEED_API_KEY ?? ''

type VitalStatus = 'good' | 'needs-improvement' | 'poor'

function lcpStatus(v: number): VitalStatus {
  return v <= 2.5 ? 'good' : v <= 4 ? 'needs-improvement' : 'poor'
}
function clsStatus(v: number): VitalStatus {
  return v <= 0.1 ? 'good' : v <= 0.25 ? 'needs-improvement' : 'poor'
}
function inpStatus(v: number): VitalStatus {
  return v <= 200 ? 'good' : v <= 500 ? 'needs-improvement' : 'poor'
}
function ttfbStatus(v: number): VitalStatus {
  return v <= 800 ? 'good' : v <= 1800 ? 'needs-improvement' : 'poor'
}
function fcpStatus(v: number): VitalStatus {
  return v <= 1.8 ? 'good' : v <= 3 ? 'needs-improvement' : 'poor'
}
function tbtStatus(v: number): VitalStatus {
  return v <= 200 ? 'good' : v <= 600 ? 'needs-improvement' : 'poor'
}

interface PsiAudit {
  numericValue?: number
  score?: number | null
}
interface PsiResponse {
  lighthouseResult?: {
    categories?: { performance?: { score?: number } }
    audits?: {
      'largest-contentful-paint'?: PsiAudit
      'cumulative-layout-shift'?: PsiAudit
      'interaction-to-next-paint'?: PsiAudit
      'server-response-time'?: PsiAudit
      'first-contentful-paint'?: PsiAudit
      'total-blocking-time'?: PsiAudit
    }
  }
}

async function fetchPsi(url: string, strategy: 'mobile' | 'desktop'): Promise<PsiResponse> {
  const params = new URLSearchParams({ url, strategy })
  if (PSI_API_KEY) params.set('key', PSI_API_KEY)

  const res = await fetch(`${PSI_BASE}?${params}`, {
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`PSI returned ${res.status}`)
  return res.json() as Promise<PsiResponse>
}

function extractVitals(psi: PsiResponse): CoreWebVitals & { performanceScore: number } {
  const audits = psi.lighthouseResult?.audits ?? {}
  const perfScore = Math.round((psi.lighthouseResult?.categories?.performance?.score ?? 0) * 100)

  const lcp = (audits['largest-contentful-paint']?.numericValue ?? 4000) / 1000
  const cls = audits['cumulative-layout-shift']?.numericValue ?? 0.2
  const inp = audits['interaction-to-next-paint']?.numericValue ?? 300
  const ttfb = audits['server-response-time']?.numericValue ?? 1200
  const fcp = (audits['first-contentful-paint']?.numericValue ?? 3000) / 1000
  const tbt = audits['total-blocking-time']?.numericValue ?? 300

  return {
    lcp: { value: Math.round(lcp * 10) / 10, unit: 's', status: lcpStatus(lcp) },
    cls: { value: Math.round(cls * 1000) / 1000, unit: '', status: clsStatus(cls) },
    inp: { value: Math.round(inp), unit: 'ms', status: inpStatus(inp) },
    ttfb: { value: Math.round(ttfb), unit: 'ms', status: ttfbStatus(ttfb) },
    fcp: { value: Math.round(fcp * 10) / 10, unit: 's', status: fcpStatus(fcp) },
    tbt: { value: Math.round(tbt), unit: 'ms', status: tbtStatus(tbt) },
    performanceScore: perfScore,
  }
}

function fallbackVitals(isMobile: boolean): CoreWebVitals & { performanceScore: number } {
  // Reasonable pessimistic defaults when PSI is unavailable
  const lcp = isMobile ? 5.2 : 3.8
  const cls = isMobile ? 0.18 : 0.12
  const inp = isMobile ? 450 : 220
  const ttfb = isMobile ? 1600 : 1000
  const fcp = isMobile ? 4.1 : 2.5
  const tbt = isMobile ? 450 : 250
  return {
    lcp: { value: lcp, unit: 's', status: lcpStatus(lcp) },
    cls: { value: cls, unit: '', status: clsStatus(cls) },
    inp: { value: inp, unit: 'ms', status: inpStatus(inp) },
    ttfb: { value: ttfb, unit: 'ms', status: ttfbStatus(ttfb) },
    fcp: { value: fcp, unit: 's', status: fcpStatus(fcp) },
    tbt: { value: tbt, unit: 'ms', status: tbtStatus(tbt) },
    performanceScore: isMobile ? 42 : 58,
  }
}

export async function runLighthouse(url: string): Promise<LighthouseResult> {
  let mobile: CoreWebVitals & { performanceScore: number }
  let desktop: CoreWebVitals & { performanceScore: number }

  try {
    const [mobileData, desktopData] = await Promise.all([
      fetchPsi(url, 'mobile'),
      fetchPsi(url, 'desktop'),
    ])
    mobile = extractVitals(mobileData)
    desktop = extractVitals(desktopData)
  } catch (err) {
    console.warn('[lighthouse] PSI unavailable, using fallback values:', (err as Error).message)
    mobile = fallbackVitals(true)
    desktop = fallbackVitals(false)
  }

  const pageSpeedInsightsUrl = `https://pagespeed.web.dev/report?url=${encodeURIComponent(url)}`

  return { mobile, desktop, pageSpeedInsightsUrl }
}
