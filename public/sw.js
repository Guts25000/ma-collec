/**
 * Pour la version web : garde l'appli sur le téléphone, pour qu'elle s'ouvre même sans Internet.
 *  - la page : on prend la dernière version en ligne, et celle gardée si le réseau ne répond pas ;
 *  - les fichiers de assets/ ont un nom qui change à chaque version : une fois gardés, inutile de les redemander.
 * Tes titres ne passent pas par ici : ils sont dans la base du navigateur.
 */
const RESERVE = 'ma-collec-2'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(caches.keys().then((noms) => Promise.all(noms.filter((n) => n !== RESERVE).map((n) => caches.delete(n)))).then(() => self.clients.claim())),
)

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(e.request).then((garde) => garde ?? prendre(e.request)))
    return
  }
  e.respondWith(prendre(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }).then((garde) => garde ?? caches.match('./'))))
})

async function prendre(demande) {
  const reponse = await fetch(demande)
  if (reponse.ok) {
    const reserve = await caches.open(RESERVE)
    await reserve.put(demande, reponse.clone())
    if (demande.mode === 'navigate') void nettoyer(reserve, await reponse.clone().text())
  }
  return reponse
}

/** Après une mise à jour, on jette les fichiers dont la nouvelle page ne se sert plus. */
async function nettoyer(reserve, page) {
  const actuels = [...page.matchAll(/assets\/[\w.-]+/g)].map((m) => m[0])
  const js = actuels.find((f) => /index-.*\.js$/.test(f))
  if (!js) return
  const code = await (await caches.match(new URL(js, location.href)))?.text()
  if (!code) return
  const css = actuels.find((f) => f.endsWith('.css'))
  const style = css ? await (await caches.match(new URL(css, location.href)))?.text() : ''
  for (const d of await reserve.keys()) {
    const nom = d.url.split('/assets/')[1]
    if (nom && !page.includes(nom) && !code.includes(nom) && !(style ?? '').includes(nom)) await reserve.delete(d)
  }
}
