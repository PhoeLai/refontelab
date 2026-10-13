import { Router } from 'express'
import { z } from 'zod'
import { v4 as uuidv4 } from 'uuid'
import type { AuditResult, AuditProgress } from '@refontelab/types'
import { getScoreLevel } from '@refontelab/types'
import { auditQueue } from '../lib/queue'
import { saveAudit, getAudit, listAudits, deleteAudit } from '../lib/audit-store'

export const auditRouter = Router()

const StartAuditSchema = z.object({
  url: z.string().url(),
  mode: z.enum(['commercial', 'agence']).optional().default('commercial'),
  rgeEnabled: z.boolean().optional().default(false),
  prospectName: z.string().optional(),
})

// POST /api/audits — start a new audit
auditRouter.post('/', async (req, res) => {
  const parsed = StartAuditSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() })
  }

  const { url, mode, rgeEnabled, prospectName } = parsed.data

  try {
    const auditId = uuidv4()
    const domain = new URL(url).hostname.replace(/^www\./, '')

    const initialProgress: AuditProgress = {
      auditId,
      globalPct: 0,
      jobs: [],
      estimatedRemainingMs: 120_000,
    }

    const audit: AuditResult = {
      id: auditId,
      url,
      domain,
      prospectName: prospectName || domain,
      status: 'pending',
      mode,
      rgeEnabled,
      createdAt: new Date().toISOString(),
      globalScore: 0,
      scoreLevel: 'critique',
      axes: [],
      progress: initialProgress,
    }

    await saveAudit(audit)

    // Enqueue orchestrator job — crawler picks it up and chains the rest
    await auditQueue.add('orchestrate', {
      auditId,
      url,
      jobType: 'ORCHESTRATE',
      rgeEnabled,
    })

    return res.status(201).json({ auditId, status: 'pending' })
  } catch (err) {
    console.error('[POST /audits] Error creating audit:', err)
    if ((err as NodeJS.ErrnoException).message?.includes('ECONNREFUSED')) {
      return res.status(503).json({ error: 'Service indisponible — Redis ou la queue ne répondent pas. Vérifiez que redis-server est démarré.' })
    }
    return res.status(500).json({ error: "Erreur interne lors de la creation de l'audit.", detail: (err as Error).message })
  }
})

// GET /api/audits — list all audits
auditRouter.get('/', async (_req, res) => {
  const audits = await listAudits()
  return res.json(audits.map(a => ({
    id: a.id,
    url: a.url,
    domain: a.domain,
    prospectName: a.prospectName,
    status: a.status,
    mode: a.mode,
    createdAt: a.createdAt,
    completedAt: a.completedAt,
    globalScore: a.globalScore,
    scoreLevel: a.scoreLevel,
  })))
})

// GET /api/audits/:id — get full audit
auditRouter.get('/:id', async (req, res) => {
  const audit = await getAudit(req.params.id)
  if (!audit) return res.status(404).json({ error: 'Audit not found' })
  return res.json(audit)
})

// DELETE /api/audits/:id
auditRouter.delete('/:id', async (req, res) => {
  await deleteAudit(req.params.id)
  return res.status(204).send()
})

// PATCH /api/audits/:id — update prospect name
auditRouter.patch('/:id', async (req, res) => {
  const audit = await getAudit(req.params.id)
  if (!audit) return res.status(404).json({ error: 'Audit not found' })
  if (req.body.prospectName) {
    audit.prospectName = req.body.prospectName
    await saveAudit(audit)
  }
  return res.json({ id: audit.id, prospectName: audit.prospectName })
})
