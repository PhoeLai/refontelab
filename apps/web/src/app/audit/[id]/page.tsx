'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { getSocket } from '@/lib/socket'
import { useAuditStore } from '@/store/audit'
import type { AuditResult, AuditProgress, JobProgress } from '@refontelab/types'
import { AuditReport } from '@/components/audit/AuditReport'

const JOB_LABELS: Record<string, string> = {
  CRAWL: 'Exploration du site',
  LIGHTHOUSE: 'Performance & Core Web Vitals',
  SEO: 'Référencement SEO',
  ACCESSIBILITE: 'Accessibilité WCAG',
  UX_UI: 'Expérience Utilisateur',
  LEAD_GEN: 'Génération de Leads',
  MARQUE: 'Image de Marque',
  SCORE: 'Calcul du score final',
}

function StatusIcon({ status }: { status: JobProgress['status'] }) {
  if (status === 'done') return <span className="text-green-500">✓</span>
  if (status === 'error') return <span className="text-red-500">✗</span>
  if (status === 'running') return (
    <svg className="animate-spin w-4 h-4 text-propulse-500" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
    </svg>
  )
  return <span className="text-slate-300">○</span>
}

export default function AuditPage() {
  const { id } = useParams<{ id: string }>()
  const { audit, setAudit, progress, setProgress, reset } = useAuditStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Reset stale state from previous audit
    reset()

    let pollInterval: ReturnType<typeof setInterval> | null = null
    let completed = false

    const loadAudit = async () => {
      try {
        const res = await api.get<AuditResult>(`/audits/${id}`)
        setAudit(res.data)
        setProgress(res.data.progress)
        setLoading(false)
        if (res.data.status === 'completed' || res.data.status === 'failed') {
          completed = true
          if (pollInterval) clearInterval(pollInterval)
        }
        return res.data
      } catch {
        setLoading(false)
        return null
      }
    }

    // Load initial state
    loadAudit()

    // Subscribe to real-time progress via Socket.IO
    const socket = getSocket()
    socket.emit('subscribe:audit', id)
    socket.on('progress', (p: AuditProgress) => {
      setProgress(p)
      if (p.globalPct === 100) {
        api.get<AuditResult>(`/audits/${id}`).then(res => {
          setAudit(res.data)
          completed = true
          if (pollInterval) clearInterval(pollInterval)
        })
      }
    })

    // Fallback polling every 2s (catches missed socket events)
    pollInterval = setInterval(() => {
      if (!completed) loadAudit()
    }, 2000)

    return () => {
      socket.emit('unsubscribe:audit', id)
      socket.off('progress')
      if (pollInterval) clearInterval(pollInterval)
    }
  }, [id])

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-slate-500">Chargement…</div>
    </div>
  )

  const isCompleted = audit?.status === 'completed'
  const pct = progress?.globalPct ?? 0
  const jobs = progress?.jobs ?? []

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center gap-4">
        <a href="/" className="text-slate-400 hover:text-slate-600 text-sm">← Nouvel audit</a>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-propulse-600 flex items-center justify-center">
            <span className="text-white font-bold text-xs">P</span>
          </div>
          <span className="font-semibold text-slate-900 text-sm">
            {audit?.prospectName || audit?.domain || 'Audit en cours'}
          </span>
        </div>
      </header>

      {!isCompleted ? (
        /* Progress view */
        <div className="max-w-2xl mx-auto px-4 py-16">
          <div className="text-center mb-10">
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Analyse en cours…</h1>
            <p className="text-slate-500">{audit?.url}</p>
          </div>

          {/* Progress bar */}
          <div className="mb-8">
            <div className="flex justify-between text-sm text-slate-500 mb-2">
              <span>Progression</span>
              <span className="font-medium">{pct}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-propulse-600 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Job list */}
          <div className="space-y-3">
            {Object.entries(JOB_LABELS).map(([jobType, label]) => {
              const job = jobs.find(j => j.jobType === jobType)
              const status = job?.status ?? 'waiting'
              return (
                <div
                  key={jobType}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                    status === 'running' ? 'border-propulse-200 bg-propulse-50' :
                    status === 'done' ? 'border-green-100 bg-green-50' :
                    status === 'error' ? 'border-red-100 bg-red-50' :
                    'border-slate-100 bg-white'
                  }`}
                >
                  <StatusIcon status={status} />
                  <span className={`text-sm font-medium ${
                    status === 'running' ? 'text-propulse-700' :
                    status === 'done' ? 'text-green-700' :
                    status === 'error' ? 'text-red-700' :
                    'text-slate-400'
                  }`}>{label}</span>
                  {job?.message && status === 'error' && (
                    <span className="ml-auto text-xs text-red-500">{job.message}</span>
                  )}
                </div>
              )
            })}
          </div>

          {audit?.status === 'failed' && (
            <div className="mt-6 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm text-center">
              L'analyse a échoué. <a href="/" className="underline">Réessayer</a>
            </div>
          )}
        </div>
      ) : (
        /* Report view */
        <AuditReport audit={audit!} />
      )}
    </main>
  )
}
