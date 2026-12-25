// des logos libres pour les gros jeux sans image
const H = { 'User-Agent': 'MaCollec/2.0 (https://github.com/Guts25000/ma-collec)' }
for (const q of ['intitle:Minecraft intitle:logo', 'intitle:Fortnite', 'intitle:"Clash Royale"', 'intitle:Roblox intitle:logo', 'intitle:Pokémon intitle:logo', 'intitle:Minecraft intitle:svg']) {
  const u = new URL('https://commons.wikimedia.org/w/api.php')
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: 2, generator: 'search', gsrsearch: q, gsrnamespace: 6, gsrlimit: 20, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'LicenseShortName' })) u.searchParams.set(k, v)
  const r = await (await fetch(u, { headers: H })).json()
  console.log('Q', q, r.query ? '' : JSON.stringify(r).slice(0, 200))
  for (const p of (r.query?.pages ?? []).sort((a, b) => a.index - b.index)) { const i = p.imageinfo?.[0]; console.log('   ', p.title, `${i?.width}x${i?.height}`, i?.extmetadata?.LicenseShortName?.value, i?.thumburl?.split('?')[0]) }
  await new Promise((s) => setTimeout(s, 900))
}
