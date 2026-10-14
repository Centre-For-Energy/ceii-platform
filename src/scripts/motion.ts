/**
 * Motion system. Progressive: without JavaScript every element is visible;
 * with it, elements marked [data-reveal] rise into place as they enter the
 * viewport. Above-the-fold elements reveal on the first frame, so nothing
 * the visitor needs is ever held back. Under reduced motion the same effects
 * run as fades in place (see global.css); only parallax is switched off.
 */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const root = document.documentElement

function reveal() {
  const els = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)')
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-in'))
    return
  }
  // Stagger children of [data-stagger] containers.
  document.querySelectorAll<HTMLElement>('[data-stagger]').forEach((group) => {
    const step = Number(group.dataset.stagger) || 70
    Array.from(group.querySelectorAll<HTMLElement>(':scope > [data-reveal]')).forEach((el, i) => {
      el.style.setProperty('--reveal-delay', `${Math.min(i * step, 600)}ms`)
    })
  })
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('is-in')
        io.unobserve(e.target)
        const counter = e.target.querySelector<HTMLElement>('[data-count]') ?? (e.target.matches('[data-count]') ? (e.target as HTMLElement) : null)
        if (counter) count(counter)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  )
  els.forEach((el) => io.observe(el))
}

/** Count a number up to its final value. The final value is already in the HTML. */
function count(el: HTMLElement) {
  if (el.dataset.counted) return
  el.dataset.counted = '1'
  const target = Number(el.dataset.count)
  if (!Number.isFinite(target)) return
  const decimals = Number(el.dataset.decimals ?? 0)
  const prefix = el.dataset.prefix ?? ''
  const suffix = el.dataset.suffix ?? ''
  const fmt = new Intl.NumberFormat('en-NG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  const start = performance.now()
  const dur = 900
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / dur)
    const eased = 1 - Math.pow(1 - t, 4)
    el.textContent = `${prefix}${fmt.format(target * eased)}${suffix}`
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

/** Subtle parallax for [data-parallax] media on larger screens. */
function parallax() {
  if (reduce || !window.matchMedia('(min-width: 64rem)').matches) return
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]'))
  if (!items.length) return
  let ticking = false
  const update = () => {
    ticking = false
    const vh = window.innerHeight
    for (const el of items) {
      const r = el.getBoundingClientRect()
      if (r.bottom < 0 || r.top > vh) continue
      const speed = Number(el.dataset.parallax) || 0.12
      const offset = (r.top + r.height / 2 - vh / 2) * -speed
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0) scale(1.08)`
    }
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update) } }, { passive: true })
  update()
}

/** Thin progress bar while the next page loads (MPA navigation). */
function navProgress() {
  const bar = document.createElement('div')
  bar.className = 'nav-progress'
  document.body.append(bar)
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a')
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('download')) return
    const url = new URL(a.href, location.href)
    if (url.origin !== location.origin || url.pathname === location.pathname || url.pathname.startsWith('/api/')) return
    bar.classList.add('run')
  })
  window.addEventListener('pageshow', () => bar.classList.remove('run'))
}

/** Split headings into masked words that rise in sequence. */
function splitHeadings() {
  const sel = 'main .h-display, main .h-1, main .statement, main .pull'
  document.querySelectorAll<HTMLElement>(sel).forEach((h) => {
    if (h.dataset.split || h.closest('[data-hero], .term, [data-no-split]')) return
    h.dataset.split = '1'
    let n = 0
    const wrapText = (node: Text) => {
      const parts = node.textContent!.split(/(\s+)/)
      const frag = document.createDocumentFragment()
      for (const p of parts) {
        if (!p) continue
        if (/^\s+$/.test(p)) { frag.append(document.createTextNode(p)); continue }
        const outer = document.createElement('span'); outer.className = 'w'
        const inner = document.createElement('span'); inner.textContent = p; inner.style.setProperty('--i', String(n++))
        outer.append(inner); frag.append(outer)
      }
      node.replaceWith(frag)
    }
    Array.from(h.childNodes).forEach((c) => { if (c.nodeType === 3) wrapText(c as Text) })
    h.removeAttribute('data-reveal')
    h.dataset.reveal = 'split'
  })
}

/** Images open with a clip-and-zoom reveal as they enter. */
function imageReveals() {
  document.querySelectorAll<HTMLElement>('main .photo, main .portrait, main .nc-img, main .pimg, main .mem-art').forEach((el) => {
    if (el.closest('[data-hero]') || el.hasAttribute('data-reveal') || el.closest('[data-reveal="mask"]')) return
    el.dataset.reveal = 'img'
  })
}

/** Header hides while scrolling down, returns on scroll up. */
function smartHeader() {
  const header = document.querySelector<HTMLElement>('[data-header]')
  if (!header) return
  let last = scrollY, ticking = false
  addEventListener('scroll', () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => {
      const y = scrollY
      const down = y > last && y > 320
      header.classList.toggle('tucked', down && !document.querySelector('dialog[open]'))
      last = y
      ticking = false
    })
  }, { passive: true })
}

/** Floating back-to-top with scroll progress ring. */
function backToTop() {
  const b = document.createElement('a')
  b.href = '#top'
  b.className = 'to-top'
  b.setAttribute('aria-label', 'Back to top')
  b.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" class="trk"/><circle cx="22" cy="22" r="20" class="prg" pathLength="1"/><path d="M22 29V15M16 21l6-6 6 6" class="arw"/></svg>'
  // Inside the footer landmark, so assistive technology finds it in a region.
  ;(document.querySelector('footer') ?? document.body).append(b)
  const prg = b.querySelector<SVGCircleElement>('.prg')!
  let ticking = false
  addEventListener('scroll', () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight
      const p = max > 0 ? scrollY / max : 0
      prg.style.strokeDashoffset = String(1 - p)
      b.classList.toggle('show', scrollY > 700)
      ticking = false
    })
  }, { passive: true })
}

root.classList.add('js')
splitHeadings()
imageReveals()
reveal()
smartHeader()
backToTop()
parallax()
navProgress()
