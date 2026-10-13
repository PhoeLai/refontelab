'use client'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { AuditResult } from '@refontelab/types'
import Link from 'next/link'

const SCORE_COLORS: Record<string, string> = {
  critique: 'text-red-500',
  ameliorer: 'text-orange-500',
  correct: 'text-yellow-500',
  bon: 'text-green-500',
}

function ScoreBadge({ score }: { score: number }) {
  const level = score < 40 ? 'critique' : score < 60 ? 'ameliorer' : score < 80 ? 'correct' : 'bon'
  return (
    <span className={`text-2xl font-bold ${SCORE_COLORS[level]}`}>{score}</span>
  )
}

function StatusBadge({ status }: { status: AuditResult['status'] }) {
  const map = {
    pending: { label: 'En attente', cls: 'bg-slate-100 text-slate-600' },
    running: { label: 'En cours…', cls: 'bg-blue-50 text-blue-600' },
    completed: { label: 'Terminé', cls: 'bg-green-50 text-green-600' },
    failed: { label: 'Échec', cls: 'bg-red-50 text-red-600' },
    cancelled: { label: 'Annulé', cls: 'bg-slate-50 text-slate-400' },
  }
  const { label, cls } = map[status] ?? map.pending
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${cls}`}>{label}</span>
  )
}

export default function AuditsPage() {
  const [audits, setAudits] = useState<AuditResult[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<string | null>(null)

  async function load() {
    try {
      const res = await api.get<AuditResult[]>('/audits')
      setAudits(res.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function deleteAudit(id: string) {
    if (!confirm('Supprimer cet audit ?')) return
    setDeleting(id)
    await api.delete(`/audits/${id}`)
    setAudits(a => a.filter(x => x.id !== id))
    setDeleting(null)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Historique des audits</h1>
            <p className="text-slate-500 text-sm mt-1">{audits.length} audit(s) enregistré(s)</p>
          </div>
          <Link
            href="/"
            className="bg-propulse-600 text-white text-sm font-medium px-4 py-2 rounded-xl hover:bg-propulse-700 transition-colors"
          >
            + Nouvel audit
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-20 text-slate-400">Chargement…</div>
        ) : audits.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-slate-500 font-medium mb-2">Aucun audit pour le moment</p>
            <p className="text-slate-400 text-sm mb-6">Lancez votre premier audit pour qualifier un prospect</p>
            <Link
              href="/"
              className="bg-propulse-600 text-white font-medium px-6 py-3 rounded-xl hover:bg-propulse-700 transition-colors"
            >
              Analyser un site
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {audits.map(audit => (
              <div
                key={audit.id}
                className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex items-center gap-4 hover:border-propulse-200 transition-colors group"
              >
                {/* Score */}
                <div className="w-14 text-center shrink-0">
                  {audit.status === 'completed'
                    ? <ScoreBadge score={audit.globalScore} />
                    : <span className="text-2xl text-slate-300">—</span>
                  }
                  <div className="text-[10px] text-slate-400 mt-0.5">score</div>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-semibold text-slate-800 truncate">
                      {audit.prospectName || audit.domain}
                    </span>
                    <StatusBadge status={audit.status} />
                  </div>
                  <div className="text-sm text-slate-400 truncate">{audit.url}</div>
                  <div className="text-xs text-slate-400 mt-1">
                    {new Date(audit.createdAt).toLocaleDateString('fr-FR', {
                      day: 'numeric', month: 'short', year: 'numeric',
                      hour: '2-digit', minute: '2-digit'
                    })}
                  </div>
                </div>

                {/* Axis scores mini */}
                {audit.status === 'completed' && (
                  <div className="hidden sm:flex items-center gap-2">
                    {(audit.axes ?? []).slice(0, 4).map(ax => (
                      <div key={ax.axis} className="text-center">
                        <div className={`text-sm font-bold ${
                          ax.score < 40 ? 'text-red-500' :
                          ax.score < 60 ? 'text-orange-500' :
                          ax.score < 80 ? 'text-yellow-500' : 'text-green-500'
                        }`}>{ax.score}</div>
                        <div className="text-[10px] text-slate-400 uppercase">{ax.axis.slice(0, 3)}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/audit/${audit.id}`}
                    className="text-sm text-propulse-600 font-medium px-3 py-1.5 rounded-lg hover:bg-propulse-50 transition-colors"
                  >
                    Voir →
                  </Link>
                  <button
                    onClick={() => deleteAudit(audit.id)}
                    disabled={deleting === audit.id}
                    className="text-sm text-slate-400 hover:text-red-500 px-2 py-1.5 rounded-lg hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                    title="Supprimer"
                  >
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
