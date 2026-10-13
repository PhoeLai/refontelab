'use client'
import { useState } from 'react'
import type { AxisResult } from '@refontelab/types'

const AXIS_ICONS: Record<string, string> = {
  performance: '⚡', seo: '🔍', accessibilite: '♿',
  ux_ui: '✨', lead_gen: '🎯', marque: '🏷️', rge: '🌿',
}
const AXIS_LABELS: Record<string, string> = {
  performance: 'Performance', seo: 'SEO', accessibilite: 'Accessibilité',
  ux_ui: 'UX / UI', lead_gen: 'Lead Generation', marque: 'Image de Marque', rge: 'RGE',
}

const CRITICALITY_COLORS: Record<string, string> = {
  critique: 'bg-red-100 text-red-700 border-red-200',
  majeur: 'bg-orange-100 text-orange-700 border-orange-200',
  mineur: 'bg-yellow-50 text-yellow-700 border-yellow-200',
}

export function AxisCard({ axis }: { axis: AxisResult }) {
  const [open, setOpen] = useState(false)

  const scoreColor =
    axis.score < 40 ? 'text-red-500' :
    axis.score < 60 ? 'text-orange-500' :
    axis.score < 80 ? 'text-yellow-500' : 'text-green-500'

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-4 px-5 py-4 hover:bg-slate-50 transition-colors text-left"
      >
        <span className="text-xl">{AXIS_ICONS[axis.axis]}</span>
        <div className="flex-1">
          <div className="font-semibold text-slate-800">{AXIS_LABELS[axis.axis]}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {axis.issues.length} problème(s) · {axis.issues.filter(i => i.criticality === 'critique').length} critique(s)
          </div>
        </div>
        <div className={`text-2xl font-bold ${scoreColor}`}>{axis.score}</div>
        <span className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>

      {open && (
        <div className="border-t border-slate-100 px-5 py-4 space-y-3">
          {axis.issues.length === 0 ? (
            <p className="text-sm text-green-600">✓ Aucun problème détecté</p>
          ) : (
            axis.issues.map(issue => (
              <div key={issue.id} className={`rounded-lg border p-3 ${CRITICALITY_COLORS[issue.criticality]}`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-xs font-bold uppercase tracking-wide ${
                    issue.criticality === 'critique' ? 'text-red-600' :
                    issue.criticality === 'majeur' ? 'text-orange-600' : 'text-yellow-600'
                  }`}>{issue.criticality}</span>
                </div>
                <p className="text-sm font-medium text-slate-800">{issue.title}</p>
                <p className="text-xs text-slate-600 mt-1">{issue.description}</p>
                {issue.evidence && (
                  <code className="mt-2 block text-xs bg-white/60 px-2 py-1 rounded font-mono text-slate-600 overflow-x-auto">
                    {issue.evidence.slice(0, 150)}
                  </code>
                )}
              </div>
            ))
          )}

          {axis.recommendations.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Recommandations</h4>
              {axis.recommendations.map(r => (
                <div key={r.issueId} className="text-sm text-slate-700 flex gap-2">
                  <span className="text-propulse-500 mt-0.5">→</span>
                  <div>
                    <p>{r.action}</p>
                    <p className="text-xs text-green-600 mt-0.5">{r.estimatedImpact}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
