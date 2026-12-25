/** Ton compte : pseudo, photo, top 5, chiffres et activité. */
import { Camera, ImagePlus, Images, Play, Settings, Trash2 } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { activites, cleJour, ilYA, raconter } from '../activite'
import { imageVersAffiche } from '../composants/actions'
import { annoncer } from '../composants/annonces'
import { ouvrirFeuille } from '../composants/fenetre'
import { Trophees } from '../composants/Trophees'
import { Vitrine } from '../cartes/Vitrine'
import { Avatar } from '../composants/Avatar'
import { ICONE_TYPE } from '../composants/icones'
import { gabarit } from '../composants/livre/composition'
import { Livre } from '../composants/livre/Livre'
import { ouvrirMenu } from '../composants/menu'
import { Page } from '../composants/Page'
import { changerProfil, useCollection, useProfil } from '../donnees/collection'
import { meilleurs, NOM_TYPE, TYPES, type Titre, type TypeOeuvre } from '../modele'
import { LigneJour } from './Calendrier'
import { finisEn } from './Retro'

export function Compte() {
  const titres = useCollection()
  const profil = useProfil()
  // une rétro pour chaque année où au moins trois titres ont été finis
  const annees = useMemo(() => [...new Set(titres.flatMap((t) => (t.fini_le ? new Date(t.fini_le).getFullYear() : [])))].filter((a) => finisEn(titres, a).length > 2).sort((a, b) => b - a), [titres])
  const depuis = useMemo(() => titres.reduce<string | null>((m, t) => (!m || t.ajoute_le < m ? t.ajoute_le : m), null), [titres])

  async function choisirPhoto(fichier: File | undefined, quoi: 'photo' | 'couverture') {
    if (!fichier) return
    try {
      await changerProfil({ [quoi]: quoi === 'photo' ? await carre(fichier, 320) : await imageVersAffiche(fichier, 1400) })
    } catch {
      annoncer("Cette image n'a pas pu être lue. Essaie avec un JPG ou un PNG.")
    }
  }

  // sans image choisie, la bannière prend le décor de ton titre préféré
  const banniere = profil.couverture ?? titres.filter((t) => t.fond && t.note !== null).sort((a, b) => b.note! - a.note!)[0]?.fond ?? null

  return (
    <Page titre="Ton compte" className="compte" actions={<a className="rond" href="#/reglages" aria-label="Réglages"><Settings aria-hidden="true" /></a>}>
      <header className="profil carte">
        <div className="profil-banniere">
          {banniere && <img src={banniere} alt="" />}
          <button className="rond verre" aria-label="Changer la bannière" onClick={(e) => ouvrirMenu(e.currentTarget, [
            { nom: 'Choisir une image…', Icone: ImagePlus, faire: () => document.getElementById('profil-couverture')?.click() },
            !!profil.couverture && { nom: 'Retirer', Icone: Trash2, danger: true, faire: () => void changerProfil({ couverture: null }) },
          ])}><Camera aria-hidden="true" /></button>
          <input hidden type="file" id="profil-couverture" accept="image/*" onChange={(e) => void choisirPhoto(e.target.files?.[0], 'couverture')} />
        </div>
        <button className="profil-photo" aria-label="Changer la photo" onClick={(e) => ouvrirMenu(e.currentTarget, [
          { nom: 'Choisir une photo…', Icone: ImagePlus, faire: () => document.getElementById('profil-photo')?.click() },
          !!profil.photo && { nom: 'Retirer la photo', Icone: Trash2, danger: true, faire: () => void changerProfil({ photo: null }) },
        ])}><Avatar profil={profil} taille={112} /><span><Camera aria-hidden="true" /></span></button>
        <input hidden type="file" id="profil-photo" accept="image/*" onChange={(e) => void choisirPhoto(e.target.files?.[0], 'photo')} />
        <div className="profil-texte">
          <input id="profil-pseudo" key={`p-${profil.pseudo}`} className="profil-pseudo" defaultValue={profil.pseudo} placeholder="Ton pseudo" aria-label="Pseudo" maxLength={24} autoComplete="off"
            onBlur={(e) => { const v = e.target.value.trim(); if (v !== profil.pseudo) void changerProfil({ pseudo: v }) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <input id="profil-phrase" key={`f-${profil.phrase}`} className="profil-phrase" defaultValue={profil.phrase} placeholder="Une phrase sur toi" aria-label="Une phrase sur toi" maxLength={90} autoComplete="off"
            onBlur={(e) => { const v = e.target.value.trim(); if (v !== profil.phrase) void changerProfil({ phrase: v }) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          {depuis && <p className="petit-texte">Collectionne depuis {new Date(depuis).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p>}
        </div>
      </header>

      <Chiffres titres={titres} />
      {annees.length > 0 && <p className="retros">{annees.map((a) => <a key={a} className="puce" href={`#/retro/${a}`}><span><Play aria-hidden="true" /> Rétro {a}</span></a>)}</p>}
      <Top titres={titres} />
      <Trophees />
      <Vitrine />
      <div className="compte-colonnes">
        <Activite titres={titres} />
        <div className="compte-cote">
          <Repartition titres={titres} />
          <Notes titres={titres} />
          <ParMois titres={titres} />
        </div>
      </div>
    </Page>
  )
}

/** Coupe l'image en carré, au centre. */
async function carre(fichier: Blob, cote: number): Promise<string> {
  const b = await createImageBitmap(fichier)
  const c = Math.min(b.width, b.height)
  const toile = Object.assign(document.createElement('canvas'), { width: cote, height: cote })
  const d = toile.getContext('2d')!
  d.imageSmoothingQuality = 'high'
  d.drawImage(b, (b.width - c) / 2, (b.height - c) / 2, c, c, 0, 0, cote, cote)
  b.close()
  return toile.toDataURL('image/jpeg', 0.88)
}

const episodesVus = (t: Titre) => {
  if (t.type === 'anime') return t.statut === 'fini' ? (t.total ?? t.progression ?? 0) : (t.progression ?? 0)
  if (t.type !== 'serie') return 0
  if (t.statut === 'fini') return t.saisons?.reduce((a, b) => a + b, 0) ?? t.progression ?? 0
  return (t.saisons ?? []).slice(0, (t.saison ?? 1) - 1).reduce((a, b) => a + b, 0) + (t.progression ?? 0)
}

function Chiffres({ titres }: { titres: Titre[] }) {
  const vus = titres.filter((t) => t.statut !== 'a_faire')
  const somme = (f: (t: Titre) => number) => vus.reduce((s, t) => s + f(t), 0)
  const notes = titres.flatMap((t) => t.note ?? [])
  const nb = (n: number) => n.toLocaleString('fr-FR')
  const heuresFilms = Math.round(somme((t) => (t.type === 'film' && t.statut === 'fini' ? (t.duree ?? 0) : 0)) / 60)
  const tuiles = [
    { valeur: nb(titres.filter((t) => t.statut === 'fini').length), nom: 'titres finis' },
    { valeur: nb(somme((t) => (t.type === 'jeu' ? (t.progression ?? 0) : 0))), unite: 'h', nom: 'de jeu' },
    { valeur: nb(heuresFilms), unite: 'h', nom: 'de films' },
    { valeur: nb(somme(episodesVus)), nom: 'épisodes vus' },
    { valeur: nb(somme((t) => (t.type === 'manga' && t.unite !== 'chapitre' ? (t.statut === 'fini' ? (t.total ?? t.progression ?? 0) : (t.progression ?? 0)) : 0))), nom: 'tomes lus' },
    { valeur: notes.length ? (notes.reduce((a, b) => a + b, 0) / notes.length).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : '–', unite: notes.length ? '/10' : undefined, nom: 'de moyenne' },
  ]
  return <ul className="chiffres-cles">{tuiles.map((x) => <li key={x.nom} className="carte"><b>{x.valeur}{x.unite && <small>{x.unite}</small>}</b><span>{x.nom}</span></li>)}</ul>
}

/** Les cinq mieux notés, exposés sur une étagère éclairée. */
function Top({ titres }: { titres: Titre[] }) {
  const [type, setType] = useState<TypeOeuvre | null>(null)
  const notes = titres.filter((t) => t.note !== null)
  const presents = TYPES.filter((x) => notes.some((t) => t.type === x))
  const top = meilleurs(titres, type)
  return (
    <section>
      <div className="titre-section">
        <h2>Ton top 5</h2>
        {top.length > 0 && <button className="lien top-partage" onClick={() => ouvrirFeuille({ sorte: 'partage', quoi: { quoi: 'top', type } })}><Images aria-hidden="true" /> En faire une image</button>}
        {presents.length > 1 && (
          <div className="puces" role="group" aria-label="Top par type">
            <button className="puce" aria-pressed={!type} onClick={() => setType(null)}><span>Tout</span></button>
            {presents.map((x) => <button key={x} className="puce" data-type={x} aria-pressed={type === x} onClick={() => setType(type === x ? null : x)}><span>{NOM_TYPE[x].plusieurs}</span></button>)}
          </div>
        )}
      </div>
      {!top.length ? (
        <p className="carte doux">Mets des notes à tes titres&nbsp;: les cinq meilleurs s'exposeront ici.</p>
      ) : (
        <div className="top meuble matiere-noyer" style={{ '--lampe': '255 212 156', '--allumee': 1, '--fil': '-120px', '--cote': '10px' } as CSSProperties}>
          <div className="corniche" />
          <div className="niche">
            {top.map((t) => <a key={t.id} href={`#/fiche/${t.id}`} aria-label={`${t.titre}, ${t.note} sur 10`} className="top-livre" style={{ height: gabarit(t).hauteur }}><Livre t={t} face /></a>)}
          </div>
          <div className="planche"><div className="planche-dessus" /><ol className="planche-chant">{top.map((t, i) => <li key={t.id}><b>{i + 1}</b><span>{t.titre}</span><i>{t.note}/10</i></li>)}</ol></div>
        </div>
      )}
    </section>
  )
}

function Activite({ titres }: { titres: Titre[] }) {
  const [combien, setCombien] = useState(14)
  // une ligne par titre et par jour : « Fini, noté 9/10 »
  const toutes = useMemo(() => {
    const lignes = new Map<string, { jour: string; t: Titre; le: string; textes: string[] }>()
    for (const { e, t } of activites(titres)) {
      const jour = cleJour(e.le), cle = `${jour}|${t.id}`
      const l = lignes.get(cle) ?? { jour, t, le: e.le, textes: [] }
      l.textes.unshift(raconter(e, t))
      lignes.set(cle, l)
    }
    return [...lignes.values()]
  }, [titres])
  const jours = useMemo(() => {
    const m = new Map<string, typeof toutes>()
    for (const l of toutes.slice(0, combien)) m.set(l.jour, [...(m.get(l.jour) ?? []), l])
    return [...m]
  }, [toutes, combien])
  const nomDuJour = (j: string) => {
    const quand = ilYA(`${j}T12:00:00`, new Date(`${cleJour(new Date())}T12:00:00`))
    return j === cleJour(new Date()) ? "Aujourd'hui" : quand[0].toUpperCase() + quand.slice(1)
  }
  return (
    <section>
      <h2>Activité récente</h2>
      {!toutes.length ? <p className="carte doux">Ce que tu commences, finis et notes apparaîtra ici.</p> : (
        <div className="carte activite">
          {jours.map(([j, l]) => (
            <div key={j}>
              <h3 className="doux">{nomDuJour(j)}</h3>
              <ul>{l.map(({ t, le, textes }) => <LigneJour key={t.id} t={t} texte={[textes[0], ...textes.slice(1).map((x) => x[0].toLowerCase() + x.slice(1))].join(', ')} quand={new Date(le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} />)}</ul>
            </div>
          ))}
          {toutes.length > combien && <button className="bouton" onClick={() => setCombien((n) => n + 20)}>Voir plus</button>}
        </div>
      )}
    </section>
  )
}

// ——— graphiques ———

/** L'ordre des couleurs est choisi pour que deux voisines restent faciles à distinguer. */
const ORDRE: TypeOeuvre[] = ['jeu', 'film', 'anime', 'serie', 'manga']

function Repartition({ titres }: { titres: Titre[] }) {
  const parts = ORDRE.map((type) => ({ type, n: titres.filter((t) => t.type === type).length })).filter((p) => p.n)
  if (parts.length < 2) return null
  return (
    <section className="carte">
      <h3>Ta collec' par type</h3>
      <div className="empilee" aria-hidden="true">{parts.map((p) => <a key={p.type} href={`#/biblio/${p.type}`} tabIndex={-1} data-type={p.type} data-bulle={`${NOM_TYPE[p.type].plusieurs} : ${p.n}`} style={{ flexGrow: p.n }} />)}</div>
      <ul className="legende">{parts.map((p) => { const Icone = ICONE_TYPE[p.type]; return <li key={p.type} data-type={p.type}><Icone aria-hidden="true" /><span>{NOM_TYPE[p.type].plusieurs}</span><b className="chiffres">{p.n}</b></li> })}</ul>
    </section>
  )
}

function Colonnes({ titre, donnees, nomDe }: { titre: string; donnees: { nom: string; court: string; n: number }[]; nomDe: (n: number) => string }) {
  const max = Math.max(1, ...donnees.map((d) => d.n))
  return (
    <section className="carte">
      <h3>{titre}</h3>
      <div className="colonnes" aria-hidden="true">
        {donnees.map((d) => <div key={d.nom} data-bulle={`${d.nom} : ${d.n ? nomDe(d.n) : 'rien'}`}><span>{d.n === max && <b className="chiffres">{d.n}</b>}<i style={{ height: `${(d.n / max) * 100}%` }} /></span><small>{d.court}</small></div>)}
      </div>
      <table className="invisible"><caption>{titre}</caption><tbody>{donnees.map((d) => <tr key={d.nom}><th scope="row">{d.nom}</th><td>{d.n}</td></tr>)}</tbody></table>
    </section>
  )
}

function Notes({ titres }: { titres: Titre[] }) {
  const notes = titres.flatMap((t) => t.note ?? [])
  if (notes.length < 3) return null
  const donnees = Array.from({ length: 10 }, (_, i) => ({ nom: `${i + 1} sur 10`, court: String(i + 1), n: notes.filter((n) => Math.round(n) === i + 1).length }))
  return <Colonnes titre="Tes notes" donnees={donnees} nomDe={(n) => `${n} titre${n > 1 ? 's' : ''}`} />
}

function ParMois({ titres }: { titres: Titre[] }) {
  const finis = titres.filter((t) => t.statut === 'fini' && t.fini_le)
  const ici = new Date()
  const donnees = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(ici.getFullYear(), ici.getMonth() - 11 + i, 1)
    return {
      nom: d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase()),
      court: d.toLocaleDateString('fr-FR', { month: 'narrow' }),
      n: finis.filter((t) => { const f = new Date(t.fini_le!); return f.getFullYear() === d.getFullYear() && f.getMonth() === d.getMonth() }).length,
    }
  })
  if (donnees.every((d) => !d.n)) return null
  return <Colonnes titre="Finis, mois par mois" donnees={donnees} nomDe={(n) => `${n} titre${n > 1 ? 's' : ''}`} />
}
