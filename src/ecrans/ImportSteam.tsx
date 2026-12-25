/** Réglages : importer sa bibliothèque Steam, jeux et heures. */
import { Check, Gamepad2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { dansTauri } from '../catalogues/http'
import { cleValide, enTitre, jeuxPossedes, statutPropose, type JeuPossede } from '../catalogues/importSteam'
import { ouvrirLien } from '../composants/actions'
import { annoncer } from '../composants/annonces'
import { Affiche } from '../composants/Vignette'
import { ajouterPlusieurs, changerReglage, modifierChacun, useCollection, useReglage } from '../donnees/collection'
import { nomStatut, simplifier, STATUTS, type Statut, type Titre } from '../modele'

const ICI = dansTauri || import.meta.env.DEV
const heures = (n: number) => (n ? `${n.toLocaleString('fr-FR')} h` : 'Jamais lancé')

export function ImportSteam() {
  const cle = useReglage('steam_cle') ?? '', profil = useReglage('steam_profil') ?? ''
  const [saisieCle, setSaisieCle] = useState('')
  const [saisieProfil, setSaisieProfil] = useState(profil)
  const [etat, setEtat] = useState<{ cherche?: boolean; erreur?: string }>({})
  const [jeux, setJeux] = useState<JeuPossede[] | null>(null)

  async function chercher(e: FormEvent) {
    e.preventDefault()
    const k = (cle || saisieCle).trim()
    if (!cleValide(k)) return setEtat({ erreur: 'Une clé Steam fait 32 caractères, des chiffres et des lettres de A à F.' })
    setEtat({ cherche: true })
    try {
      const l = await jeuxPossedes(k, saisieProfil)
      await changerReglage('steam_cle', k)
      await changerReglage('steam_profil', saisieProfil.trim())
      setSaisieCle('')
      setJeux(l)
      setEtat(l.length ? {} : { erreur: "Aucun jeu trouvé sur ce compte." })
    } catch (err) {
      setEtat({ erreur: err instanceof Error ? err.message : String(err) })
    }
  }

  return (
    <section id="steam">
      <h2>Importer mes jeux Steam</h2>
      <div className="carte steam">
        {!ICI ? <p>Steam ne répond qu'à l'appli installée. Fais l'import sur ton PC&nbsp;: avec la synchro, tes jeux arrivent ici tout seuls.</p>
          : jeux?.length ? <Choisir jeux={jeux} fini={() => setJeux(null)} /> : (
            <>
              <p>Tous tes jeux arrivent d'un coup, avec tes heures. Tu choisis lesquels garder avant.</p>
              <form onSubmit={(e) => void chercher(e)}>
                {cle ? <p className="ok"><Check aria-hidden="true" /> Clé Steam enregistrée sur cet appareil. <button type="button" className="lien" onClick={() => void changerReglage('steam_cle', null)}>La retirer</button></p> : (
                  <label>Ta clé Steam<input id="steam-cle" type="password" value={saisieCle} onChange={(e) => setSaisieCle(e.target.value)} placeholder="Colle-la ici" autoComplete="off" spellCheck={false} />
                    <span className="petit-texte">Gratuite&nbsp;: <button type="button" className="lien" onClick={() => void ouvrirLien('https://steamcommunity.com/dev/apikey')}>créer ma clé chez Steam</button>. Mets «&nbsp;localhost&nbsp;» comme nom de domaine. Garde-la pour toi&nbsp;: elle reste sur cet appareil et ne sert qu'à parler à Steam.</span></label>
                )}
                <label>Ton profil Steam<input id="steam-profil" value={saisieProfil} onChange={(e) => setSaisieProfil(e.target.value)} placeholder="steamcommunity.com/id/ton-pseudo" autoComplete="off" spellCheck={false} />
                  <span className="petit-texte">L'adresse de ta page de profil. Tes «&nbsp;Détails des jeux&nbsp;» doivent être publics le temps de l'import.</span></label>
                <button className="bouton fort" disabled={etat.cherche || !saisieProfil.trim() || !(cle || saisieCle.trim())}><Gamepad2 aria-hidden="true" /> {etat.cherche ? 'Je demande à Steam…' : 'Voir mes jeux'}</button>
              </form>
            </>
          )}
        {etat.erreur && <p className="erreur" role="alert">{etat.erreur}</p>}
      </div>
    </section>
  )
}

function Choisir({ jeux, fini }: { jeux: JeuPossede[]; fini: () => void }) {
  const titres = useCollection()
  const deja = useMemo(() => {
    const parCle = new Map<string, Titre>(), parNom = new Map<string, Titre>()
    for (const t of titres) if (t.type === 'jeu') { if (t.source_api === 'steam') parCle.set(t.id_api!, t); for (const n of [t.titre, t.titre_original]) if (n) parNom.set(simplifier(n), t) }
    return new Map(jeux.flatMap((j) => { const t = parCle.get(j.id) ?? parNom.get(simplifier(j.titre)); return t ? [[j.id, t] as const] : [] }))
  }, [jeux])
  const neufs = jeux.filter((j) => !deja.has(j.id))
  // les heures ne font que monter : on n'écrase jamais un chiffre plus grand que tu aurais mis à la main
  const aJour = jeux.filter((j) => deja.has(j.id) && j.heures > (deja.get(j.id)!.progression ?? 0))
  const [pris, setPris] = useState(() => new Set(neufs.map((j) => j.id)))
  const [statuts, setStatuts] = useState<Record<string, Statut>>(() => Object.fromEntries(neufs.map((j) => [j.id, statutPropose(j)])))
  const [avecHeures, setAvecHeures] = useState(true)
  const [occupe, setOccupe] = useState(false)
  const basculer = (id: string) => setPris((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n })
  const lances = neufs.filter((j) => j.heures > 0)

  async function importer() {
    setOccupe(true)
    const ajoutes = await ajouterPlusieurs(neufs.filter((j) => pris.has(j.id)).map((j) => enTitre(j, statuts[j.id])))
    const maj = avecHeures ? aJour : []
    const avant = new Map(maj.map((j) => [deja.get(j.id)!.id, { progression: deja.get(j.id)!.progression }]))
    if (maj.length) await modifierChacun(new Map(maj.map((j) => [deja.get(j.id)!.id, { progression: j.heures }])))
    fini()
    const morceaux = [ajoutes.length && `${ajoutes.length} jeu${ajoutes.length > 1 ? 'x' : ''} ajouté${ajoutes.length > 1 ? 's' : ''}`, maj.length && `heures à jour sur ${maj.length}`].filter(Boolean)
    annoncer(`${morceaux.join(', ')}.`, { nom: 'Annuler', faire: () => void modifierChacun(new Map<string, Partial<Titre>>([...ajoutes.map((t) => [t.id, { supprime: true }] as const), ...avant])) })
  }

  const nombre = pris.size + (avecHeures ? aJour.length : 0)
  return (
    <div className="steam-choix">
      <p><b>{jeux.length} jeux trouvés.</b> {neufs.length < jeux.length && `Tu en as déjà ${jeux.length - neufs.length} dans ta collec'. `}Steam ne sait pas ce que t'as fini&nbsp;: j'ai deviné avec tes heures, corrige si besoin.</p>
      {neufs.length > 0 && <div className="boutons">
        <button className="puce" onClick={() => setPris(new Set(neufs.map((j) => j.id)))}><span>Tous</span></button>
        <button className="puce" onClick={() => setPris(new Set(lances.map((j) => j.id)))}><span>Ceux que j'ai lancés</span></button>
        <button className="puce" onClick={() => setPris(new Set())}><span>Aucun</span></button>
      </div>}
      <ul>
        {neufs.map((j) => (
          <li key={j.id} className={pris.has(j.id) ? '' : 'laisse'}>
            <label><input type="checkbox" checked={pris.has(j.id)} onChange={() => basculer(j.id)} /><span className="steam-affiche"><Affiche t={{ titre: j.titre, type: 'jeu', affiche: j.affiche, logo: null, couleurs: null }} /></span><span><b>{j.titre}</b><span className="doux chiffres">{heures(j.heures)}</span></span></label>
            <select id={`steam-${j.id}`} aria-label={`Statut de ${j.titre}`} value={statuts[j.id]} disabled={!pris.has(j.id)} onChange={(e) => setStatuts((s) => ({ ...s, [j.id]: e.target.value as Statut }))}>{STATUTS.map((s) => <option key={s} value={s}>{nomStatut(s, 'jeu')}</option>)}</select>
          </li>
        ))}
      </ul>
      {aJour.length > 0 && <label className="steam-heures"><input type="checkbox" checked={avecHeures} onChange={(e) => setAvecHeures(e.target.checked)} /> Mettre à jour les heures de {aJour.length} jeu{aJour.length > 1 ? 'x' : ''} déjà dans ta collec'</label>}
      <div className="boutons"><button className="bouton fort" disabled={!nombre || occupe} onClick={() => void importer()}>{pris.size ? `Ajouter ${pris.size} jeu${pris.size > 1 ? 'x' : ''}` : 'Mettre les heures à jour'}</button><button className="bouton" onClick={fini}>Annuler</button></div>
    </div>
  )
}
