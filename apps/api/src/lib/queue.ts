import { Queue } from 'bullmq'
import { redis } from './redis'

export const AUDIT_QUEUE = 'audit-jobs'

export interface AuditJobData {
  auditId: string
  url: string
  jobType: string
  rgeEnabled?: boolean
}

export const auditQueue = new Queue<AuditJobData>(AUDIT_QUEUE, {
  connection: redis,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  }
})
