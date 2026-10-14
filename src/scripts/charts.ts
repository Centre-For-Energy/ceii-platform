/**
 * Crosshair + readout for every LineChart on the page. One listener set
 * per chart; values are written with textContent (labels are data).
 */
interface ChartData {
  xs: number[]
  xLabels: Record<string, string>
  xMin: number
  xMax: number
  suffix: string
  decimals: number
  series: { key: string; name: string; role: string; values: Record<string, number>; yPct: Record<string, number> }[]
}

const nf = (d: number) => new Intl.NumberFormat('en-NG', { minimumFractionDigits: d, maximumFractionDigits: d })

function bind(plot: HTMLElement) {
  if (plot.dataset.bound) return
  plot.dataset.bound = '1'
  const data = JSON.parse(plot.dataset.chart!) as ChartData
  const cross = plot.querySelector<HTMLElement>('.cross')!
  const tip = plot.querySelector<HTMLElement>('.tip')!
  const fmt = nf(data.decimals)
  let index = data.xs.length - 1

  const show = (i: number) => {
    index = Math.max(0, Math.min(data.xs.length - 1, i))
    const x = data.xs[index]!
    const left = ((x - data.xMin) / (data.xMax - data.xMin || 1)) * 100
    cross.hidden = false
    cross.style.left = `${left}%`
    tip.hidden = false
    tip.replaceChildren()
    const head = document.createElement('b')
    head.textContent = data.xLabels[x] ?? String(x)
    tip.append(head)
    for (const s of [...data.series].reverse()) {
      const v = s.values[x]
      if (v == null) continue
      const row = document.createElement('div')
      row.className = 'row'
      row.dataset.role = s.role
      const key = document.createElement('i')
      const name = document.createElement('span')
      name.textContent = s.name
      const val = document.createElement('strong')
      val.textContent = `${fmt.format(v)}${data.suffix}`
      row.append(key, name, val)
      tip.append(row)
    }
    const w = plot.clientWidth
    const px = (left / 100) * w
    const tw = tip.offsetWidth
    tip.style.left = `${px + 12 + tw > w ? px - tw - 12 : px + 12}px`
  }
  const hide = () => { cross.hidden = true; tip.hidden = true }

  plot.addEventListener('pointermove', (e) => {
    const r = plot.getBoundingClientRect()
    const t = (e.clientX - r.left) / r.width
    const target = data.xMin + t * (data.xMax - data.xMin)
    let best = 0
    data.xs.forEach((x, i) => { if (Math.abs(x - target) < Math.abs(data.xs[best]! - target)) best = i })
    show(best)
  })
  plot.addEventListener('pointerleave', hide)
  plot.addEventListener('focus', () => show(index))
  plot.addEventListener('blur', hide)
  plot.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1) }
    else if (e.key === 'Home') { e.preventDefault(); show(0) }
    else if (e.key === 'End') { e.preventDefault(); show(data.xs.length - 1) }
    else if (e.key === 'Escape') hide()
  })
}

document.querySelectorAll<HTMLElement>('[data-chart]').forEach(bind)
