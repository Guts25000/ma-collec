/** Où va chaque livre : calcule les rangées d'une étagère selon la largeur disponible. */
export interface ALivre { id: string; l: number; h: number; face: boolean }
export interface Place { id: string; x: number; rang: number; l: number; h: number; penche: boolean }
export interface Rangee { places: Place[]; rangees: number; trou: Place | null }

const ECART = 1.5
/** l'inclinaison du dernier livre d'une rangée, appuyé sur son voisin */
export const PENTE = 5

export function disposer(livres: ALivre[], largeur: number, trou?: { index: number; livre: ALivre } | null): Rangee {
  const liste = trou ? [...livres.slice(0, trou.index), { ...trou.livre, id: '' }, ...livres.slice(trou.index)] : livres
  const places: Place[] = []
  let x = 0
  let rang = 0
  for (const l of liste) {
    const marge = l.face ? 9 : 0
    const besoin = l.l + marge * 2
    if (x > 0 && x + besoin > largeur) { rang++; x = 0 }
    places.push({ id: l.id, x: x + marge, rang, l: l.l, h: l.h, penche: false })
    x += besoin + ECART
  }
  // s'il reste de la place, le dernier livre s'appuie sur les autres
  const der = places.at(-1)
  if (der && !trou && !livres.at(-1)?.face && places.filter((p) => p.rang === der.rang).length > 2) {
    const decale = der.h * Math.tan((PENTE * Math.PI) / 180)
    if (der.x + der.l + decale * 2 < largeur) { der.penche = true; der.x += decale }
  }
  return { places: places.filter((p) => p.id), rangees: rang + 1, trou: places.find((p) => !p.id) ?? null }
}

export interface Casier { ligne: number; x: number; l: number }

/**
 * Les étagères se partagent une planche quand elles y tiennent à deux, séparées par un montant :
 * une petite collec' remplit quand même son meuble, et chaque étagère s'élargit quand elle se remplit.
 */
export function casiers(besoins: number[], largeur: number, montant: number, parLigne: number): Casier[] {
  const lignes: number[][] = []
  besoins.forEach((b, i) => {
    const ici = lignes.at(-1)
    const pris = ici?.reduce((s, k) => s + besoins[k] + montant, 0) ?? Infinity
    if (ici && ici.length < parLigne && pris + b <= largeur) ici.push(i)
    else lignes.push([i])
  })
  const resultat: Casier[] = []
  lignes.forEach((ligne, n) => {
    const libre = largeur - montant * (ligne.length - 1)
    const total = ligne.reduce((s, k) => s + besoins[k], 0)
    let x = 0
    for (const k of ligne) {
      // la place qui reste est partagée : moitié à parts égales, moitié selon ce que chacune contient
      const l = Math.round(besoins[k] + (libre - total) * (0.5 / ligne.length + (0.5 * besoins[k]) / total))
      resultat[k] = { ligne: n, x, l }
      x += l + montant
    }
  })
  return resultat
}

/** À quelle place on lâcherait le livre, si on le lâchait ici. */
export function indexSous(places: Place[], x: number, rang: number): number {
  const i = places.findIndex((p) => p.rang > rang || (p.rang === rang && x < p.x + p.l / 2))
  return i < 0 ? places.length : i
}
