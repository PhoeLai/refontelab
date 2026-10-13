import type { Server as SocketIO } from 'socket.io'
import { redisForSub } from './redis'

/**
 * Listen for progress events published by workers, then broadcast via Socket.IO.
 * Workers publish: PUBLISH audit:progress:<auditId> <JSON AuditProgress>
 */
export function setupAuditProgressBroadcast(io: SocketIO) {
  redisForSub.psubscribe('audit:progress:*', (err) => {
    if (err) console.error('[ws] psubscribe error', err)
  })

  redisForSub.on('pmessage', (_pattern, channel, message) => {
    const auditId = channel.split(':').pop()
    if (!auditId) return
    try {
      const progress = JSON.parse(message)
      io.to(`audit:${auditId}`).emit('progress', progress)
    } catch (e) {
      console.error('[ws] failed to parse progress message', e)
    }
  })

  io.on('connection', (socket) => {
    socket.on('subscribe:audit', (auditId: string) => {
      socket.join(`audit:${auditId}`)
    })
    socket.on('unsubscribe:audit', (auditId: string) => {
      socket.leave(`audit:${auditId}`)
    })
  })
}
