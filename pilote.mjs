// Un petit client WebDriver : pilote une vraie appli ou un vrai navigateur (Windows, iPhone, Linux).
import { writeFileSync } from 'node:fs'
export const pause = (ms) => new Promise((r) => setTimeout(r, ms))
export async function session(base, capacites) {
  const appel = async (m, chemin, corps) => {
    const r = await fetch(base + chemin, { method: m, headers: { 'content-type': 'application/json' }, body: corps === undefined ? undefined : JSON.stringify(corps) })
    const j = await r.json()
    if (j.value?.error) throw new Error(`${j.value.error}: ${j.value.message}`)
    return j.value
  }
  const s = await appel('POST', '/session', { capabilities: { alwaysMatch: capacites } })
  const S = `/session/${s.sessionId}`
  await appel('POST', S + '/timeouts', { script: 90000 }).catch(() => {})
  const js = (code, ...args) => appel('POST', S + '/execute/sync', { script: code, args })
  const jsa = (code, ...args) => appel('POST', S + '/execute/async', { script: `const fin = arguments[arguments.length - 1], a = [...arguments].slice(0, -1); (async (...a) => { ${code} })(...a).then((v) => fin({ v }), (e) => fin({ erreur: String(e?.stack ?? e) }))`, args }).then((r) => { if (r?.erreur) throw new Error(r.erreur); return r?.v })
  const attendre = async (code, ms = 20000, ...args) => { const fin = Date.now() + ms; for (;;) { const v = await js(code, ...args); if (v) return v; if (Date.now() > fin) throw new Error('délai : ' + code.slice(0, 200)); await pause(250) } }
  const el = async (css) => Object.values(await appel('POST', S + '/element', { using: 'css selector', value: css }))[0]
  const xp = async (x) => Object.values(await appel('POST', S + '/element', { using: 'xpath', value: x }))[0]
  return {
    infos: s.capabilities, js, jsa, attendre, appel: (m, c, b) => appel(m, S + c, b),
    aller: (url) => appel('POST', S + '/url', { url }),
    clic: async (css) => appel('POST', `${S}/element/${await el(css)}/click`, {}),
    clicTexte: async (t, balise = 'button') => appel('POST', `${S}/element/${await xp(`//${balise}[contains(normalize-space(.), "${t}")]`)}/click`, {}),
    clicNom: async (t) => appel('POST', `${S}/element/${await xp(`//*[@aria-label="${t}"]`)}/click`, {}),
    taper: async (css, texte) => appel('POST', `${S}/element/${await el(css)}/value`, { text: texte }),
    survoler: async (css) => appel('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'souris', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 200, x: 0, y: 0, origin: { 'element-6066-11e4-a52e-4f735466cecf': await el(css) } }] }] }),
    glisser: async (de, vers, dy = 0) => appel('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'souris', parameters: { pointerType: 'mouse' }, actions: [
      { type: 'pointerMove', duration: 100, x: 0, y: 0, origin: { 'element-6066-11e4-a52e-4f735466cecf': await el(de) } }, { type: 'pointerDown', button: 0 },
      { type: 'pointerMove', duration: 300, x: 30, y: 10, origin: 'pointer' }, { type: 'pointerMove', duration: 500, x: 0, y: dy, origin: { 'element-6066-11e4-a52e-4f735466cecf': await el(vers) } }, { type: 'pause', duration: 250 }, { type: 'pointerUp', button: 0 }] }] }),
    photo: async (f) => writeFileSync(f, Buffer.from(await appel('GET', S + '/screenshot'), 'base64')),
    fermer: () => appel('DELETE', S).catch(() => {}),
  }
}
