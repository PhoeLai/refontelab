import type { LighthouseResult } from '@refontelab/types'

const STATUS_COLORS = {
  good: 'text-green-600 bg-green-50',
  'needs-improvement': 'text-orange-600 bg-orange-50',
  poor: 'text-red-600 bg-red-50',
}

const THRESHOLDS: Record<string, { good: string; poor: string; label: string }> = {
  lcp: { good: '< 2,5s', poor: '> 4s', label: 'LCP' },
  cls: { good: '< 0,1', poor: '> 0,25', label: 'CLS' },
  inp: { good: '< 200ms', poor: '> 500ms', label: 'INP' },
  ttfb: { good: '< 800ms', poor: '> 1800ms', label: 'TTFB' },
  fcp: { good: '< 1,8s', poor: '> 3s', label: 'FCP' },
  tbt: { good: '< 200ms', poor: '> 600ms', label: 'TBT' },
}

type VitalKey = 'lcp' | 'cls' | 'inp' | 'ttfb' | 'fcp' | 'tbt'

export function CoreWebVitalsCard({ result }: { result: LighthouseResult }) {
  const vitals: VitalKey[] = ['lcp', 'cls', 'inp', 'ttfb', 'fcp', 'tbt']

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5">
      <h3 className="font-semibold text-slate-900 mb-4">Core Web Vitals</h3>

      <div className="grid grid-cols-2 gap-4">
        {(['mobile', 'desktop'] as const).map(device => (
          <div key={device}>
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
              {device === 'mobile' ? '📱 Mobile' : '🖥️ Desktop'} — Score {result[device].performanceScore}/100
            </div>
            <div className="space-y-2">
              {vitals.map(key => {
                const vital = result[device][key]
                const th = THRESHOLDS[key]
                return (
                  <div key={key} className="flex items-center gap-2">
                    <div className="w-10 text-xs font-mono text-slate-500">{th.label}</div>
                    <div className={`px-2 py-0.5 rounded text-xs font-semibold ${STATUS_COLORS[vital.status]}`}>
                      {vital.value}{vital.unit}
                    </div>
                    <div className="text-xs text-slate-400">Bon: {th.good}</div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <a
        href={result.pageSpeedInsightsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 block text-xs text-propulse-600 hover:underline text-right"
      >
        Voir le rapport Google PageSpeed →
      </a>
    </div>
  )
}
