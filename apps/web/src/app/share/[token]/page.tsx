'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/lib/api'
import type { Proposal } from '@refontelab/types'

const PLAN_COLORS = {
  essentiel: 'bg-slate-50 border-slate-200',
  complet: 'bg-propulse-50 border-propulse-300',
  premium: 'bg-amber-50 border-amber-300',
}

const AXIS_LABELS: Record<string, string> = {
  performance: 'Performance', seo: 'SEO', accessibilite: 'Accessibilité',
  ux_ui: 'UX/UI', lead_gen: 'Lead Gen', marque: 'Marque', rge: 'RGE',
}

export default function SharePage() {
  const { token } = useParams<{ token: string }>()
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<Proposal>(`/proposals/share/${token}`)
      .then(res => { setProposal(res.data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [token])

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center text-slate-400">Chargement…</div>
  )
  if (!proposal) return (
    <div className="min-h-screen flex items-center justify-center text-center px-4">
      <div>
        <div className="text-4xl mb-4">🔗</div>
        <h1 className="text-xl font-bold text-slate-900 mb-2">Lien expiré ou introuvable</h1>
        <p className="text-slate-500 text-sm">Ce lien de partage n'est plus valide (durée de vie : 30 jours)</p>
      </div>
    </div>
  )

  const c = proposal.content

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Read-only header */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-propulse-600 flex items-center justify-center">
            <span className="text-white font-bold text-xs">P</span>
          </div>
          <span className="font-semibold text-slate-900 text-sm">Propulse</span>
        </div>
        <div className="flex-1" />
        <button
          onClick={() => window.print()}
          className="text-sm bg-slate-100 px-4 py-1.5 rounded-lg hover:bg-slate-200"
        >
          ⬇️ PDF
        </button>
      </div>

      {/* Proposal document */}
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-8 print:py-0 print:max-w-full">

        {/* Cover */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center print:rounded-none print:border-0">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-propulse-600 mb-6">
            <span className="text-white text-2xl font-bold">P</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Proposition de Refonte</h1>
          <p className="text-xl text-propulse-600 font-medium mb-4">{c.prospectName}</p>
          <p className="text-slate-400 text-sm">{new Date(c.generatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>

        {/* Custom intro */}
        {proposal.customIntro && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 print:rounded-none print:border-0">
            <p className="text-slate-700 leading-relaxed">{proposal.customIntro}</p>
          </div>
        )}

        {/* Executive summary */}
        <div className="bg-propulse-600 rounded-2xl p-6 text-white print:rounded-none">
          <h2 className="font-bold text-lg mb-3">Résumé exécutif</h2>
          <p className="text-propulse-100 mb-4">{c.executiveSummary.headline}</p>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold">{c.executiveSummary.currentScore}</div>
              <div className="text-xs text-propulse-200 mt-1">Score actuel</div>
            </div>
            <div className="text-propulse-300 text-2xl">→</div>
            <div className="text-center">
              <div className="text-3xl font-bold">{c.executiveSummary.targetScore}</div>
              <div className="text-xs text-propulse-200 mt-1">Score estimé post-refonte</div>
            </div>
            <div className="flex-1 text-right">
              <div className="text-2xl font-bold text-green-300">
                +{c.executiveSummary.targetScore - c.executiveSummary.currentScore} pts
              </div>
              <div className="text-xs text-propulse-200">Gain estimé</div>
            </div>
          </div>
        </div>

        {/* Diagnostic */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 print:rounded-none print:border-0">
          <h2 className="font-bold text-lg text-slate-900 mb-4">Diagnostic par axe</h2>
          <div className="space-y-4">
            {c.diagnostics.map(d => (
              <div key={d.axis} className="border border-slate-100 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-slate-800">{d.axisLabel}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-bold ${d.currentScore < 50 ? 'text-red-500' : 'text-orange-500'}`}>{d.currentScore}</span>
                    <span className="text-slate-300">→</span>
                    <span className="text-sm font-bold text-green-500">{d.targetScore}</span>
                  </div>
                </div>
                <p className="text-sm text-slate-700 mb-2">{d.topProblem}</p>
                <p className="text-xs text-orange-600 bg-orange-50 px-3 py-1.5 rounded-lg">{d.estimatedImpact}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ROI */}
        <div className="bg-green-50 rounded-2xl border border-green-200 p-6 print:rounded-none">
          <h2 className="font-bold text-lg text-green-900 mb-2">ROI estimé</h2>
          <p className="text-green-800 text-base">{c.roiEstimate.summary}</p>
          {c.roiEstimate.legalRiskLabel && (
            <div className="mt-3 text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg">
              ⚠️ {c.roiEstimate.legalRiskLabel}
            </div>
          )}
        </div>

        {/* Plans */}
        <div>
          <h2 className="font-bold text-lg text-slate-900 mb-4">Plan de refonte proposé</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {c.refondePlans.map(plan => (
              <div key={plan.level} className={`rounded-xl border-2 p-4 ${PLAN_COLORS[plan.level]}`}>
                <div className="font-bold text-slate-900 mb-1">{plan.title}</div>
                <div className="text-xs text-slate-500 mb-3">{plan.duration}</div>
                <p className="text-sm text-slate-600 mb-3">{plan.description}</p>
                <div className="flex flex-wrap gap-1">
                  {plan.axes.map(ax => (
                    <span key={ax} className="text-xs bg-white/60 text-slate-600 px-2 py-0.5 rounded-full">
                      {AXIS_LABELS[ax] || ax}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Price */}
        {c.priceRange && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 print:rounded-none print:border-0">
            <h2 className="font-bold text-lg text-slate-900 mb-2">Investissement indicatif</h2>
            <div className="text-3xl font-bold text-propulse-700">
              {c.priceRange.min.toLocaleString('fr-FR')} € – {c.priceRange.max.toLocaleString('fr-FR')} € HT
            </div>
            {c.priceRange.note && <p className="text-sm text-slate-500 mt-1">{c.priceRange.note}</p>}
          </div>
        )}

        {/* Next step */}
        <div className="bg-slate-900 rounded-2xl p-6 text-white text-center print:rounded-none">
          <h2 className="font-bold text-lg mb-2">Prochaine étape</h2>
          <p className="text-slate-300">{c.nextStep}</p>
        </div>

        {/* Powered by */}
        <div className="text-center text-xs text-slate-400 pb-4 print:hidden">
          Propulsé par <span className="text-propulse-500 font-medium">Propulse</span>
        </div>
      </div>
    </div>
  )
}
