import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { createServer } from 'http'
import { Server as SocketIO } from 'socket.io'
import { auditRouter } from './routes/audit'
import { proposalRouter } from './routes/proposal'
import { setupAuditProgressBroadcast } from './lib/progress-broadcast'
import { startAuditWorker } from './workers/audit-worker'

const app = express()
const httpServer = createServer(app)

export const io = new SocketIO(httpServer, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }
})

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }))
app.use(express.json())

app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }))

app.use('/api/audits', auditRouter)
app.use('/api/proposals', proposalRouter)

setupAuditProgressBroadcast(io)

// ── Global error handler ────────────────────────────────────────────────────
// Must be registered AFTER all routes. Catches any error passed via next(err)
// or thrown inside async route handlers (Express 5 / express-async-errors).
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[api] Unhandled error:', err.message)
  if (!res.headersSent) {
    res.status(500).json({
      error: 'Erreur interne du serveur.',
      detail: process.env.NODE_ENV !== 'production' ? err.message : undefined,
    })
  }
})

const PORT = Number(process.env.PORT) || 4000
httpServer.listen(PORT, () => {
  console.log(`[api] listening on http://localhost:${PORT}`)
  startAuditWorker()
})
