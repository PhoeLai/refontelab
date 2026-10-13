'use client'
import { useState } from 'react'
import type { AuditResult, AxisResult, AuditMode } from '@refontelab/types'
import { ScoreRing } from './ScoreRing'
import { AxisCard } from './AxisCard'
import { CoreWebVitalsCard } from './CoreWebVitalsCard'
import { useAuditStore } from '@/store/audit'
import { api } from '@/lib/api'
import { useRouter } from 'next/navigation'

const AXIS_ICONS: Record<string, string> = {
  performance: '⚡',
  seo: '🔍',
  accessibilite: '♿',
  ux_ui: '✨',
  lead_gen: '🎯',
  marque: '🏷️',
  rge: '🌿',
}

const AXIS_LABELS: Record<string, string> = {
  performance: 'Performance',
  seo: 'SEO',
  accessibilite: 'Accessibilité',
  ux_ui: 'UX / UI',
  lead_gen: 'Lead Gen',
  marque: 'Marque',
  rge: 'RGE',
}

export function AuditReport({ audit }: { audit: AuditResult }) {
  const { mode, setMode } = useAuditStore()
  const [generating, setGenerating] = useState(false)
  const router = useRouter()

  const topIssues = audit.axes
    .flatMap(a => a.issues.map(i => ({ ...i, axis: a.axis })))
    .filter(i => i.criticality === 'critique' || i.criticality === 'majeur')
    .sort((a, b) => (a.criticality === 'critique' ? -1 : 1))
    .slice(0, 3)

  async function generateProposal() {
    setGenerating(true)
    try {
      const res = await api.post('/proposals', { auditId: audit.id })
      router.push(`/proposal/${res.data.id}`)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Mode toggle */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{audit.prospectName}</h1>
          <p className="text-slate-500 text-sm">{audit.url}</p>
        </div>
        <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
          {(['commercial', 'agence'] as AuditMode[]).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                mode === m
                  ? 'bg-white text-propulse-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {m === 'commercial' ? '💼 Commercial' : '🔧 Technique'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'commercial' ? (
        /* COMMERCIAL MODE */
        <div className="space-y-6">
          {/* Score + summary */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex items-start gap-8">
            <ScoreRing score={audit.globalScore} size={120} />
            <div className="flex-1">
              <div className="text-sm font-medium text-slate-500 mb-1">Score Propulse</div>
              <div className={`text-3xl font-bold mb-2 ${
                audit.globalScore < 40 ? 'text-red-500' :
                audit.globalScore < 60 ? 'text-orange-500' :
                audit.globalScore < 80 ? 'text-yellow-500' : 'text-green-500'
              }`}>{audit.globalScore}/100</div>
              <div className="text-slate-700 text-sm leading-relaxed">
                {audit.globalScore < 40
                  ? `Ce site présente des problèmes critiques qui impactent directement les ventes et la visibilité de ${audit.prospectName}.`
                  : audit.globalScore < 60
                  ? `Ce site a des lacunes importantes qui freinent la croissance de ${audit.prospectName}.`
                  : `Ce site est fonctionnel mais plusieurs optimisations permettraient d'améliorer significativement ses performances.`
                }
              </div>
            </div>
          </div>

          {/* Top 3 problems */}
          <div>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">Les 3 problèmes les plus coûteux</h2>
            <div className="space-y-3">
              {topIssues.map((issue, i) => (
                <div key={issue.id} className={`rounded-xl border p-4 ${
                  issue.criticality === 'critique' ? 'bg-red-50 border-red-200' : 'bg-orange-50 border-orange-200'
                }`}>
                  <div className="flex items-start gap-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full mt-0.5 ${
                      issue.criticality === 'critique' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'
                    }`}>{AXIS_ICONS[issue.axis]} {AXIS_LABELS[issue.axis]}</span>
                  </div>
                  <p className="text-slate-800 font-medium text-sm mt-2">{issue.businessLabel}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Axis scores grid */}
          <div>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">Scores par axe</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {audit.axes.map(ax => (
                <div key={ax.axis} className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-xl mb-1">{AXIS_ICONS[ax.axis]}</div>
                  <div className="text-sm text-slate-500 mb-2">{AXIS_LABELS[ax.axis]}</div>
                  <div className={`text-2xl font-bold ${
                    ax.score < 40 ? 'text-red-500' :
                    ax.score < 60 ? 'text-orange-500' :
                    ax.score < 80 ? 'text-yellow-500' : 'text-green-500'
                  }`}>{ax.score}</div>
                  <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        ax.score < 40 ? 'bg-red-400' :
                        ax.score < 60 ? 'bg-orange-400' :
                        ax.score < 80 ? 'bg-yellow-400' : 'bg-green-400'
                      }`}
                      style={{ width: `${ax.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CWV if available */}
          {audit.lighthouseResult && <CoreWebVitalsCard result={audit.lighthouseResult} />}

          {/* CTA */}
          <div className="bg-propulse-600 rounded-2xl p-6 text-white text-center">
            <h3 className="text-xl font-bold mb-2">Prêt à pitcher la refonte ?</h3>
            <p className="text-propulse-100 text-sm mb-4">
              Générez une proposition commerciale personnalisée en un clic
            </p>
            <button
              onClick={generateProposal}
              disabled={generating}
              className="bg-white text-propulse-700 font-semibold px-6 py-3 rounded-xl hover:bg-propulse-50 transition-colors disabled:opacity-60"
            >
              {generating ? 'Génération…' : '✨ Générer la proposition'}
            </button>
          </div>
        </div>
      ) : (
        /* AGENCE MODE — full technical detail */
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex items-start gap-8">
            <ScoreRing score={audit.globalScore} size={100} />
            <div>
              <div className="text-sm font-medium text-slate-500 mb-1">Score global Propulse</div>
              <div className="text-3xl font-bold text-slate-900">{audit.globalScore}/100</div>
              {audit.crawlResult?.stack.cms && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-full">
                    {audit.crawlResult.stack.cms}
                    {audit.crawlResult.stack.cmsVersion && ` v${audit.crawlResult.stack.cmsVersion}`}
                  </span>
                  {audit.crawlResult.stack.isObsolete && (
                    <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded-full">Obsolète</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {audit.lighthouseResult && <CoreWebVitalsCard result={audit.lighthouseResult} />}

          {audit.axes.map(ax => <AxisCard key={ax.axis} axis={ax} />)}

          <div className="bg-propulse-600 rounded-2xl p-6 text-white text-center">
            <button
              onClick={generateProposal}
              disabled={generating}
              className="bg-white text-propulse-700 font-semibold px-6 py-3 rounded-xl hover:bg-propulse-50 transition-colors disabled:opacity-60"
            >
              {generating ? 'Génération…' : '✨ Générer la proposition commerciale'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
