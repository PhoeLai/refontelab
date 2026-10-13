'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api'

export default function HomePage() {
  const [url, setUrl] = useState('')
  const [prospectName, setProspectName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await api.post('/audits', { url, prospectName: prospectName || undefined })
      router.push(`/audit/${res.data.auditId}`)
    } catch (err: any) {
      if (!err.response) {
        // Network error — API server is down
        setError('Impossible de joindre le serveur d'analyse. Vérifiez que l'API est démarrée (port 4000).')
      } else if (err.response?.status === 503) {
        setError(err.response.data?.error || 'Service temporairement indisponible (Redis ou queue).')
      } else if (err.response?.status === 400) {
        const fieldErr = err.response.data?.error?.fieldErrors?.url?.[0]
        setError(fieldErr || 'URL invalide — utilisez le format https://exemple.fr')
      } else {
        setError(err.response?.data?.error || 'Erreur inattendue. Consultez les logs du serveur.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-propulse-600 flex items-center justify-center">
            <span className="text-white font-bold text-sm">P</span>
          </div>
          <span className="font-semibold text-slate-900">Propulse</span>
        </div>
        <a href="/audits" className="text-sm text-slate-500 hover:text-slate-900 transition-colors">
          Mes audits
        </a>
      </header>

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-16">
        <div className="max-w-2xl w-full text-center">
          <div className="inline-flex items-center gap-2 bg-propulse-50 text-propulse-600 text-sm font-medium px-3 py-1 rounded-full mb-6">
            <span className="w-2 h-2 rounded-full bg-propulse-500 animate-pulse" />
            Analyse complète en moins de 3 minutes
          </div>

          <h1 className="text-4xl font-bold text-slate-900 mb-4 leading-tight">
            Transformez n'importe quel site en
            <span className="text-propulse-600"> proposition commerciale</span>
          </h1>

          <p className="text-lg text-slate-500 mb-10">
            Audit automatique · Score global · Proposition de refonte prête à envoyer
          </p>

          <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6">
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-2 text-left">
                URL du site à analyser
              </label>
              <input
                type="url"
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder="https://menuiserie-durand.fr"
                required
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-propulse-500 text-slate-900 placeholder-slate-400"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2 text-left">
                Nom du prospect <span className="text-slate-400 font-normal">(optionnel)</span>
              </label>
              <input
                type="text"
                value={prospectName}
                onChange={e => setProspectName(e.target.value)}
                placeholder="Menuiserie Durand"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-propulse-500 text-slate-900 placeholder-slate-400"
              />
            </div>

            {error && (
              <div className="mb-4 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !url}
              className="w-full bg-propulse-600 hover:bg-propulse-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors text-base"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Lancement de l'analyse…
                </span>
              ) : 'Analyser ce site →'}
            </button>
          </form>

          {/* Axes preview */}
          <div className="mt-8 grid grid-cols-3 gap-3 text-sm text-slate-500">
            {['⚡ Performance', '🔍 SEO', '♿ Accessibilité', '✨ UX/UI', '🎯 Lead Gen', '🏷️ Marque'].map(ax => (
              <div key={ax} className="bg-white rounded-lg px-3 py-2 border border-slate-200">{ax}</div>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
