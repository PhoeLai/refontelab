/**
 * Orchestrator: runs all audit jobs in sequence/parallel,
 * aggregates results, publishes progress via Redis pubsub.
 */
import type IORedis from 'ioredis'
import type { AuditResult, AxisResult, JobType } from '@refontelab/types'
import { getScoreLevel } from '@refontelab/types'
import { runCrawlJob } from './crawl'
import { runLighthouseJob } from './lighthouse'
import { runSeoJob } from './seo'
import { runAccessibiliteJob } from './accessibilite'
import { runUxUiJob } from './ux-ui'
import { runLeadGenJob } from './lead-gen'
import { runMarqueJob } from './marque'

const AUDIT_TTL = 60 * 60 * 24 * 90

async function getAudit(redis: IORedis, auditId: string): Promise<AuditResult | null> {
  const raw = await redis.get(`audit:${auditId}`)
  return raw ? JSON.parse(raw) : null
}

async function saveAudit(redis: IORedis, audit: AuditResult): Promise<void> {
  await redis.set(`audit:${audit.id}`, JSON.stringify(audit), 'EX', AUDIT_TTL)
}

async function saveAxis(redis: IORedis, auditId: string, axis: AxisResult): Promise<void> {
  await redis.set(`audit:axis:${auditId}:${axis.axis}`, JSON.stringify(axis), 'EX', AUDIT_TTL)
}

async function loadAxes(redis: IORedis, auditId: string, axisNames: string[]): Promise<AxisResult[]> {
  if (!axisNames.length) return []
  const keys = axisNames.map(n => `audit:axis:${auditId}:${n}`)
  const values = await redis.mget(...keys)
  return values.filter(Boolean).map(v => JSON.parse(v!))
}

function computeGlobalScore(axes: AxisResult[]): number {
  if (!axes.length) return 0
  const weights: Partial<Record<string, number>> = {
    performance: 25, seo: 20, accessibilite: 15, ux_ui: 20, lead_gen: 10, marque: 10,
  }
  let total = 0, weight = 0
  for (const ax of axes) {
    const w = weights[ax.axis] ?? 10
    total += ax.score * w
    weight += w
  }
  return Math.round(total / weight)
}

export async function orchestrateAudit(
  auditId: string,
  url: string,
  rgeEnabled: boolean,
  redis: IORedis
): Promise<void> {
  let audit = await getAudit(redis, auditId)
  if (!audit) throw new Error(`Audit ${auditId} not found`)

  audit.status = 'running'
  await saveAudit(redis, audit)

  try {
    // Step 1: CRAWL
    audit.progress.jobs = [{ jobType: 'CRAWL', status: 'running', message: 'Exploration du site...' }]
    audit.progress.globalPct = 0
    await redis.publish(`audit:progress:${auditId}`, JSON.stringify(audit.progress))
    await saveAudit(redis, audit)

    const crawlResult = await runCrawlJob(url)
    audit.crawlResult = crawlResult

    audit.progress.jobs[0] = { jobType: 'CRAWL', status: 'done' }
    audit.progress.globalPct = Math.round((1 / 7) * 100)
    await redis.publish(`audit:progress:${auditId}`, JSON.stringify(audit.progress))
    await saveAudit(redis, audit)

    // Step 2: Parallel jobs — each runner just returns an AxisResult
    const PARALLEL_JOB_TYPES: JobType[] = ['LIGHTHOUSE', 'SEO', 'ACCESSIBILITE', 'UX_UI', 'LEAD_GEN', 'MARQUE']
    for (const jt of PARALLEL_JOB_TYPES) {
      audit.progress.jobs.push({ jobType: jt, status: 'waiting' })
    }
    await saveAudit(redis, audit)

    const parallelJobs: Array<{ type: JobType; axisName: string; runner: () => Promise<AxisResult> }> = [
      {
        type: 'LIGHTHOUSE',
        axisName: 'performance',
        runner: async () => {
          const r = await runLighthouseJob(url, crawlResult.rawHtml)
          if (r.lighthouseResult) {
            // fire-and-forget — ne bloque pas la resolution de l'axe
            getAudit(redis, auditId).then(current => {
              if (current) { current.lighthouseResult = r.lighthouseResult; saveAudit(redis, current) }
            }).catch(() => {})
          }
          return r.axisResult
        },
      },
      { type: 'SEO',           axisName: 'seo',           runner: () => runSeoJob(url, crawlResult.combinedHtml ?? crawlResult.rawHtml) },
      { type: 'ACCESSIBILITE', axisName: 'accessibilite', runner: () => runAccessibiliteJob(url) },
      { type: 'UX_UI',         axisName: 'ux_ui',         runner: () => runUxUiJob(crawlResult.rawHtml, url) },
      { type: 'LEAD_GEN',      axisName: 'lead_gen',      runner: () => runLeadGenJob(crawlResult.combinedHtml ?? crawlResult.rawHtml) },
      { type: 'MARQUE',        axisName: 'marque',        runner: () => runMarqueJob(crawlResult.combinedHtml ?? crawlResult.rawHtml, url, crawlResult.httpHeaders) },
    ]

    // Step 3: Run all in parallel — each saves its axis to a dedicated key, returns immediately
    const results = await Promise.allSettled(
      parallelJobs.map(async (j) => {
        try {
          const axisResult = await j.runner()
          console.log(`[orchestrator] ✓ axis: ${axisResult.axis} (score: ${axisResult.score})`)
          await saveAxis(redis, auditId, axisResult)  // seul appel Redis bloquant
          return axisResult
        } catch (err) {
          console.error(`[orchestrator] ✗ axis failed: ${j.axisName}`, (err as Error).message)
          throw err
        }
      })
    )

    console.log('[orchestrator] Promise.allSettled resolved')

    // Step 4: Assemble
    const succeededAxes = parallelJobs
      .filter((_, i) => results[i].status === 'fulfilled')
      .map(j => j.axisName)

    console.log(`[orchestrator] assembling ${succeededAxes.length}/6 axes: ${succeededAxes.join(', ')}`)
    const allAxes = await loadAxes(redis, auditId, succeededAxes)
    console.log(`[orchestrator] loaded: ${allAxes.map(a => `${a.axis}(${a.score})`).join(', ')}`)

    // Step 5: Final write
    audit = (await getAudit(redis, auditId))!
    audit.axes = allAxes
    audit.globalScore = computeGlobalScore(allAxes)
    audit.scoreLevel = getScoreLevel(audit.globalScore)
    audit.status = 'completed'
    audit.completedAt = new Date().toISOString()
    audit.progress.globalPct = 100

    await saveAudit(redis, audit)
    await redis.publish(`audit:progress:${auditId}`, JSON.stringify(audit.progress))

    const failed = results.filter(r => r.status === 'rejected')
    if (failed.length) {
      console.warn(`[orchestrator] ${failed.length} job(s) failed`)
    }
    console.log(`[orchestrator] ✓ completed — score: ${audit.globalScore} — ${allAxes.length} axes`)

  } catch (err) {
    console.error('[orchestrator] fatal error:', (err as Error).message)
    const current = await getAudit(redis, auditId)
    if (current) {
      current.status = 'failed'
      await saveAudit(redis, current)
      await redis.publish(`audit:progress:${auditId}`, JSON.stringify(current.progress))
    }
    throw err
  }
}
