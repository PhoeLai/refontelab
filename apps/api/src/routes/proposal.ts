import { Router } from 'express'
import { z } from 'zod'
import { v4 as uuidv4 } from 'uuid'
import { getAudit } from '../lib/audit-store'
import { redis } from '../lib/redis'
import { buildProposal } from '../lib/proposal-engine'
import type { Proposal } from '@refontelab/types'

export const proposalRouter = Router()

const PROPOSAL_TTL = 60 * 60 * 24 * 90

const GenerateSchema = z.object({
  auditId: z.string().uuid(),
  prospectName: z.string().optional(),
  customIntro: z.string().optional(),
  priceRange: z.object({ min: z.number(), max: z.number() }).optional(),
})

// POST /api/proposals — generate a proposal
proposalRouter.post('/', async (req, res) => {
  const parsed = GenerateSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() })

  const { auditId, prospectName, customIntro, priceRange } = parsed.data
  const audit = await getAudit(auditId)
  if (!audit) return res.status(404).json({ error: 'Audit not found' })
  if (audit.status !== 'completed') return res.status(409).json({ error: 'Audit not yet completed' })

  const content = buildProposal(audit, prospectName || audit.prospectName || audit.domain)

  if (priceRange) {
    content.priceRange = { ...priceRange, currency: 'EUR' }
  }

  const proposal: Proposal = {
    id: uuidv4(),
    auditId,
    content,
    customIntro,
    shareViewCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  await redis.set(`proposal:${proposal.id}`, JSON.stringify(proposal), 'EX', PROPOSAL_TTL)
  await redis.set(`proposal:by-audit:${auditId}`, proposal.id, 'EX', PROPOSAL_TTL)

  return res.status(201).json(proposal)
})

// GET /api/proposals/share/:token — must be before /:id to avoid conflict
proposalRouter.get('/share/:token', async (req, res) => {
  const proposalId = await redis.get(`share:${req.params.token}`)
  if (!proposalId) return res.status(404).json({ error: 'Link expired or not found' })
  const raw = await redis.get(`proposal:${proposalId}`)
  if (!raw) return res.status(404).json({ error: 'Proposal not found' })
  const proposal = JSON.parse(raw) as Proposal
  proposal.shareViewCount = (proposal.shareViewCount || 0) + 1
  await redis.set(`proposal:${proposalId}`, JSON.stringify(proposal), 'EX', PROPOSAL_TTL)
  return res.json(proposal)
})

// GET /api/proposals/by-audit/:auditId
proposalRouter.get('/by-audit/:auditId', async (req, res) => {
  const proposalId = await redis.get(`proposal:by-audit:${req.params.auditId}`)
  if (!proposalId) return res.status(404).json({ error: 'No proposal for this audit' })
  const raw = await redis.get(`proposal:${proposalId}`)
  if (!raw) return res.status(404).json({ error: 'Proposal not found' })
  return res.json(JSON.parse(raw))
})

// GET /api/proposals/:id
proposalRouter.get('/:id', async (req, res) => {
  const raw = await redis.get(`proposal:${req.params.id}`)
  if (!raw) return res.status(404).json({ error: 'Proposal not found' })
  return res.json(JSON.parse(raw))
})

// PATCH /api/proposals/:id — edit text / add price
proposalRouter.patch('/:id', async (req, res) => {
  const raw = await redis.get(`proposal:${req.params.id}`)
  if (!raw) return res.status(404).json({ error: 'Proposal not found' })
  const proposal = JSON.parse(raw) as Proposal
  if (req.body.customIntro !== undefined) proposal.customIntro = req.body.customIntro
  if (req.body.priceRange !== undefined) proposal.content.priceRange = { ...req.body.priceRange, currency: 'EUR' }
  if (req.body.prospectName !== undefined) proposal.content.prospectName = req.body.prospectName
  if (req.body.nextStep !== undefined) proposal.content.nextStep = req.body.nextStep
  proposal.updatedAt = new Date().toISOString()
  await redis.set(`proposal:${proposal.id}`, JSON.stringify(proposal), 'EX', PROPOSAL_TTL)
  return res.json(proposal)
})

// POST /api/proposals/:id/share — generate share token
proposalRouter.post('/:id/share', async (req, res) => {
  const raw = await redis.get(`proposal:${req.params.id}`)
  if (!raw) return res.status(404).json({ error: 'Proposal not found' })
  const proposal = JSON.parse(raw) as Proposal
  if (!proposal.shareToken) {
    proposal.shareToken = uuidv4()
    await redis.set(`share:${proposal.shareToken}`, proposal.id, 'EX', 60 * 60 * 24 * 30)
  }
  await redis.set(`proposal:${proposal.id}`, JSON.stringify(proposal), 'EX', PROPOSAL_TTL)
  return res.json({ shareToken: proposal.shareToken, shareUrl: `/share/${proposal.shareToken}` })
})

