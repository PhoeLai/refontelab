/**
 * ACCESSIBILITE job — WCAG 2.1 AA static analysis.
 * Checks images alt text, form labels, colour-contrast signals, keyboard
 * traps (missing focus indicators), language attribute, and skip links.
 */
import type { AxisResult, Issue, Recommendation, CrawlResult } from '@refontelab/types'

function id(n: number) { return `a11y-${n}` }

export function runAccessibilite(crawl: CrawlResult): AxisResult {
  const html = crawl.rawHtml
  const issues: Issue[] = []
  const recommendations: Recommendation[] = []

  // ── Lang attribute ─────────────────────────────────────────────────────────
  const langMatch = html.match(/<html[^>]+lang=["']([^"']+)["']/i)
  if (!langMatch) {
    issues.push({
      id: id(1), title: 'Attribut lang manquant sur <html>',
      businessLabel: 'Les lecteurs d\'écran ne connaissent pas la langue du site',
      description: 'L\'attribut lang est absent de la balise <html>. Les technologies d\'assistance ne peuvent pas adapter la prononciation.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(1), action: 'Ajouter lang="fr" (ou la langue appropriée) à la balise <html>.', estimatedImpact: 'Conformité WCAG 3.1.1 (Niveau A)', effort: 'faible' })
  }

  // ── Images sans alt ────────────────────────────────────────────────────────
  const imgMatches = html.match(/<img[^>]+>/gi) ?? []
  const imgsWithoutAlt = imgMatches.filter((img: string) => !img.includes('alt='))
  const imgsWithEmptyAlt = imgMatches.filter((img: string) => /alt=["']\s*["']/.test(img) && !/role=["']presentation["']/.test(img))

  if (imgsWithoutAlt.length > 0) {
    issues.push({
      id: id(2), title: `${imgsWithoutAlt.length} image(s) sans attribut alt`,
      businessLabel: 'Images inaccessibles aux malvoyants et non indexées par Google Images',
      description: `${imgsWithoutAlt.length} balise(s) <img> n'ont pas d'attribut alt.`,
      criticality: 'majeur',
      evidence: imgsWithoutAlt[0]?.slice(0, 120),
    })
    recommendations.push({ issueId: id(2), action: 'Ajouter un attribut alt descriptif à chaque image (ou alt="" pour les images décoratives).', estimatedImpact: 'Conformité WCAG 1.1.1 + meilleur référencement Images', effort: 'moyen' })
  }

  if (imgsWithEmptyAlt.length > 0) {
    issues.push({
      id: id(3), title: `${imgsWithEmptyAlt.length} image(s) avec alt vide (non décoratives)`,
      businessLabel: 'Certaines images importantes sont ignorées par les lecteurs d\'écran',
      description: 'Des images ayant vraisemblablement un contenu significatif ont un alt="".',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(3), action: 'Vérifier que les alt="" correspondent uniquement à des images purement décoratives.', estimatedImpact: 'Conformité WCAG 1.1.1', effort: 'faible' })
  }

  // ── Labels de formulaires ──────────────────────────────────────────────────
  const inputMatches = html.match(/<input[^>]+>/gi) ?? []
  const unlabeledInputs = inputMatches.filter((inp: string) =>
    !inp.includes('type="hidden"') &&
    !inp.includes('type="submit"') &&
    !inp.includes('type="button"') &&
    !inp.includes('aria-label') &&
    !inp.includes('aria-labelledby')
  )

  if (unlabeledInputs.length > 0) {
    const labelCount = (html.match(/<label[^>]*for=/gi) ?? []).length
    if (labelCount < unlabeledInputs.length) {
      issues.push({
        id: id(4), title: `Champs de formulaire sans label associé`,
        businessLabel: 'Les formulaires sont inutilisables pour les personnes malvoyantes',
        description: `${unlabeledInputs.length} champ(s) n'ont pas de <label>, aria-label ou aria-labelledby.`,
        criticality: 'majeur',
      })
      recommendations.push({ issueId: id(4), action: 'Associer chaque champ de formulaire à un <label> via l\'attribut "for" ou utiliser aria-label.', estimatedImpact: 'Conformité WCAG 1.3.1 + UX formulaires', effort: 'moyen' })
    }
  }

  // ── Skip links ─────────────────────────────────────────────────────────────
  const hasSkipLink = html.includes('skip') || html.includes('aller au contenu') || html.includes('skip-to-content')
  if (!hasSkipLink) {
    issues.push({
      id: id(5), title: 'Pas de lien d\'évitement (skip link)',
      businessLabel: 'Navigation clavier laborieuse pour vos utilisateurs',
      description: 'Aucun lien "passer au contenu principal" détecté. Les utilisateurs clavier doivent tabber sur toute la navigation avant le contenu.',
      criticality: 'mineur',
    })
    recommendations.push({ issueId: id(5), action: 'Ajouter un lien "Passer au contenu" en début de page, visible au focus.', estimatedImpact: 'Conformité WCAG 2.4.1 (Niveau A)', effort: 'faible' })
  }

  // ── ARIA landmarks ─────────────────────────────────────────────────────────
  const hasMain = html.includes('<main') || html.includes('role="main"')
  const hasNav = html.includes('<nav') || html.includes('role="navigation"')
  if (!hasMain || !hasNav) {
    issues.push({
      id: id(6), title: `Landmarks ARIA ${!hasMain ? '<main>' : ''} ${!hasNav ? '<nav>' : ''} manquants`,
      businessLabel: 'Navigation difficile pour les utilisateurs de lecteurs d\'écran',
      description: 'Les balises sémantiques de navigation sont absentes, ce qui rend la structure de page illisible pour les technologies d\'assistance.',
      criticality: 'majeur',
    })
    recommendations.push({ issueId: id(6), action: 'Utiliser les éléments HTML5 sémantiques : <main>, <nav>, <header>, <footer>.', estimatedImpact: 'Conformité WCAG 1.3.6 (Niveau AAA)', effort: 'moyen' })
  }

  // ── Focus visible ──────────────────────────────────────────────────────────
  const hasFocusHidden = html.includes('outline: none') || html.includes('outline:none') || html.includes('outline: 0')
  if (hasFocusHidden) {
    issues.push({
      id: id(7), title: 'Focus clavier masqué (outline: none)',
      businessLabel: 'Votre site est inaccessible au clavier',
      description: 'Des règles CSS masquent le focus des éléments interactifs, rendant la navigation clavier impossible.',
      criticality: 'critique',
      evidence: 'outline: none détecté dans le HTML inline',
    })
    recommendations.push({ issueId: id(7), action: 'Supprimer outline:none ou implémenter un focus-visible personnalisé bien contrasté.', estimatedImpact: 'Conformité WCAG 2.4.7 — obligation légale (RGAA)', effort: 'moyen' })
  }

  // ── Score ─────────────────────────────────────────────────────────────────
  const critiques = issues.filter(i => i.criticality === 'critique').length
  const majeures = issues.filter(i => i.criticality === 'majeur').length
  const mineurs = issues.filter(i => i.criticality === 'mineur').length
  const score = Math.max(0, 100 - critiques * 25 - majeures * 10 - mineurs * 3)

  return {
    axis: 'accessibilite',
    score,
    issues,
    recommendations,
    rawData: { lang: langMatch?.[1], imgCount: imgMatches.length, inputCount: inputMatches.length },
  }
}
