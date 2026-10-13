export function ScoreRing({ score, size = 100 }: { score: number; size?: number }) {
  const r = (size / 2) - 8
  const circumference = 2 * Math.PI * r
  const offset = circumference - (score / 100) * circumference

  const color =
    score < 40 ? '#ef4444' :
    score < 60 ? '#f97316' :
    score < 80 ? '#eab308' : '#22c55e'

  const label =
    score < 40 ? 'Critique' :
    score < 60 ? 'À améliorer' :
    score < 80 ? 'Correct' : 'Bon'

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#e2e8f0" strokeWidth="6" />
        <circle
          cx={size/2} cy={size/2} r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="score-ring"
        />
        <text
          x={size/2} y={size/2}
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ transform: 'rotate(90deg)', transformOrigin: `${size/2}px ${size/2}px`, fontSize: size > 80 ? '22px' : '16px', fontWeight: 700, fill: color }}
        >
          {score}
        </text>
      </svg>
      <span className="text-xs font-medium" style={{ color }}>{label}</span>
    </div>
  )
}
