// ─────────────────────────────────────────────
// Audit core types
// ─────────────────────────────────────────────

export type AuditStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'

export type AuditMode = 'commercial' | 'agence'

export type AxisName =
  | 'performance'
  | 'seo'
  | 'accessibilite'
  | 'ux_ui'
  | 'lead_gen'
  | 'marque'
  | 'rge'

export type CriticalityLevel = 'critique' | 'majeur' | 'mineur'

export type ScoreLevel = 'critique' | 'a_ameliorer' | 'correct' | 'bon'

export function getScoreLevel(score: number): ScoreLevel {
  if (score < 40) return 'critique'
  if (score < 60) return 'a_ameliorer'
  if (score < 80) return 'correct'
  return 'bon'
}

// ─────────────────────────────────────────────
// Job types (queue)
// ─────────────────────────────────────────────

export type JobType =
  | 'CRAWL'
  | 'LIGHTHOUSE'
  | 'SEO'
  | 'ACCESSIBILITE'
  | 'UX_UI'
  | 'LEAD_GEN'
  | 'MARQUE'
  | 'SCORE'

export type JobStatus = 'waiting' | 'running' | 'done' | 'error'

export interface JobProgress {
  jobType: JobType
  status: JobStatus
  message?: string
  progressPct?: number
}

export interface AuditProgress {
  auditId: string
  globalPct: number
  jobs: JobProgress[]
  estimatedRemainingMs?: number
}

// ─────────────────────────────────────────────
// Crawl result
// ─────────────────────────────────────────────

export interface PageInfo {
  url: string
  title: string
  statusCode: number
  contentType: string
  loadTimeMs: number
  screenshotBase64?: string
}

export interface StackDetection {
  cms?: string
  cmsVersion?: string
  isObsolete?: boolean
  frameworks: string[]
  server?: string
  cdn?: string
  raw: Record<string, string>
}

export interface CrawlResult {
  auditId: string
  homepageUrl: string
  pages: PageInfo[]
  stack: StackDetection
  httpHeaders: Record<string, string>
  rawHtml: string
  /** HTML de toutes les pages crawlées (homepage + pages clés) — pour les checks cross-pages */
  combinedHtml?: string
  screenshotBase64?: string
}

// ─────────────────────────────────────────────
// Axis issue & recommendation
// ─────────────────────────────────────────────

export interface Issue {
  id: string
  title: string
  businessLabel: string    // formulation business, sans jargon
  description: string
  criticality: CriticalityLevel
  affectedUrl?: string
  evidence?: string        // extrait HTML ou valeur mesurée
}

export interface Recommendation {
  issueId: string
  action: string
  estimatedImpact: string  // ex: "+15% trafic organique"
  effort: 'faible' | 'moyen' | 'fort'
}

export interface AxisResult {
  axis: AxisName
  score: number            // 0-100
  issues: Issue[]
  recommendations: Recommendation[]
  rawData?: Record<string, unknown>
}

// ─────────────────────────────────────────────
// Core Web Vitals
// ─────────────────────────────────────────────

export interface CoreWebVitals {
  lcp: { value: number; unit: 's'; status: 'good' | 'needs-improvement' | 'poor' }
  cls: { value: number; unit: ''; status: 'good' | 'needs-improvement' | 'poor' }
  inp: { value: number; unit: 'ms'; status: 'good' | 'needs-improvement' | 'poor' }
  ttfb: { value: number; unit: 'ms'; status: 'good' | 'needs-improvement' | 'poor' }
  fcp: { value: number; unit: 's'; status: 'good' | 'needs-improvement' | 'poor' }
  tbt: { value: number; unit: 'ms'; status: 'good' | 'needs-improvement' | 'poor' }
}

export interface LighthouseResult {
  mobile: CoreWebVitals & { performanceScore: number }
  desktop: CoreWebVitals & { performanceScore: number }
  pageSpeedInsightsUrl: string
}

// ─────────────────────────────────────────────
// Full audit result
// ─────────────────────────────────────────────

export interface AuditResult {
  id: string
  url: string
  domain: string
  prospectName?: string
  status: AuditStatus
  mode: AuditMode
  rgeEnabled: boolean
  createdAt: string        // ISO 8601
  completedAt?: string

  globalScore: number      // 0-100
  scoreLevel: ScoreLevel

  axes: AxisResult[]
  crawlResult?: CrawlResult
  lighthouseResult?: LighthouseResult

  progress: AuditProgress
}

// ─────────────────────────────────────────────
// Commercial proposal
// ─────────────────────────────────────────────

export type RefontePlanLevel = 'essentiel' | 'complet' | 'premium'

export interface RefontePlanItem {
  level: RefontePlanLevel
  title: string
  description: string
  axes: AxisName[]
  estimatedPrice?: { min: number; max: number; currency: 'EUR' }
  duration?: string        // ex: "6–8 semaines"
}

export interface ProposalAxisDiagnostic {
  axis: AxisName
  axisLabel: string
  currentScore: number
  targetScore: number
  topProblem: string       // langage décideur
  estimatedImpact: string  // ex: "Perte estimée de 200 visites/mois"
  recommendation: string
}

export interface ROIEstimate {
  trafficGainPct?: number
  conversionGainPct?: number
  legalRiskLabel?: string
  summary: string          // ex: "Jusqu'à +35% de trafic organique estimé"
}

export interface ProposalContent {
  prospectName: string
  prospectDomain: string
  generatedAt: string      // ISO 8601
  executiveSummary: {
    currentScore: number
    targetScore: number
    headline: string       // ex: "Votre site perd des clients chaque jour"
  }
  diagnostics: ProposalAxisDiagnostic[]
  refondePlans: RefontePlanItem[]
  roiEstimate: ROIEstimate
  priceRange?: { min: number; max: number; currency: 'EUR'; note?: string }
  nextStep: string         // ex: "Planifier un appel de 30 minutes"
  devisProjet?: DevisProjet
}

export interface Proposal {
  id: string
  auditId: string
  content: ProposalContent
  customIntro?: string
  pdfUrl?: string
  shareToken?: string
  shareViewCount: number
  createdAt: string
  updatedAt: string
}


// ─────────────────────────────────────────────
// Devis projet détaillé
// ─────────────────────────────────────────────

export type TechStack = 'wordpress' | 'fullstack'

export interface DevisLigne {
  poste: string            // ex: "Maquettes UX/UI (5 pages)"
  detail: string           // description courte
  joursMin: number
  joursMax: number
  prixMin: number          // TJM * joursMin
  prixMax: number          // TJM * joursMax
  phase: DevisPhase
}

export type DevisPhase =
  | 'cadrage'
  | 'design'
  | 'developpement'
  | 'contenu'
  | 'optimisation'
  | 'recette'
  | 'formation'


export interface TimelinePhase {
  phase: DevisPhase
  label: string
  startWeek: number        // semaine de début (1-based)
  endWeek: number          // semaine de fin incluse
  joursMin: number
  joursMax: number
  color: string            // classe CSS Tailwind bg-*
  milestones?: string[]    // ex: ["Validation maquettes", "Go dev"]
}

export interface DevisTimeline {
  phases: TimelinePhase[]
  totalWeeks: number
  milestones: { week: number; label: string }[]
}

export interface DevisOption {
  techStack: TechStack
  label: string            // ex: "WordPress + Elementor Pro"
  description: string      // avantages/limites en 1 phrase
  recommended: boolean
  lignes: DevisLigne[]
  totalJoursMin: number
  totalJoursMax: number
  totalPrixMin: number
  totalPrixMax: number
  delaiSemaines: string    // ex: "8–12 semaines"
  timeline: DevisTimeline
}

export interface DevisProjet {
  options: DevisOption[]   // [wordpress, fullstack]
  tjm: number
  mentionLegale: string    // ex: "Prix HT, hors hébergement et licences tierces"
}

// ─────────────────────────────────────────────
// API request / response shapes
// ─────────────────────────────────────────────

export interface StartAuditRequest {
  url: string
  mode?: AuditMode
  rgeEnabled?: boolean
  prospectName?: string
}

export interface StartAuditResponse {
  auditId: string
  status: AuditStatus
}

export interface GenerateProposalRequest {
  auditId: string
  prospectName?: string
  customIntro?: string
  priceRange?: { min: number; max: number }
}
