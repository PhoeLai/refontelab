/**
 * PERFORMANCE axis — derives an AxisResult from the LighthouseResult.
 * This is a pure transformation: no network calls needed.
 */
import type { AxisResult, Issue, Recommendation, LighthouseResult } from '@refontelab/types'

function id(n: number) { return `perf-${n}` }

export function buildPerformanceAxis(lighthouse: LighthouseResult): AxisResult {
  const { mobile, desktop } = lighthouse
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // ── LCP ────────────────────────────────────────────────────────────────────
  if (mobile.lcp.status === 'poor') {
    issues.push({
      id: id(1), title: `LCP mobile trop lent (${mobile.lcp.value}s)`,
      businessLabel: 'Votre page principale met trop de temps à charger sur mobile',
      description: `Le Largest Contentful Paint mobile est ${mobile.lcp.value}s (seuil : 2,5s). Les utilisateurs quittent les pages qui mettent plus de 3s à charger.`,
      criticality: 'critique',
      evidence: `Mobile LCP: ${mobile.lcp.value}s | Desktop LCP: ${desktop.lcp.value}s`,
    })
    recommendations.push({ issueId: id(1), action: 'Optimiser l\'image hero (WebP, lazy-load différé, preload LCP), activer le cache serveur et utiliser un CDN.', estimatedImpact: 'Réduction du taux de rebond mobile de 20–35%', effort: 'moyen' })
  } else if (mobile.lcp.status === 'needs-improvement') {
    issues.push({
      id: id(2), title: `LCP mobile à améliorer (${mobile.lcp.value}s)`,
      businessLabel: 'Chargement mobile perfectible',
      description: `LCP mobile de ${mobile.lcp.value}s — à améliorer sous 2,5s.`,
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(2), action: 'Optimiser les images héros et activer la compression Brotli/Gzip sur le serveur.', estimatedImpact: 'Meilleur classement Google + expérience utilisateur', effort: 'moyen' })
  }

  // ── CLS ────────────────────────────────────────────────────────────────────
  if (mobile.cls.status === 'poor') {
    issues.push({
      id: id(3), title: `CLS élevé (${mobile.cls.value}) — décalages visuels importants`,
      businessLabel: 'Les éléments bougent pendant le chargement et frustrent les utilisateurs',
      description: `Cumulative Layout Shift = ${mobile.cls.value} (seuil : 0,1). Des images ou publicités sans dimensions explicites déplacent le contenu.`,
      criticality: 'majeur',
      evidence: `CLS: ${mobile.cls.value}`,
    })
    recommendations.push({ issueId: id(3), action: 'Définir des dimensions width et height sur toutes les images et iframes. Réserver l\'espace pour les publicités.', estimatedImpact: 'Expérience utilisateur fluide', effort: 'moyen' })
  }

  // ── TBT / INP ─────────────────────────────────────────────────────────────
  if (mobile.tbt.status === 'poor') {
    issues.push({
      id: id(4), title: `TBT élevé (${mobile.tbt.value}ms) — page peu interactive`,
      businessLabel: 'Le site se fige pendant le chargement sur mobile',
      description: `Total Blocking Time = ${mobile.tbt.value}ms (seuil : 200ms). Le thread principal est bloqué par des scripts tiers ou du JavaScript non optimisé.`,
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(4), action: 'Différer le chargement des scripts tiers (analytics, chat, pub) et code-splitter les bundles JavaScript.', estimatedImpact: 'Score Performance +15 points', effort: 'fort' })
  }

  // ── Score mobile vs desktop ────────────────────────────────────────────────
  if (mobile.performanceScore < 50) {
    issues.push({
      id: id(5), title: `Score Performance mobile faible (${mobile.performanceScore}/100)`,
      businessLabel: 'Google pénalise votre site dans les résultats mobiles',
      description: `Le score Lighthouse mobile est ${mobile.performanceScore}/100. Google utilise le mobile-first indexing.`,
      criticality: mobile.performanceScore < 30 ? 'critique' : 'majeur',
      evidence: `Mobile: ${mobile.performanceScore}/100 | Desktop: ${desktop.performanceScore}/100`,
    })
    recommendations.push({ issueId: id(5), action: 'Plan d\'optimisation complet : images WebP, CDN, minification CSS/JS, cache HTTP, suppression des ressources bloquantes.', estimatedImpact: 'Positionnement Google + expérience mobile', effort: 'fort' })
  }

  // ── TTFB ──────────────────────────────────────────────────────────────────
  if (mobile.ttfb.status === 'poor') {
    issues.push({
      id: id(6), title: `TTFB lent (${mobile.ttfb.value}ms)`,
      businessLabel: 'Votre serveur répond lentement',
      description: `Le Time to First Byte est ${mobile.ttfb.value}ms (seuil : 800ms). L\'hébergement ou la génération serveur est trop lente.`,
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(6), action: 'Passer à un hébergement plus performant (VPS/cloud), activer le cache serveur ou utiliser un CDN avec edge computing.', estimatedImpact: 'Réduction du TTFB de 60–80%', effort: 'fort' })
  }

  // ── Score de l\'axe ───────────────────────────────────────────────────────
  // Utilise le score Lighthouse mobile comme base, penalisé par les issues
  const critiques = issues.filter(i => i.criticality === 'critique').length
  const majeures = issues.filter(i => i.criticality === 'majeur').length
  const score = Math.max(0, mobile.performanceScore - critiques * 10 - majeures * 5)

  return {
    axis: 'performance',
    score,
    issues,
    recommendations,
    rawData: {
      mobilePerfScore: mobile.performanceScore,
      desktopPerfScore: desktop.performanceScore,
      lcp: mobile.lcp.value,
      cls: mobile.cls.value,
      tbt: mobile.tbt.value,
      ttfb: mobile.ttfb.value,
    },
  }
}
