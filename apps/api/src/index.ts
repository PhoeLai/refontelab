import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { createServer } from 'http'
import { Server as SocketIO } from 'socket.io'
import { auditRouter } from './routes/audit'
import { proposalRouter } from './routes/proposal'
import { setupAuditProgressBroadcast } from './lib/progress-broadcast'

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

const PORT = Number(process.env.PORT) || 4000
httpServer.listen(PORT, () => {
  console.log(`[api] listening on http://localhost:${PORT}`)
})
