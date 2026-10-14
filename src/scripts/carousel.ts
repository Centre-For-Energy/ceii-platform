/**
 * Auto-advancing carousel over a native scroll-snap track ([data-carousel]).
 * Native scrolling means touch, trackpad and keyboard all work; the script
 * adds autoplay, prev/next buttons and a progress line. Pauses on hover,
 * focus, touch and hidden tabs; autoplay steps without smooth scrolling for reduced-motion users.
 */
document.querySelectorAll<HTMLElement>('[data-carousel]').forEach((root) => {
  const track = root.querySelector<HTMLElement>('[data-car-track]')!
  const items = () => Array.from(track.querySelectorAll<HTMLElement>('[data-car-item]'))
  const progress = root.querySelector<HTMLElement>('[data-car-progress]')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const interval = Number(root.dataset.carousel) || 3800
  let timer = 0
  let hold = false

  const step = () => (items()[1]?.offsetLeft ?? 0) - (items()[0]?.offsetLeft ?? 0) || track.clientWidth * 0.8
  const atEnd = () => track.scrollLeft + track.clientWidth >= track.scrollWidth - 8
  const go = (dir: 1 | -1) => {
    if (dir === 1 && atEnd()) track.scrollTo({ left: 0, behavior: reduce ? 'auto' : 'smooth' })
    else track.scrollBy({ left: dir * step(), behavior: reduce ? 'auto' : 'smooth' })
  }
  const update = () => {
    const max = track.scrollWidth - track.clientWidth
    if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.max(0.08, track.scrollLeft / max) : 1})`
  }
  const play = () => { clearInterval(timer); if (!hold) timer = window.setInterval(() => go(1), interval) }

  root.querySelector('[data-car-next]')?.addEventListener('click', () => { go(1); play() })
  root.querySelector('[data-car-prev]')?.addEventListener('click', () => { go(-1); play() })
  track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true })
  const pause = (v: boolean) => { hold = v; play() }
  root.addEventListener('pointerenter', () => pause(true))
  root.addEventListener('pointerleave', () => pause(false))
  root.addEventListener('focusin', () => pause(true))
  root.addEventListener('focusout', () => pause(false))
  track.addEventListener('touchstart', () => pause(true), { passive: true })
  track.addEventListener('touchend', () => setTimeout(() => pause(false), 4000), { passive: true })
  document.addEventListener('visibilitychange', () => pause(document.hidden))
  // Start only when the carousel is on screen.
  new IntersectionObserver(([e]) => { if (e!.isIntersecting) play(); else clearInterval(timer) }, { threshold: 0.3 }).observe(root)
  update()
})
