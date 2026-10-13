/**
 * In-memory audit store — replaced by Postgres/Prisma in v2.
 * For the solo MVP, this is sufficient: audits live in Redis + in-memory.
 */
import { redis } from './redis'
import type { AuditResult, AuditProgress, JobProgress, JobType } from '@refontelab/types'

const AUDIT_TTL = 60 * 60 * 24 * 90 // 90 days in seconds

export async function saveAudit(audit: AuditResult): Promise<void> {
  await redis.set(`audit:${audit.id}`, JSON.stringify(audit), 'EX', AUDIT_TTL)
}

export async function getAudit(auditId: string): Promise<AuditResult | null> {
  const raw = await redis.get(`audit:${auditId}`)
  return raw ? (JSON.parse(raw) as AuditResult) : null
}

export async function listAudits(): Promise<AuditResult[]> {
  const keys = await redis.keys('audit:*')
  if (!keys.length) return []
  const raws = await redis.mget(...keys)
  return raws
    .filter(Boolean)
    .map(r => JSON.parse(r!) as AuditResult)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function deleteAudit(auditId: string): Promise<void> {
  await redis.del(`audit:${auditId}`)
}

export async function updateAuditProgress(
  auditId: string,
  jobType: JobType,
  jobStatus: JobProgress['status'],
  message?: string
): Promise<AuditProgress | null> {
  const audit = await getAudit(auditId)
  if (!audit) return null

  const ORDERED_JOBS: JobType[] = ['CRAWL', 'LIGHTHOUSE', 'SEO', 'ACCESSIBILITE', 'UX_UI', 'LEAD_GEN', 'MARQUE', 'SCORE']

  // Update or insert job
  const existing = audit.progress.jobs.find(j => j.jobType === jobType)
  if (existing) {
    existing.status = jobStatus
    existing.message = message
  } else {
    audit.progress.jobs.push({ jobType, status: jobStatus, message })
  }

  // Recompute global %
  const total = ORDERED_JOBS.length
  const done = audit.progress.jobs.filter(j => j.status === 'done').length
  audit.progress.globalPct = Math.round((done / total) * 100)

  await saveAudit(audit)
  return audit.progress
}
