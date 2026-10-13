import 'dotenv/config'
import { Worker } from 'bullmq'
import IORedis from 'ioredis'
import { orchestrateAudit } from './jobs/orchestrator'

const redis = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
})

const AUDIT_QUEUE = 'audit-jobs'

const worker = new Worker(
  AUDIT_QUEUE,
  async (job) => {
    console.log(`[worker] processing job ${job.name} for audit ${job.data.auditId}`)
    if (job.name === 'orchestrate') {
      await orchestrateAudit(job.data.auditId, job.data.url, job.data.rgeEnabled ?? false, redis)
    }
  },
  {
    connection: redis,
    concurrency: 1,          // 1 seul audit à la fois — évite la contention Redis + stall sur Playwright
    lockDuration: 180_000,   // 3 min — Lighthouse PSI peut prendre 60s+
    lockRenewTime: 15_000,   // renouvelle le lock toutes les 15s
    maxStalledCount: 0,      // ne jamais re-marquer un job comme stalled (on gère les timeouts nous-mêmes)
  }
)

worker.on('completed', (job) => {
  console.log(`[worker] ✓ job ${job.id} completed`)
})

worker.on('failed', (job, err) => {
  console.error(`[worker] ✗ job ${job?.id} failed:`, err.message)
})

console.log('[crawler] worker started, waiting for jobs…')
