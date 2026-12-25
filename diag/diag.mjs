const UA = { 'User-Agent': 'MaCollec/2.0 (https://github.com/Guts25000/ma-collec)' }
const api = async (l, p) => { const u = new URL(`https://${l}.wikipedia.org/w/api.php`); for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: 2, ...p })) u.searchParams.set(k, v); const r = await fetch(u, { headers: UA }); const t = await r.text(); try { return JSON.parse(t) } catch { return { erreur: r.status + ' ' + t.slice(0, 200) } } }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const titres = ["Bienvenue chez les Ch'tis", 'Barbie (film)', 'Barbie (film, 2023)', 'Coco (film, 2017)', 'Coco (film)', 'Taxi (film, 1998)', 'Taxi (film)', 'Les Gardiens de la Galaxie (film)', "Star Wars, épisode V : L'Empire contre-attaque", 'Star Wars, épisode III : La Revanche des Sith', "Le Seigneur des anneaux : La Communauté de l'anneau", 'Le Seigneur des anneaux : Le Retour du roi', 'WALL-E', 'Spider-Man (film)', 'Spider-Man (film, 2002)', 'Valorant', 'Genshin Impact', 'Minecraft', 'League of Legends', "Harry Potter à l'école des sorciers (film)", 'Le Comte de Monte-Cristo (film, 2024)', 'The Legend of Zelda: Ocarina of Time', 'Pokémon Écarlate et Violet', 'Fortnite', 'Fortnite Battle Royale']
const fr = await api('fr', { redirects: 1, prop: 'description|langlinks|pageprops', ppprop: 'wikibase_item', lllang: 'en', lllimit: 200, titles: titres.join('|') })
console.log(JSON.stringify(fr.query?.redirects ?? fr))
const en = []
for (const p of fr.query?.pages ?? []) { const a = p.langlinks?.[0]?.title; if (a) en.push(a); console.log('FR', p.title, '|', p.description, '|', a, '|', p.pageprops?.wikibase_item, p.missing ? 'ABSENT' : '') }
await pause(1000)
const im = await api('en', { redirects: 1, prop: 'pageimages|images', piprop: 'thumbnail|name', pithumbsize: 500, pilicense: 'any', pilimit: 50, imlimit: 500, titles: en.join('|') })
for (const p of im.query?.pages ?? []) console.log('EN', p.title, '|', p.pageimage, '|', p.thumbnail?.source?.slice(0, 160), '|', p.thumbnail?.width, p.thumbnail?.height, '| images:', (p.images ?? []).map((i) => i.title.replace('File:', '')).filter((x) => /\.(jpg|jpeg|png|webp)$/i.test(x)).slice(0, 12).join(' ; '))
console.log(JSON.stringify(im.continue ?? im.erreur ?? ''))
for (const q of ['Barbie', 'Coco', 'Taxi', "Bienvenue chez les Ch tis", 'Les Gardiens de la Galaxie', 'Valorant', 'Le Comte de Monte Cristo']) {
  await pause(1200)
  const theme = q === 'Valorant' ? 'video-games' : 'films'
  const r = await api('fr', { generator: 'search', gsrsearch: `${q} articletopic:${theme}`, gsrlimit: 20, prop: 'description' })
  console.log('CHERCHE', q, '→', (r.query?.pages ?? []).sort((a, b) => a.index - b.index).map((p) => `${p.title} [${p.description}]`).join(' ; ') || JSON.stringify(r).slice(0, 300))
  await pause(1200)
  const s = await api('fr', { generator: 'prefixsearch', gpssearch: `${q} (${theme === 'films' ? 'film' : 'jeu'}`, gpslimit: 10, prop: 'description' })
  console.log('PREFIXE', q, '→', (s.query?.pages ?? []).sort((a, b) => a.index - b.index).map((p) => `${p.title} [${p.description}]`).join(' ; ') || JSON.stringify(s).slice(0, 300))
}
