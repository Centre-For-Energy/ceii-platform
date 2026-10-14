/**
 * CEII Signals: a statistical screen that flags unusual moves across every
 * series the platform tracks. For each series it compares the latest change
 * with the distribution of that series' own past changes (a z-score on
 * returns), so a 2% move in a quiet currency stands out while the same move
 * in a volatile commodity does not. It describes what happened; it does not
 * forecast.
 */
export interface Signal { id: string; label: string; group: string; change: number; unit: '%' | 'abs'; z: number; period: string; asOf: string; href: string }

interface Series { id: string; label: string; group: string; points: { date: string; value: number }[]; period: string; href: string; mode?: 'pct' | 'abs' }

function zscore(s: Series, lookback = 260): Signal | null {
  const pts = s.points.slice(-(lookback + 1))
  if (pts.length < 20) return null
  const mode = s.mode ?? 'pct'
  const ch: number[] = []
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!.value, b = pts[i]!.value
    if (mode === 'pct' ? a > 0 : true) ch.push(mode === 'pct' ? ((b - a) / a) * 100 : b - a)
  }
  const last = ch.at(-1)!
  const hist = ch.slice(0, -1)
  const mean = hist.reduce((x, y) => x + y, 0) / hist.length
  const sd = Math.sqrt(hist.reduce((x, y) => x + (y - mean) ** 2, 0) / Math.max(1, hist.length - 1))
  if (!sd) return null
  return { id: s.id, label: s.label, group: s.group, change: last, unit: mode === 'pct' ? '%' : 'abs', z: (last - mean) / sd, period: s.period, asOf: pts.at(-1)!.date, href: s.href }
}

/** Every series scored, strongest moves first. */
export function screen(series: Series[]) {
  return series.map((s) => zscore(s)).filter((x): x is Signal => x !== null).sort((a, b) => Math.abs(b.z) - Math.abs(a.z))
}
export type { Series as SignalSeries }
