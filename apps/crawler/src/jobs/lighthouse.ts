/**
 * LIGHTHOUSE job — US-08
 * Appelle Google PageSpeed Insights API avec timeout strict.
 * En cas d'echec/timeout, retourne un score heuristique base sur le HTML crawle.
 */
import axios from 'axios'
import type { AxisResult, LighthouseResult, CoreWebVitals, Issue, Recommendation } from '@refontelab/types'

const PSI_API = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
const PSI_TIMEOUT_MS = 12_000  // 12s max par appel PSI

type PsiStrategy = 'mobile' | 'desktop'

interface PsiCategory { score: number | null }
interface PsiAuditResult {
  id: string; title: string; description: string
  score: number | null; numericValue?: number; displayValue?: string
}
interface PsiResponse {
  lighthouseResult: {
    categories: { performance: PsiCategory }
    audits: Record<string, PsiAuditResult>
  }
}

function vitalsStatus(value: number, thresholds: [number, number]): 'good' | 'needs-improvement' | 'poor' {
  if (value <= thresholds[0]) return 'good'
  if (value <= thresholds[1]) return 'needs-improvement'
  return 'poor'
}

async function fetchPsi(url: string, strategy: PsiStrategy): Promise<PsiResponse | null> {
  const apiKey = process.env.PSI_API_KEY || ''
  const params: Record<string, string> = { url, strategy, locale: 'fr' }
  if (apiKey) params.key = apiKey

  try {
    const res = await axios.get<PsiResponse>(PSI_API, {
      params,
      timeout: PSI_TIMEOUT_MS,
      signal: AbortSignal.timeout(PSI_TIMEOUT_MS),
    })
    return res.data
  } catch (err) {
    console.warn(`[lighthouse] PSI ${strategy} failed:`, (err as Error).message?.slice(0, 80))
    return null
  }
}

function parsePsiResult(data: PsiResponse): { cwv: CoreWebVitals; score: number } {
  const audits = data.lighthouseResult.audits
  const perfScore = Math.round((data.lighthouseResult.categories.performance.score ?? 0) * 100)

  const lcp = audits['largest-contentful-paint']?.numericValue ?? 9999
  const cls = audits['cumulative-layout-shift']?.numericValue ?? 1
  const inp = audits['interaction-to-next-paint']?.numericValue ?? 9999
  const ttfb = audits['server-response-time']?.numericValue ?? 9999
  const fcp = audits['first-contentful-paint']?.numericValue ?? 9999
  const tbt = audits['total-blocking-time']?.numericValue ?? 9999

  const cwv: CoreWebVitals = {
    lcp: { value: Math.round(lcp / 100) / 10, unit: 's', status: vitalsStatus(lcp, [2500, 4000]) },
    cls: { value: Math.round(cls * 1000) / 1000, unit: '', status: vitalsStatus(cls, [0.1, 0.25]) },
    inp: { value: Math.round(inp), unit: 'ms', status: vitalsStatus(inp, [200, 500]) },
    ttfb: { value: Math.round(ttfb), unit: 'ms', status: vitalsStatus(ttfb, [800, 1800]) },
    fcp: { value: Math.round(fcp / 100) / 10, unit: 's', status: vitalsStatus(fcp, [1800, 3000]) },
    tbt: { value: Math.round(tbt), unit: 'ms', status: vitalsStatus(tbt, [200, 600]) },
  }

  return { cwv, score: perfScore }
}

/** Score heuristique base sur le HTML quand PSI est indisponible */
function heuristicPerformanceScore(html: string): { score: number; issues: Issue[]; recommendations: Recommendation[] } {
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []
  let score = 70  // score de base "moyen"

  // Images sans lazy loading
  const images = html.match(/<img[^>]+>/gi) || []
  const withoutLazy = images.filter(img => !img.includes('loading=') && !img.includes('lazy'))
  if (images.length > 3 && withoutLazy.length === images.length) {
    score -= 10
    issues.push({
      id: 'perf-no-lazy',
      title: 'Images sans chargement differe',
      businessLabel: `${images.length} images se chargent en meme temps — site lent sur mobile`,
      description: `Aucune image n'utilise l'attribut loading="lazy".`,
      criticality: 'majeur',
    })
    recommendations.push({
      issueId: 'perf-no-lazy',
      action: 'Ajouter loading="lazy" sur toutes les images hors ecran',
      estimatedImpact: 'Reduction du temps de chargement initial de 20 a 50%',
      effort: 'faible',
    })
  }

  // Scripts bloqueants en <head>
  const headMatch = html.match(/<head[\s\S]*?<\/head>/i)?.[0] || ''
  const blockingScripts = (headMatch.match(/<script(?![^>]*(?:defer|async|type=["']module))[^>]*src=[^>]+>/gi) || []).length
  if (blockingScripts > 2) {
    score -= 8
    issues.push({
      id: 'perf-blocking-scripts',
      title: `${blockingScripts} scripts bloquants dans le <head>`,
      businessLabel: 'Des scripts retardent l\'affichage de la page',
      description: `${blockingScripts} balises <script src> sans defer/async dans le <head>.`,
      criticality: 'majeur',
    })
    recommendations.push({
      issueId: 'perf-blocking-scripts',
      action: 'Ajouter defer ou async sur les scripts non-critiques',
      estimatedImpact: 'Amelioration du FCP et du score Lighthouse',
      effort: 'faible',
    })
  }

  // Pas de meta viewport = non mobile-friendly
  if (!html.includes('viewport')) {
    score -= 15
  }

  // CMS obsolete detecte = probablement lent
  if (html.includes('/wp-content/') && html.match(/ver=([3-5]\.\d)/)) {
    score -= 5
    issues.push({
      id: 'perf-old-cms',
      title: 'WordPress potentiellement ancien',
      businessLabel: 'Version WordPress ancienne — performances et securite degradees',
      description: 'Version WordPress ancienne detectee.',
      criticality: 'mineur',
    })
  }

  // Note : analyse PSI indisponible
  issues.push({
    id: 'perf-psi-unavailable',
    title: 'Analyse PageSpeed indisponible',
    businessLabel: 'L\'analyse precise des Core Web Vitals n\'a pas pu etre effectuee',
    description: 'L\'API Google PageSpeed Insights n\'a pas repondu. Les metriques sont estimatives.',
    criticality: 'mineur',
  })

  return { score: Math.max(0, Math.min(100, score)), issues, recommendations }
}

export async function runLighthouseJob(url: string, html?: string): Promise<{
  axisResult: AxisResult
  lighthouseResult?: LighthouseResult
}> {
  // Appels PSI en parallele avec timeout individuel
  const [mobileData, desktopData] = await Promise.all([
    fetchPsi(url, 'mobile'),
    fetchPsi(url, 'desktop'),
  ])

  // Si les deux PSI ont echoue, fallback heuristique
  if (!mobileData || !desktopData) {
    console.warn('[lighthouse] PSI unavailable — using heuristic score')
    const heuristic = heuristicPerformanceScore(html || '')
    return {
      axisResult: {
        axis: 'performance',
        score: heuristic.score,
        issues: heuristic.issues,
        recommendations: heuristic.recommendations,
        rawData: { psiAvailable: false, heuristic: true },
      },
      lighthouseResult: undefined,
      // Lien statique toujours dispo meme sans donnees PSI
      pageSpeedInsightsUrl: `https://pagespeed.web.dev/report?url=${encodeURIComponent(url)}`,
    } as any
  }

  const mobile = parsePsiResult(mobileData)
  const desktop = parsePsiResult(desktopData)

  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  if (mobile.cwv.lcp.status !== 'good') {
    issues.push({
      id: 'perf-lcp',
      title: 'Temps de chargement trop long',
      businessLabel: `La page principale met ${mobile.cwv.lcp.value}s a s'afficher (seuil Google : 2,5s)`,
      description: `LCP mobile : ${mobile.cwv.lcp.value}s`,
      criticality: mobile.cwv.lcp.status === 'poor' ? 'critique' : 'majeur',
    })
    recommendations.push({
      issueId: 'perf-lcp',
      action: 'Optimiser les images (WebP, lazy-loading), activer la mise en cache et un CDN',
      estimatedImpact: '+15% a +35% de trafic SEO selon Google',
      effort: 'moyen',
    })
  }

  if (mobile.cwv.cls.status !== 'good') {
    issues.push({
      id: 'perf-cls',
      title: 'Instabilite visuelle de la page',
      businessLabel: `Les elements bougent au chargement (CLS : ${mobile.cwv.cls.value})`,
      description: `CLS : ${mobile.cwv.cls.value}`,
      criticality: mobile.cwv.cls.status === 'poor' ? 'critique' : 'majeur',
    })
    recommendations.push({
      issueId: 'perf-cls',
      action: 'Definir les dimensions des images et iframes, eviter les insertions dynamiques',
      estimatedImpact: 'Amelioration du score Core Web Vitals Google',
      effort: 'faible',
    })
  }

  if (mobile.cwv.inp.status !== 'good') {
    issues.push({
      id: 'perf-inp',
      title: 'Reactivite insuffisante',
      businessLabel: `Interactivite trop lente (${mobile.cwv.inp.value}ms vs 200ms recommandes)`,
      description: `INP : ${mobile.cwv.inp.value}ms`,
      criticality: 'majeur',
    })
  }

  if (mobile.score < 50) {
    issues.push({
      id: 'perf-mobile-score',
      title: 'Score mobile catastrophique',
      businessLabel: `Score performance mobile : ${mobile.score}/100 — impact direct sur le classement Google`,
      description: `Score Lighthouse mobile tres bas (${mobile.score}/100)`,
      criticality: 'critique',
    })
  }

  const axisScore = Math.round(mobile.score * 0.6 + desktop.score * 0.4)

  return {
    axisResult: {
      axis: 'performance',
      score: axisScore,
      issues,
      recommendations,
      rawData: { mobileScore: mobile.score, desktopScore: desktop.score, psiAvailable: true },
    },
    lighthouseResult: {
      mobile: { ...mobile.cwv, performanceScore: mobile.score },
      desktop: { ...desktop.cwv, performanceScore: desktop.score },
      pageSpeedInsightsUrl: `https://pagespeed.web.dev/report?url=${encodeURIComponent(url)}`,
    },
  }
}
