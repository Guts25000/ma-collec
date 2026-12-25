/** Les fenêtres par-dessus l'écran : changer une image, personnaliser une tranche, décorer un meuble, corriger les acteurs. */
import { DoorOpen, ClipboardPaste, GalleryVerticalEnd, ImagePlus, Layers, ListVideo, MonitorPlay, Plus, Repeat2, RotateCcw, Swords, Trash2, Trophy, X, ZoomIn, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { autresImages } from '../catalogues/habillage'
import { changerMeuble, changerReglage, modifier, reglages, trouver, useCollection, useMeuble, useReglage } from '../donnees/collection'
import { useBoite } from '../donnees/etat'
import { NOM_TYPE, nomStatut, TYPES, type Role, type StyleDos, type Titre, type TypeOeuvre } from '../modele'
import { imageVersAffiche } from './actions'
import { annoncer } from './annonces'
import { depuisJour } from './champs'
import { couleursDe, couleursDeLAffiche } from './couleurs'
import { Recto } from '../cartes/Carte'
import { aSonImage, choisirImage } from '../donnees/imagesChoisies'
import { feuille, fermerFeuille, type ImageLibre } from './fenetre'
import { composer } from './livre/composition'
import { Livre } from './livre/Livre'
import { POLICES, policeDe } from './livre/polices'
import { LUMIERES, MATIERES } from './matieres'
import { Partage } from './Partage'
import { Affiche } from './Vignette'

export function Feuilles() {
  const f = useBoite(feuille)
  if (!f) return null
  if (f.sorte === 'meuble') return <DecorerMeuble type={f.type} />
  if (f.sorte === 'dates') return <DatesManquantes />
  if (f.sorte === 'nouveautes') return <Nouveautes />
  if (f.sorte === 'partage') return <Partage quoi={f.quoi} />
  if (f.sorte === 'image-libre') return <ChangerImage key={f.cible.cle} cible={pourImageLibre(f.cible)} />
  const t = trouver(f.id)
  if (!t) return null
  if (f.sorte === 'image') return <ChangerImage key={f.id} cible={pourTitre(t)} />
  if (f.sorte === 'roles') return <CorrigerRoles key={f.id} t={t} />
  return <PersonnaliserDos id={f.id} />
}

export function Feuille({ titre, gauche, droite, large, children, fermer = fermerFeuille }: { titre: string; gauche?: ReactNode; droite?: ReactNode; large?: number; children: ReactNode; fermer?: () => void }) {
  const boite = useRef<HTMLDialogElement>(null)
  useEffect(() => { boite.current?.showModal() }, [])
  return (
    <dialog ref={boite} className="feuille" style={large ? ({ '--large': `${large}px` } as CSSProperties) : undefined} aria-label={titre}
      onCancel={(e) => { e.preventDefault(); fermer() }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fermer() } }}>
      <div className="feuille-tete">
        <span>{gauche ?? <button className="lien" onClick={fermer}>Annuler</button>}</span>
        <h2>{titre}</h2>
        <span>{droite ?? <button className="rond" onClick={fermer} aria-label="Fermer"><X aria-hidden="true" /></button>}</span>
      </div>
      <div className="feuille-corps">{children}</div>
    </dialog>
  )
}

// ——— changer l'image ———

interface Cadre { l: number; h: number }
interface CibleImage {
  cadre: Cadre
  actuelle: string | null
  apercu: (image: string | null) => ReactNode
  autres: (signal: AbortSignal) => Promise<string[]>
  /** rend de quoi annuler */
  enregistrer: (image: string) => Promise<() => Promise<void>>
  /** absent quand l'image est déjà celle d'origine */
  remettre?: () => Promise<unknown>
}

const pourTitre = (t: Titre): CibleImage => ({
  cadre: { l: 220, h: 330 },
  actuelle: t.affiche,
  apercu: (choix) => <Affiche t={{ ...t, affiche: choix ?? t.affiche }} grande={choix} />,
  autres: (signal) => autresImages(t, reglages.lire().tmdb_cle ?? null, signal),
  enregistrer: async (affiche) => {
    await modifier(t.id, { affiche, affiche_origine: t.affiche_origine ?? t.affiche, couleurs: (await couleursDeLAffiche(affiche)) ?? t.couleurs })
    return () => modifier(t.id, { affiche: t.affiche, affiche_origine: t.affiche_origine, couleurs: t.couleurs })
  },
  remettre: t.affiche_origine ? async () => modifier(t.id, { affiche: t.affiche_origine, affiche_origine: null, couleurs: await couleursDeLAffiche(t.affiche_origine!) }) : undefined,
})

const pourImageLibre = (x: ImageLibre): CibleImage => ({
  cadre: { l: 220, h: Math.round(220 * x.rapport) },
  actuelle: x.image,
  apercu: (choix) => x.carte
    ? <span className="carte-objet"><Recto c={x.carte} forcee={choix} vivante /></span>
    : <Affiche t={{ titre: x.titre, type: x.type, affiche: choix ?? x.image, logo: null, couleurs: null }} grande={choix} />,
  autres: x.autres,
  enregistrer: (image) => choisirImage(x.cle, image),
  remettre: aSonImage(x.cle) ? () => choisirImage(x.cle, null) : undefined,
})

function ChangerImage({ cible }: { cible: CibleImage }) {
  const { cadre } = cible
  const [autres, setAutres] = useState<string[] | null>(null)
  const [choix, setChoix] = useState<string | null>(null)
  const [locale, setLocale] = useState<{ url: string; l: number; h: number } | null>(null)
  const [cadrage, setCadrage] = useState({ x: 0, y: 0, zoom: 1 })
  const [erreur, setErreur] = useState<string | null>(null)
  const [survol, setSurvol] = useState(false)

  useEffect(() => {
    const coupure = new AbortController()
    cible.autres(coupure.signal)
      .catch(() => [])
      .then((l) => { if (!coupure.signal.aborted) setAutres(l.filter((u) => u !== cible.actuelle)) })
    return () => coupure.abort()
  }, [])

  async function prendre(fichier: Blob | null | undefined) {
    if (!fichier) return
    try {
      const b = await createImageBitmap(fichier)
      setLocale({ url: URL.createObjectURL(fichier), l: b.width, h: b.height })
      b.close()
      setChoix(null)
      setCadrage({ x: 0, y: 0, zoom: 1 })
      setErreur(null)
    } catch {
      setErreur("Cette image n'a pas pu être lue. Essaie avec un JPG ou un PNG.")
    }
  }

  useEffect(() => {
    const coller = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      if (f) { e.preventDefault(); void prendre(f) }
    }
    addEventListener('paste', coller)
    return () => removeEventListener('paste', coller)
  }, [])

  async function depuisLePressePapiers() {
    try {
      for (const e of await navigator.clipboard.read()) {
        const type = e.types.find((x) => x.startsWith('image/'))
        if (type) return void prendre(await e.getType(type))
      }
      setErreur("Il n'y a pas d'image copiée.")
    } catch {
      setErreur('Colle avec Ctrl+V (ou Cmd+V).')
    }
  }

  async function enregistrer() {
    const image = locale ? await recadrer(locale, cadrage, cadre) : choix
    fermerFeuille()
    if (!image) return
    const annuler = await cible.enregistrer(image)
    annoncer('Nouvelle image enregistrée.', { nom: 'Annuler', faire: () => void annuler() })
  }

  async function remettre() {
    fermerFeuille()
    await cible.remettre?.()
    annoncer("L'image d'origine est de retour.")
  }

  const change = !!locale || !!choix
  return (
    <Feuille titre="Changer l'image" large={720} droite={<button className="bouton fort" disabled={!change} onClick={() => void enregistrer()}>Enregistrer</button>}>
      <div className={`changer-image ${survol ? 'depose' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setSurvol(true) }} onDragLeave={() => setSurvol(false)}
        onDrop={(e) => { e.preventDefault(); setSurvol(false); void prendre([...e.dataTransfer.files].find((f) => f.type.startsWith('image/'))) }}>
        <div className="changer-image-apercu">
          {locale ? <Recadrage image={locale} c={cadrage} cadre={cadre} changer={setCadrage} /> : <div style={{ width: cadre.l, height: cadre.h }}>{cible.apercu(choix)}</div>}
          {locale && (
            <label className="changer-image-zoom"><ZoomIn aria-label="Zoom" /><input type="range" min={1} max={4} step={0.01} value={cadrage.zoom} onChange={(e) => setCadrage((c) => borner(locale, cadre, { ...c, zoom: Number(e.target.value) }))} /></label>
          )}
        </div>
        <div className="changer-image-choix">
          <div className="boutons">
            <label className="bouton fort"><ImagePlus aria-hidden="true" /> Choisir une image<input type="file" id="image-fichier" accept="image/*" onChange={(e) => void prendre(e.target.files?.[0])} /></label>
            <button className="bouton" onClick={() => void depuisLePressePapiers()}><ClipboardPaste aria-hidden="true" /> Coller</button>
            {cible.remettre && <button className="bouton" onClick={() => void remettre()}><RotateCcw aria-hidden="true" /> Remettre l'originale</button>}
          </div>
          <p className="petit-texte">{locale ? "Glisse l'image dans le cadre pour la placer comme tu veux." : 'Tu peux aussi glisser une image directement dans cette fenêtre.'}</p>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          {(autres === null || autres.length > 0) && <h3>D'autres images</h3>}
          <div className="autres-images">
            {autres === null
              ? Array.from({ length: 6 }, (_, i) => <span key={i} className="fantome" />)
              : autres.map((u) => (
                <button key={u} aria-pressed={choix === u} aria-label="Choisir cette image" onClick={() => { setChoix(u); setLocale(null) }}><img src={u} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.parentElement!.hidden = true }} /></button>
              ))}
          </div>
        </div>
      </div>
    </Feuille>
  )
}

type Cadrage = { x: number; y: number; zoom: number }
const echelleDe = (im: Cadre, cadre: Cadre, zoom: number) => Math.max(cadre.l / im.l, cadre.h / im.h) * zoom
/** l'image couvre toujours tout le cadre */
function borner(im: Cadre, cadre: Cadre, c: Cadrage): Cadrage {
  const k = echelleDe(im, cadre, c.zoom), mx = (im.l * k - cadre.l) / 2, my = (im.h * k - cadre.h) / 2
  return { zoom: c.zoom, x: Math.max(-mx, Math.min(mx, c.x)), y: Math.max(-my, Math.min(my, c.y)) }
}

function Recadrage({ image, c, cadre, changer }: { image: { url: string; l: number; h: number }; c: Cadrage; cadre: Cadre; changer: (f: (c: Cadrage) => Cadrage) => void }) {
  const doigts = useRef(new Map<number, { x: number; y: number }>())
  const k = echelleDe(image, cadre, c.zoom)
  return (
    <div className="recadrage" style={{ width: cadre.l, height: cadre.h }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }}
      onPointerUp={(e) => doigts.current.delete(e.pointerId)} onPointerCancel={(e) => doigts.current.delete(e.pointerId)}
      onPointerMove={(e) => {
        const avant = doigts.current.get(e.pointerId)
        if (!avant) return
        const autre = [...doigts.current].find(([id]) => id !== e.pointerId)?.[1]
        const ici = { x: e.clientX, y: e.clientY }
        // deux doigts : on écarte pour zoomer
        const facteur = autre ? Math.hypot(ici.x - autre.x, ici.y - autre.y) / Math.max(1, Math.hypot(avant.x - autre.x, avant.y - autre.y)) : 1
        doigts.current.set(e.pointerId, ici)
        changer((v) => borner(image, cadre, { zoom: Math.max(1, Math.min(4, v.zoom * facteur)), x: v.x + (autre ? 0 : ici.x - avant.x), y: v.y + (autre ? 0 : ici.y - avant.y) }))
      }}
      onWheel={(e) => changer((v) => borner(image, cadre, { ...v, zoom: Math.max(1, Math.min(4, v.zoom * (e.deltaY < 0 ? 1.08 : 0.93))) }))}>
      <img src={image.url} alt="" draggable={false} style={{ width: image.l * k, height: image.h * k, transform: `translate(calc(-50% + ${c.x}px), calc(-50% + ${c.y}px))` }} />
    </div>
  )
}

async function recadrer(image: { url: string; l: number; h: number }, c: Cadrage, cadre: Cadre): Promise<string> {
  const el = new Image()
  el.src = image.url
  await el.decode()
  const k = echelleDe(image, cadre, c.zoom)
  const l = cadre.l / k, h = cadre.h / k
  const x = (image.l - l) / 2 - c.x / k, y = (image.h - h) / 2 - c.y / k
  const sortie = Math.min(600, Math.max(300, Math.round(l)))
  const toile = Object.assign(document.createElement('canvas'), { width: sortie, height: Math.round((sortie * cadre.h) / cadre.l) })
  const d = toile.getContext('2d')!
  d.imageSmoothingQuality = 'high'
  d.drawImage(el, x, y, l, h, 0, 0, toile.width, toile.height)
  return toile.toDataURL('image/jpeg', 0.86)
}

// ——— personnaliser la tranche ———

const PALETTE = ['#16181d', '#3b2a22', '#6d1f24', '#b2412f', '#d98324', '#e6c04a', '#2f6b47', '#1f6f78', '#27508f', '#5b3b86', '#b2476f', '#efe7d8']

function PersonnaliserDos({ id }: { id: string }) {
  const t = useCollection().find((x) => x.id === id)
  const [sorti, setSorti] = useState(false)
  useEffect(() => { const m = setTimeout(() => setSorti(true), 500); return () => clearTimeout(m) }, [])
  if (!t) return null
  const dos: StyleDos = t.dos ?? { fond: 'affiche', couleur: null, police: null, logo: true }
  const changer = (c: Partial<StyleDos>) => void modifier(id, { dos: { ...dos, ...c } })
  const couleurs = [...new Set([...couleursDe(t), ...PALETTE])]
  const actuelle = dos.couleur ?? couleursDe(t)[0]
  return (
    <Feuille titre="Personnaliser la tranche" large={680} gauche={<button className="lien" disabled={!t.dos} onClick={() => void modifier(id, { dos: null })}>Réinitialiser</button>} droite={<button className="bouton fort" onClick={fermerFeuille}>OK</button>}>
      <div className="perso-dos">
        <button className="perso-dos-apercu" aria-label="Tourner le livre" onClick={() => setSorti((s) => !s)}><Livre t={t} echelle={1.5} sorti={sorti} /></button>
        <div className="perso-dos-choix">
          <section>
            <h3>Fond</h3>
            <div className="segments" role="radiogroup" aria-label="Fond">
              <button role="radio" aria-checked={dos.fond === 'affiche'} onClick={() => changer({ fond: 'affiche' })}>L'affiche continue</button>
              <button role="radio" aria-checked={dos.fond === 'uni'} onClick={() => changer({ fond: 'uni' })}>Couleur unie</button>
            </div>
          </section>
          <section>
            <h3>Couleur</h3>
            <div className="pastilles">
              {couleurs.map((c) => <button key={c} style={{ background: c }} aria-label={`Couleur ${c}`} aria-pressed={actuelle === c} onClick={() => changer({ couleur: c })} />)}
              <label className="pastille-libre" title="Autre couleur"><Plus aria-hidden="true" /><input type="color" aria-label="Autre couleur" value={actuelle} onChange={(e) => changer({ couleur: e.target.value })} /></label>
            </div>
          </section>
          {t.logo && (
            <label className="rangee-reglage"><span><b>Utiliser le vrai logo</b></span><span className="interrupteur"><input type="checkbox" checked={dos.logo} onChange={(e) => changer({ logo: e.target.checked })} /><i /></span></label>
          )}
          <section>
            <h3>Écriture</h3>
            <div className="ecritures">
              {Object.entries(POLICES).map(([cle, p]) => {
                const nom = composer({ ...t, dos: { ...dos, police: cle } }, 200, 40).lignes.find((l) => !l.petite)!.texte
                return <button key={cle} aria-pressed={policeDe(t) === p} onClick={() => changer({ police: cle, logo: false })} style={{ fontFamily: `"${p.famille}"`, fontWeight: p.graisse }}>{nom}<i>{p.nom}</i></button>
              })}
            </div>
          </section>
        </div>
      </div>
    </Feuille>
  )
}

// ——— décorer le meuble ———

function DecorerMeuble({ type }: { type: TypeOeuvre }) {
  const m = useMeuble(type)
  return (
    <Feuille titre={`Bibliothèque des ${NOM_TYPE[type].plusieurs.toLowerCase()}`} large={520}
      gauche={<button className="lien" onClick={() => { for (const t of TYPES) void changerMeuble(t, m); annoncer('Même décor pour toutes tes bibliothèques.') }}>Partout pareil</button>}
      droite={<button className="bouton fort" onClick={fermerFeuille}>OK</button>}>
      <section>
        <h3>Bois</h3>
        <div className="matieres">
          {Object.entries(MATIERES).map(([cle, x]) => <button key={cle} className={`matiere matiere-${cle}`} aria-pressed={m.matiere === cle} onClick={() => void changerMeuble(type, { matiere: cle })}><span />{x.nom}</button>)}
        </div>
      </section>
      <section>
        <h3>Lumière</h3>
        <div className="lumieres">
          {Object.entries(LUMIERES).map(([cle, x]) => <button key={cle} aria-pressed={m.lumiere === cle} onClick={() => void changerMeuble(type, { lumiere: cle })}><span className={cle === 'eteinte' ? 'eteinte' : ''} style={{ '--c': x.couleur } as CSSProperties} />{x.nom}</button>)}
        </div>
      </section>
      <section>
        <h3>Taille des livres</h3>
        <div className="segments plein" role="radiogroup" aria-label="Taille des livres">
          {(['XS', 'S', 'M', 'L'] as const).map((x) => <button key={x} role="radio" aria-checked={m.taille === x} onClick={() => void changerMeuble(type, { taille: x })}>{{ XS: 'Mini', S: 'Petite', M: 'Moyenne', L: 'Grande' }[x]}</button>)}
        </div>
      </section>
      <label className="rangee-reglage"><span><b>Objets déco</b><span className="petit-texte">Ils se posent là où il reste de la place. Clique sur un objet pour en changer.</span></span><span className="interrupteur"><input type="checkbox" checked={m.objets} onChange={(e) => void changerMeuble(type, { objets: e.target.checked })} /><i /></span></label>
    </Feuille>
  )
}

// ——— les dates qui manquent au calendrier ———

/** finis ou en cours, mais on ne sait pas depuis quand ; sans ceux où tu as dit « je sais plus » */
export function useSansDate(): Titre[] {
  const ignores = useReglage('dates_inconnues')
  const titres = useCollection()
  return useMemo(() => {
    const oublies = new Set(JSON.parse(ignores ?? '[]') as string[])
    return titres.filter((t) => ((t.statut === 'fini' && !t.fini_le) || (t.statut === 'en_cours' && !t.commence_le)) && !oublies.has(t.id)).sort((a, b) => (a.ajoute_le < b.ajoute_le ? 1 : -1))
  }, [titres, ignores])
}

function DatesManquantes() {
  // la liste ne bouge pas pendant qu'on la remplit
  const [liste] = useState(useSansDate())
  const [faits, setFaits] = useState<Record<string, string>>({})
  const connus = useCollection()
  const oublier = (t: Titre) => {
    setFaits((f) => ({ ...f, [t.id]: 'Tant pis' }))
    void changerReglage('dates_inconnues', JSON.stringify([...(JSON.parse(reglages.lire().dates_inconnues ?? '[]') as string[]), t.id]))
  }
  return (
    <Feuille titre="C'était quand&nbsp;?" large={600} gauche={<span />} droite={<button className="bouton fort" onClick={fermerFeuille}>OK</button>}>
      <p className="doux">Donne une date à ceux dont tu te souviens&nbsp;: ils apparaîtront dans le calendrier.</p>
      <ul className="dates-manquantes">
        {liste.map((t) => {
          const fini = t.statut === 'fini', actuel = connus.find((x) => x.id === t.id) ?? t
          const jour = (fini ? actuel.fini_le : actuel.commence_le)?.slice(0, 10) ?? ''
          return (
            <li key={t.id}>
              <span className="ligne-image"><Affiche t={t} /></span>
              <span className="ligne-texte"><b>{t.titre}</b><i>{fini ? nomStatut('fini', t.type) : `Commencé${NOM_TYPE[t.type].feminin ? 'e' : ''}`} le</i></span>
              {faits[t.id] ? <span className="doux">{faits[t.id]}</span> : <>
                <input type="date" aria-label={`Date pour ${t.titre}`} defaultValue={jour} max={new Date().toLocaleDateString('sv-SE')}
                  onChange={(e) => { const le = depuisJour(e.target.value); if (le && e.target.validity.valid) void modifier(t.id, fini ? { fini_le: le, ...(t.type === 'film' ? { commence_le: le } : {}) } : { commence_le: le }) }} />
                {!jour && <button className="lien" onClick={() => oublier(t)}>Je sais plus</button>}
              </>}
            </li>
          )
        })}
      </ul>
    </Feuille>
  )
}

// ——— les nouveautés, montrées une fois après une grosse mise à jour ———

function Nouveautes() {
  const fermer = () => { fermerFeuille(); void changerReglage('nouveautes', '4') }
  const liste: [LucideIcon, string, string][] = [
    [DoorOpen, 'Ta bibliothèque en 3D', 'Une vraie pièce au coin du feu, avec tes étagères, ton n°\u00a01 au mur et ta vitrine au milieu. L’entrée est sur l’accueil.'],
    [ListVideo, 'Les épisodes un par un', 'Sur la fiche d’une série\u00a0: coche où t’en es. L’accueil te prévient quand un nouveau sort.'],
    [MonitorPlay, 'Où le regarder', 'Netflix, Prime, Disney+… avec une clé TMDB gratuite, à coller dans les réglages.'],
    [Layers, '62 sagas dans l’ordre', 'Marvel, Star Wars, Harry Potter… avec ce qui te manque en gris.'],
    [Repeat2, 'Revu, refait', 'Chaque fois avec sa date et sa note, sans perdre la première.'],
    [Swords, 'Le combat', 'Cinq de tes cartes contre une équipe, 40 niveaux et 154 combos à trouver.'],
    [GalleryVerticalEnd, 'Des boosters à thème', 'Rien que des animés, ou rien que The Walking Dead, contre des éclats.'],
    [Trophy, 'Des trophées', 'Bronze, argent, or\u00a0: ils sont sur ton compte.'],
  ]
  return (
    <Feuille titre="Ma Collec' 4" large={720} gauche={<span />} droite={<span />} fermer={fermer}>
      <div className="nouveautes">
        <img src="./icone-192.png" alt="" />
        <h3>Entre dans ta bibliothèque</h3>
        <ul>{liste.map(([Icone, nom, texte]) => <li key={nom}><Icone aria-hidden="true" /><span><b>{nom}</b><span className="doux">{texte}</span></span></li>)}</ul>
        <button className="bouton fort grand" onClick={fermer}>C'est parti</button>
      </div>
    </Feuille>
  )
}

// ——— corriger les personnages et acteurs ———

const ROLE_VIDE: Role = { personnage: null, image: null, acteur: null, photo: null, vf: null }

function CorrigerRoles({ t }: { t: Titre }) {
  const [roles, setRoles] = useState<Role[]>(t.distribution?.length ? t.distribution : [ROLE_VIDE])
  const changer = (i: number, c: Partial<Role>) => setRoles((r) => r.map((x, k) => (k === i ? { ...x, ...c } : x)))
  const texte = (v: string) => v.trim() || null
  return (
    <Feuille titre="Personnages et acteurs" large={620}
      droite={<button className="bouton fort" onClick={() => { void modifier(t.id, { distribution: roles.filter((r) => r.personnage || r.acteur) }); fermerFeuille(); annoncer('Personnages enregistrés.') }}>Enregistrer</button>}>
      <ul className="roles-edition">
        {roles.map((r, i) => (
          <li key={i}>
            <label className="roles-photo" title="Changer la photo">
              {(r.image ?? r.photo) ? <img src={(r.image ?? r.photo)!} alt="" /> : <ImagePlus aria-hidden="true" />}
              <input type="file" accept="image/*" aria-label="Changer la photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void imageVersAffiche(f, 260).then((image) => changer(i, { image })).catch(() => annoncer("Cette image n'a pas pu être lue.")) }} />
            </label>
            <input aria-label="Personnage" placeholder="Personnage" value={r.personnage ?? ''} onChange={(e) => changer(i, { personnage: e.target.value })} onBlur={(e) => changer(i, { personnage: texte(e.target.value) })} />
            <input aria-label="Acteur ou voix" placeholder="Acteur ou voix" value={r.acteur ?? ''} onChange={(e) => changer(i, { acteur: e.target.value })} onBlur={(e) => changer(i, { acteur: texte(e.target.value) })} />
            <button className="rond" aria-label="Retirer" onClick={() => setRoles((l) => l.filter((_, k) => k !== i))}><Trash2 aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      <button className="bouton" onClick={() => setRoles((r) => [...r, ROLE_VIDE])}><Plus aria-hidden="true" /> Ajouter un personnage</button>
    </Feuille>
  )
}
