/**
 * Adds the signed form token (see lib/formguard.ts) to every form marked
 * [data-guard], fetched when a person first interacts with the form. The
 * server only accepts tokens at least 2 s old, so submission waits for that.
 * Forms that send through their own script (data-guard-self) call
 * window.ceiiFormToken(form) before sending.
 *
 * When the page has a Cloudflare Turnstile site key (meta
 * "cf-turnstile-sitekey"), the same interaction renders the human-check
 * widget into the form's [data-turnstile] box. Its token travels in the
 * normal form field "cf-turnstile-response".
 */
const ready = new WeakMap<HTMLFormElement, Promise<void>>()

function ensureToken(form: HTMLFormElement): Promise<void> {
  let p = ready.get(form)
  if (!p) {
    p = fetch('/api/form-token', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ token: string }>)
      .then(({ token }) => {
        let input = form.querySelector<HTMLInputElement>('input[name="ft"]')
        if (!input) { input = document.createElement('input'); input.type = 'hidden'; input.name = 'ft'; form.append(input) }
        input.value = token
        const issued = Number(token.split('.')[0])
        return new Promise<void>((r) => setTimeout(r, Math.max(0, issued + 2100 - Date.now())))
      })
      .catch(() => { ready.delete(form) })
    ready.set(form, p)
  }
  return p
}

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id?: string) => void
}
const TS_WAIT = 8000
const tsKey = document.querySelector<HTMLMetaElement>('meta[name="cf-turnstile-sitekey"]')?.content
const pending = new WeakMap<HTMLFormElement, Promise<void>>()
const widgets = new WeakMap<HTMLFormElement, string>()
let loader: Promise<void> | null = null

function loadTurnstile(): Promise<void> {
  if ((window as unknown as { turnstile?: Turnstile }).turnstile) return Promise.resolve()
  loader ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Turnstile did not load'))
    document.head.append(s)
  })
  return loader
}

function ensureTurnstile(form: HTMLFormElement): Promise<void> {
  if (!tsKey) return Promise.resolve()
  let p = pending.get(form)
  if (!p) {
    p = loadTurnstile()
      .then(() => new Promise<void>((resolve) => {
        const box = form.querySelector<HTMLElement>('[data-turnstile]')
        const w = (window as unknown as { turnstile?: Turnstile }).turnstile
        if (!box || !w || box.dataset.tsRendered) { resolve(); return }
        box.dataset.tsRendered = '1'
        widgets.set(form, w.render(box, {
          sitekey: tsKey,
          action: form.dataset.turnstileAction ?? 'form',
          callback: () => resolve(),
          'error-callback': () => resolve(),
        }))
      }))
      .catch(() => { pending.delete(form) })
    pending.set(form, p)
  }
  // Never hold a send for long: if the check cannot load, the server answers with a retry message.
  return Promise.race([p, new Promise<void>((r) => setTimeout(r, TS_WAIT))])
}

function resetTurnstile(form: HTMLFormElement) {
  const w = (window as unknown as { turnstile?: Turnstile }).turnstile
  const id = widgets.get(form)
  pending.delete(form)
  if (w && id) { try { w.reset(id) } catch { /* widget already gone */ } }
}

const api = window as unknown as {
  ceiiFormToken: typeof ensureToken
  ceiiTurnstile: typeof ensureTurnstile
  ceiiTurnstileReset: typeof resetTurnstile
}
api.ceiiFormToken = ensureToken
api.ceiiTurnstile = ensureTurnstile
api.ceiiTurnstileReset = resetTurnstile

document.querySelectorAll<HTMLFormElement>('form[data-guard]').forEach((form) => {
  const wake = () => { void ensureToken(form); void ensureTurnstile(form) }
  for (const ev of ['focusin', 'pointerdown', 'keydown']) form.addEventListener(ev, wake, { once: true })
  if (form.hasAttribute('data-guard-self')) return
  let released = false
  form.addEventListener('submit', (e) => {
    if (released) return
    // Hold the native submission until the token and human check are ready, then send once.
    e.preventDefault()
    void Promise.all([ensureToken(form), ensureTurnstile(form)]).then(() => { released = true; form.requestSubmit() })
  })
})
