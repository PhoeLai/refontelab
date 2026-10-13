'use client'
import { useEffect, useState, useRef } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/lib/api'
import type { Proposal, DevisOption, DevisLigne, DevisPhase, DevisTimeline } from '@refontelab/types'

const PLAN_COLORS = {
  essentiel: 'bg-slate-50 border-slate-200',
  complet: 'bg-propulse-50 border-propulse-300',
  premium: 'bg-amber-50 border-amber-300',
}

const AXIS_LABELS: Record<string, string> = {
  performance: 'Performance', seo: 'SEO', accessibilite: 'Accessibilité',
  ux_ui: 'UX/UI', lead_gen: 'Lead Gen', marque: 'Marque', rge: 'RGE',
}

const PHASE_LABELS: Record<DevisPhase, string> = {
  cadrage: 'Cadrage',
  design: 'Design',
  developpement: 'Développement',
  contenu: 'Contenu & SEO',
  optimisation: 'Optimisation',
  recette: 'Recette & Mise en prod',
  formation: 'Formation',
}

const PHASE_COLORS: Record<DevisPhase, string> = {
  cadrage: 'bg-blue-50 text-blue-700',
  design: 'bg-purple-50 text-purple-700',
  developpement: 'bg-indigo-50 text-indigo-700',
  contenu: 'bg-yellow-50 text-yellow-700',
  optimisation: 'bg-orange-50 text-orange-700',
  recette: 'bg-green-50 text-green-700',
  formation: 'bg-teal-50 text-teal-700',
}


function GanttChart({ timeline }: { timeline: DevisTimeline | undefined }) {
  if (!timeline) return null
  const { phases, totalWeeks, milestones } = timeline
  const weeks = Array.from({ length: totalWeeks }, (_, i) => i + 1)

  return (
    <div className="mt-4 overflow-x-auto">
      <div style={{ minWidth: '600px' }}>
        {/* En-tête semaines */}
        <div className="flex mb-2" style={{ paddingLeft: '150px' }}>
          {weeks.map(w => (
            <div
              key={w}
              style={{ flex: 1 }}
              className="text-center text-xs text-slate-400 font-medium"
            >
              S{w}
            </div>
          ))}
        </div>

        {/* Lignes de phases */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {phases.map(phase => (
            <div key={phase.phase} style={{ display: 'flex', alignItems: 'center' }}>
              {/* Label */}
              <div style={{ width: '150px', flexShrink: 0, fontSize: '11px', color: '#475569', fontWeight: 500, paddingRight: '8px', textAlign: 'right' }}>
                {phase.label}
              </div>
              {/* Grille */}
              <div style={{ display: 'flex', flex: 1, gap: '1px' }}>
                {weeks.map(w => {
                  const active = w >= phase.startWeek && w <= phase.endWeek
                  const isStart = w === phase.startWeek
                  const isEnd = w === phase.endWeek
                  return (
                    <div
                      key={w}
                      style={{
                        flex: 1,
                        height: '24px',
                        backgroundColor: active ? phase.color : '#f1f5f9',
                        opacity: active ? 0.9 : 1,
                        borderRadius: active
                          ? `${isStart ? '6px' : '0'} ${isEnd ? '6px' : '0'} ${isEnd ? '6px' : '0'} ${isStart ? '6px' : '0'}`
                          : '3px',
                      }}
                    />
                  )
                })}
              </div>
              {/* Jours */}
              <div style={{ width: '56px', flexShrink: 0, fontSize: '11px', color: '#94a3b8', paddingLeft: '8px' }}>
                {phase.joursMin === phase.joursMax ? `${phase.joursMin}j` : `${phase.joursMin}–${phase.joursMax}j`}
              </div>
            </div>
          ))}
        </div>

        {/* Jalons */}
        {milestones.length > 0 && (
          <div style={{ display: 'flex', marginTop: '12px', borderTop: '1px solid #f1f5f9', paddingTop: '8px', paddingLeft: '150px' }}>
            {weeks.map(w => {
              const m = milestones.find(ml => ml.week === w)
              return (
                <div key={w} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {m ? (
                    <>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#334155', marginBottom: '4px' }} />
                      <span style={{ fontSize: '9px', color: '#64748b', textAlign: 'center', lineHeight: '1.2', width: '48px', marginLeft: '-20px' }}>
                        {m.label}
                      </span>
                    </>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}

        <p style={{ fontSize: '11px', color: '#94a3b8', marginTop: '8px', paddingLeft: '150px' }}>
          Planning indicatif — {totalWeeks} semaines au total
        </p>
      </div>
    </div>
  )
}

function DevisOptionBlock({ option }: { option: DevisOption }) {
  const phases = [...new Set(option.lignes.map(l => l.phase))]
  return (
    <div className="border-2 border-slate-200 rounded-xl overflow-hidden">
      {/* Header option */}
      <div className={`px-5 py-4 ${option.techStack === 'wordpress' ? 'bg-blue-600' : 'bg-indigo-700'} text-white`}>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg">{option.label}</span>
              {option.recommended && (
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">Recommandé</span>
              )}
            </div>
            <p className="text-sm opacity-80 mt-0.5">{option.description}</p>
          </div>
          <div className="text-right shrink-0 ml-4">
            <div className="text-2xl font-bold">
              {option.totalPrixMin.toLocaleString('fr-FR')} €
            </div>
            <div className="text-sm opacity-70">
              → {option.totalPrixMax.toLocaleString('fr-FR')} € HT
            </div>
            <div className="text-xs opacity-60 mt-0.5">{option.delaiSemaines}</div>
          </div>
        </div>
      </div>

      {/* Planning Gantt */}
      <div className="px-5 pb-4 bg-white">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1 mt-3">Planning prévisionnel</div>
        {option.timeline && <GanttChart timeline={option.timeline} />}
      </div>

      {/* Tableau des lignes */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
              <th className="text-left px-4 py-2 w-8">#</th>
              <th className="text-left px-4 py-2">Phase</th>
              <th className="text-left px-4 py-2">Poste</th>
              <th className="text-left px-4 py-2 hidden md:table-cell">Détail</th>
              <th className="text-right px-4 py-2 whitespace-nowrap">Jours</th>
              <th className="text-right px-4 py-2 whitespace-nowrap">Prix HT</th>
            </tr>
          </thead>
          <tbody>
            {option.lignes.map((l, i) => (
              <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/50">
                <td className="px-4 py-2 text-slate-300 text-xs">{i + 1}</td>
                <td className="px-4 py-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${PHASE_COLORS[l.phase]}`}>
                    {PHASE_LABELS[l.phase]}
                  </span>
                </td>
                <td className="px-4 py-2 font-medium text-slate-800">{l.poste}</td>
                <td className="px-4 py-2 text-slate-500 hidden md:table-cell">{l.detail}</td>
                <td className="px-4 py-2 text-right text-slate-600 whitespace-nowrap">
                  {l.joursMin === l.joursMax ? `${l.joursMin}j` : `${l.joursMin}–${l.joursMax}j`}
                </td>
                <td className="px-4 py-2 text-right font-semibold text-slate-800 whitespace-nowrap">
                  {l.prixMin === l.prixMax
                    ? `${l.prixMin.toLocaleString('fr-FR')} €`
                    : `${l.prixMin.toLocaleString('fr-FR')} – ${l.prixMax.toLocaleString('fr-FR')} €`}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 font-bold text-slate-900">
              <td colSpan={4} className="px-4 py-3 text-right">TOTAL</td>
              <td className="px-4 py-3 text-right">{option.totalJoursMin}–{option.totalJoursMax}j</td>
              <td className="px-4 py-3 text-right text-propulse-700">
                {option.totalPrixMin.toLocaleString('fr-FR')} – {option.totalPrixMax.toLocaleString('fr-FR')} €
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}


export default function ProposalPage() {
  const { id } = useParams<{ id: string }>()
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [loading, setLoading] = useState(true)
  const [editingIntro, setEditingIntro] = useState(false)
  const [introText, setIntroText] = useState('')
  const [prospectName, setProspectName] = useState('')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [saving, setSaving] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const printRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.get<Proposal>(`/proposals/${id}`).then(res => {
      setProposal(res.data)
      setIntroText(res.data.customIntro || '')
      setProspectName(res.data.content.prospectName)
      if (res.data.content.priceRange) {
        setPriceMin(String(res.data.content.priceRange.min))
        setPriceMax(String(res.data.content.priceRange.max))
      }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [id])

  async function save() {
    setSaving(true)
    const body: Record<string, any> = {
      customIntro: introText,
      prospectName,
    }
    if (priceMin && priceMax) {
      body.priceRange = { min: Number(priceMin), max: Number(priceMax) }
    }
    const res = await api.patch<Proposal>(`/proposals/${id}`, body)
    setProposal(res.data)
    setSaving(false)
  }

  async function generateShare() {
    const res = await api.post(`/proposals/${id}/share`)
    setShareUrl(`${window.location.origin}${res.data.shareUrl}`)
  }

  function printPdf() {
    window.print()
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center text-slate-400">Chargement…</div>
  )
  if (!proposal) return (
    <div className="min-h-screen flex items-center justify-center text-red-400">Proposition introuvable</div>
  )

  const c = proposal.content

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Action bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-3 print:hidden">
        <a href={`/audit/${proposal.auditId}`} className="text-sm text-slate-400 hover:text-slate-600">← Audit</a>
        <div className="flex-1" />

        {/* Prospect name */}
        <input
          value={prospectName}
          onChange={e => setProspectName(e.target.value)}
          className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-48"
          placeholder="Nom du prospect"
        />

        {/* Price range */}
        <div className="flex items-center gap-1">
          <input
            value={priceMin}
            onChange={e => setPriceMin(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-24"
            placeholder="Min €"
          />
          <span className="text-slate-400">–</span>
          <input
            value={priceMax}
            onChange={e => setPriceMax(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 w-24"
            placeholder="Max €"
          />
        </div>

        <button
          onClick={save}
          disabled={saving}
          className="bg-propulse-600 text-white text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-propulse-700 disabled:opacity-50"
        >
          {saving ? 'Sauvegarde…' : 'Sauvegarder'}
        </button>
        <button
          onClick={generateShare}
          className="text-sm text-propulse-600 border border-propulse-200 px-4 py-1.5 rounded-lg hover:bg-propulse-50"
        >
          🔗 Partager
        </button>
        <button
          onClick={printPdf}
          className="text-sm bg-slate-100 px-4 py-1.5 rounded-lg hover:bg-slate-200"
        >
          ⬇️ PDF
        </button>
      </div>

      {shareUrl && (
        <div className="bg-green-50 border-b border-green-200 px-6 py-2 text-sm text-green-700 flex items-center gap-2 print:hidden">
          <span>Lien de partage :</span>
          <a href={shareUrl} target="_blank" className="font-medium underline">{shareUrl}</a>
          <button
            onClick={() => navigator.clipboard.writeText(shareUrl)}
            className="ml-2 text-xs bg-green-100 px-2 py-0.5 rounded"
          >Copier</button>
        </div>
      )}

      {/* Proposal document */}
      <div ref={printRef} className="max-w-3xl mx-auto px-4 py-10 space-y-8 print:py-0 print:max-w-full">

        {/* Cover */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center print:rounded-none print:border-0">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-propulse-600 mb-6">
            <span className="text-white text-2xl font-bold">P</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            Proposition de Refonte
          </h1>
          <p className="text-xl text-propulse-600 font-medium mb-4">{c.prospectName}</p>
          <p className="text-slate-400 text-sm">{new Date(c.generatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>

        {/* Custom intro */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 print:rounded-none print:border-0">
          {editingIntro ? (
            <div>
              <textarea
                value={introText}
                onChange={e => setIntroText(e.target.value)}
                className="w-full text-sm text-slate-700 border border-slate-200 rounded-xl p-3 min-h-[100px] focus:outline-none focus:ring-2 focus:ring-propulse-500"
                placeholder="Introduction personnalisée (optionnel)"
              />
              <button onClick={() => setEditingIntro(false)} className="mt-2 text-sm text-propulse-600">Valider</button>
            </div>
          ) : (
            <div>
              <p className="text-slate-700 leading-relaxed">
                {introText || <span className="text-slate-400 italic">Ajoutez une introduction personnalisée…</span>}
              </p>
              <button onClick={() => setEditingIntro(true)} className="mt-2 text-xs text-slate-400 hover:text-propulse-600 print:hidden">✏️ Modifier</button>
            </div>
          )}
        </div>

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
                <div className="text-xs text-slate-500 mb-1">{plan.duration}</div>
                {plan.estimatedPrice && (
                  <div className="text-lg font-bold text-propulse-700 mb-3">
                    {plan.estimatedPrice.min.toLocaleString('fr-FR')} € – {plan.estimatedPrice.max.toLocaleString('fr-FR')} € HT
                  </div>
                )}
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


        {/* Devis détaillé */}
        {c.devisProjet && (
          <div className="space-y-6">
            <div>
              <h2 className="font-bold text-lg text-slate-900 mb-1">Devis projet détaillé</h2>
              <p className="text-sm text-slate-500">Deux options techniques vous sont proposées. Les prix sont indicatifs et basés sur un TJM de {c.devisProjet.tjm} €/jour.</p>
            </div>
            {c.devisProjet.options.map(opt => (
              <DevisOptionBlock key={opt.techStack} option={opt} />
            ))}
            <p className="text-xs text-slate-400 italic">{c.devisProjet.mentionLegale}</p>
          </div>
        )}

        {/* Next step */}
        <div className="bg-slate-900 rounded-2xl p-6 text-white text-center print:rounded-none">
          <h2 className="font-bold text-lg mb-2">Prochaine étape</h2>
          <p className="text-slate-300">{c.nextStep}</p>
        </div>
      </div>
    </div>
  )
}
