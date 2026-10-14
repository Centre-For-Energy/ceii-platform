/**
 * Adds the signed form token (see lib/formguard.ts) to every form marked
 * [data-guard], fetched when a person first interacts with the form. The
 * server only accepts tokens at least 2 s old, so submission waits for that.
 * Forms that send through their own script (data-guard-self) call
 * window.ceiiFormToken(form) before sending.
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
;(window as unknown as { ceiiFormToken: typeof ensureToken }).ceiiFormToken = ensureToken

document.querySelectorAll<HTMLFormElement>('form[data-guard]').forEach((form) => {
  for (const ev of ['focusin', 'pointerdown', 'keydown']) form.addEventListener(ev, () => void ensureToken(form), { once: true })
  if (form.hasAttribute('data-guard-self')) return
  let released = false
  form.addEventListener('submit', (e) => {
    if (released) return
    // Hold the native submission until the token is ready (autofill, a very fast person), then send once.
    e.preventDefault()
    void ensureToken(form).then(() => { released = true; form.requestSubmit() })
  })
})
