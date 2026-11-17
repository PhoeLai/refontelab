/**
 * Audit Worker — BullMQ worker that orchestrates the full audit pipeline.
 *
 * Pipeline:
 *   1. CRAWL    — fetch HTML + detect stack (Playwright)
 *   2. LIGHTHOUSE — PageSpeed Insights API (mobile + desktop)
 *   3–7. PARALLEL — SEO, ACCESSIBILITE, UX_UI, LEAD_GEN, MARQUE
 *   8. SCORE    — compute global score, finalize audit
 *
 * Progress is broadcast via Redis pub/sub so the frontend receives
 * live Socket.IO events (see lib/progress-broadcast.ts).
 */
import { Worker, type Job } from 'bullmq'
import { redis } from '../lib/redis'
import { AUDIT_QUEUE, type AuditJobData } from '../lib/queue'
import { getAudit, saveAudit, updateAuditProgress } from '../lib/audit-store'
import { runCrawl } from '../jobs/crawl'
import { runLighthouse } from '../jobs/lighthouse'
import { runSeo } from '../jobs/seo'
import { runAccessibilite } from '../jobs/accessibilite'
import { runUxUi } from '../jobs/ux-ui'
import { runLeadGen } from '../jobs/lead-gen'
import { runMarque } from '../jobs/marque'
import { buildPerformanceAxis } from '../jobs/performance'
import { finalizeAuditScore } from '../jobs/score'
import type { CrawlResult, LighthouseResult } from '@refontelab/types'

// ── Progress helpers ─────────────────────────────────────────────────────────

async function markJobRunning(auditId: string, jobType: string, msg?: string) {
  await updateAuditProgress(auditId, jobType as any, 'running', msg)
  await broadcastProgress(auditId)
}

async function markJobDone(auditId: string, jobType: string) {
  await updateAuditProgress(auditId, jobType as any, 'done')
  await broadcastProgress(auditId)
}

async function markJobError(auditId: string, jobType: string, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  await updateAuditProgress(auditId, jobType as any, 'error', msg)
  await broadcastProgress(auditId)
}

async function broadcastProgress(auditId: string) {
  const audit = await getAudit(auditId)
  if (!audit) return
  await redis.publish(`audit:progress:${auditId}`, JSON.stringify(audit.progress))
}

// ── Worker processor ─────────────────────────────────────────────────────────

async function processAudit(job: Job<AuditJobData>): Promise<void> {
  const { auditId, url, rgeEnabled } = job.data

  const audit = await getAudit(auditId)
  if (!audit) {
    throw new Error(`Audit ${auditId} not found in store`)
  }

  // Update status
  audit.status = 'running'
  await saveAudit(audit)

  let crawl: CrawlResult
  let lighthouse: LighthouseResult

  // Helper: reload audit from Redis to avoid stale local state
  async function reload(): Promise<typeof audit> {
    const fresh = await getAudit(auditId)
    if (!fresh) throw new Error(`Audit ${auditId} disappeared from store`)
    return fresh
  }

  // ── Step 1: CRAWL ─────────────────────────────────────────────────────────
  try {
    await markJobRunning(auditId, 'CRAWL', 'Analyse des pages…')
    crawl = await runCrawl(auditId, url)
    // Reload then patch so we don't clobber progress
    const a1 = await reload()
    a1.crawlResult = crawl
    await saveAudit(a1)
    await markJobDone(auditId, 'CRAWL')
  } catch (err) {
    await markJobError(auditId, 'CRAWL', err)
    throw err
  }

  // ── Step 2: LIGHTHOUSE ───────────────────────────────────────────────────
  try {
    await markJobRunning(auditId, 'LIGHTHOUSE', 'Mesure des Core Web Vitals…')
    lighthouse = await runLighthouse(url)
    const a2 = await reload()
    a2.lighthouseResult = lighthouse
    await saveAudit(a2)
    await markJobDone(auditId, 'LIGHTHOUSE')
  } catch (err) {
    await markJobError(auditId, 'LIGHTHOUSE', err)
    // Non-fatal: use fallback
    const fallbackAudit = await reload()
    lighthouse = fallbackAudit.lighthouseResult ?? ({} as LighthouseResult)
  }

  // ── Step 3–7: Parallel axis analysis ─────────────────────────────────────
  const parallelJobs = [
    { key: 'SEO',          fn: () => runSeo(crawl) },
    { key: 'ACCESSIBILITE', fn: () => runAccessibilite(crawl) },
    { key: 'UX_UI',        fn: () => runUxUi(crawl) },
    { key: 'LEAD_GEN',     fn: () => runLeadGen(crawl) },
    { key: 'MARQUE',       fn: () => runMarque(crawl) },
  ] as const

  const axisResults = await Promise.all(
    parallelJobs.map(async ({ key, fn }) => {
      await markJobRunning(auditId, key)
      try {
        const result = fn()
        await markJobDone(auditId, key)
        return result
      } catch (err) {
        await markJobError(auditId, key, err)
        return null
      }
    })
  )

  // Save axes: reload first to preserve accumulated progress
  const performanceAxis = buildPerformanceAxis(lighthouse)
  const a3 = await reload()
  a3.axes = [
    performanceAxis,
    ...axisResults.filter(Boolean) as NonNullable<typeof axisResults[number]>[],
  ]
  await saveAudit(a3)

  // ── Step 8: SCORE ─────────────────────────────────────────────────────────
  await markJobRunning(auditId, 'SCORE', 'Calcul du score global…')
  try {
    const a4 = await reload()
    finalizeAuditScore(a4)
    // Also set all jobs to done so progress is consistent
    const ORDERED_JOBS = ['CRAWL','LIGHTHOUSE','SEO','ACCESSIBILITE','UX_UI','LEAD_GEN','MARQUE','SCORE'] as const
    for (const jt of ORDERED_JOBS) {
      const existing = a4.progress.jobs.find(j => j.jobType === jt)
      if (existing) existing.status = 'done'
      else a4.progress.jobs.push({ jobType: jt, status: 'done' })
    }
    a4.progress.globalPct = 100
    await saveAudit(a4)
    await broadcastProgress(auditId)
    console.log(`[worker] Audit ${auditId} completed — score: ${a4.globalScore}`)
  } catch (err) {
    await markJobError(auditId, 'SCORE', err)
    throw err
  }
}

// ── Worker setup ─────────────────────────────────────────────────────────────

export function startAuditWorker(): Worker {
  const worker = new Worker<AuditJobData>(
    AUDIT_QUEUE,
    processAudit,
    {
      connection: redis,
      concurrency: 3,
    }
  )

  worker.on('completed', (job: Job<AuditJobData>) => {
    console.log(`[worker] Job ${job.id} completed`)
  })

  worker.on('failed', (job: Job<AuditJobData> | undefined, err: Error) => {
    console.error(`[worker] Job ${job?.id} failed:`, err.message)
    // Mark audit as failed
    if (job?.data.auditId) {
      getAudit(job.data.auditId).then(audit => {
        if (audit && audit.status === 'running') {
          audit.status = 'failed'
          saveAudit(audit).catch(console.error)
        }
      }).catch(console.error)
    }
  })

  worker.on('error', (err: Error) => {
    console.error('[worker] Worker error:', err.message)
  })

  console.log('[worker] Audit worker started')
  return worker
}
