// Le Microsoft Store connaît-il des affiches en hauteur pour les gros jeux absents de Steam ?
const jeux = ['Genshin Impact', 'Minecraft', 'League of Legends', 'VALORANT', 'Fortnite', 'Roblox', 'Honkai: Star Rail', 'Zenless Zone Zero', 'Wuthering Waves', 'Rocket League', 'Fall Guys', 'Overwatch 2', 'World of Warcraft', 'Pokémon']
const H = { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }
for (const j of jeux) {
  try {
    const r = await fetch(`https://www.microsoft.com/msstoreapiprod/api/autosuggest?market=fr-fr&sources=DCatAll-Products&filter=${encodeURIComponent('+ClientType:StoreWeb')}&counts=5&query=${encodeURIComponent(j)}`, { headers: H })
    const t = await r.text(); let ids = []
    try { ids = JSON.parse(t).ResultSets.flatMap((s) => s.Suggests).filter((s) => /Game/i.test(s.Source)).map((s) => ({ nom: s.Title, id: s.Metas.find((m) => m.Key === 'BigCatalogId')?.Value })) } catch { console.log('AUTO', j, r.status, t.slice(0, 200)); continue }
    console.log('AUTO', j, '→', ids.map((x) => `${x.nom} (${x.id})`).join(' ; '))
    if (!ids.length) continue
    const c = await fetch(`https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${ids.slice(0, 4).map((x) => x.id).join(',')}&market=FR&languages=fr-FR`, { headers: H }); const d = await c.json()
    for (const p of d.Products ?? []) { const l = p.LocalizedProperties[0]; const im = l.Images.filter((i) => ['Poster', 'BoxArt', 'SuperHeroArt', 'TitledHeroArt', 'BrandedKeyArt', 'Logo'].includes(i.ImagePurpose)).map((i) => `${i.ImagePurpose} ${i.Width}x${i.Height} ${i.Uri}`); console.log('   ', p.ProductId, l.ProductTitle, '|', im.join(' | ')) }
  } catch (e) { console.log('ERREUR', j, String(e)) }
}
