/** Les trophées sur ton compte, et le petit mot quand tu en gagnes un. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { changerProfil, profilActuel, useProfil, useReglage } from '../donnees/collection'
import { METAUX, useTrophees, type Trophee } from '../trophees'
import { useBoite } from '../donnees/etat'
import { ouverture } from '../cartes/album'

const Medaille = ({ t }: { t: Trophee }) => <span className={`medaille-ronde m${t.niveau}`} aria-hidden="true"><t.Icone /></span>

export function Trophees() {
  const liste = useTrophees(), { trophees } = useProfil()
  const [tout, setTout] = useState(false)
  if (!liste) return <section className="trophees-bloc" aria-busy="true"><h2>Tes trophées</h2></section>
  const gagnes = liste.reduce((n, t) => n + t.niveau, 0)
  const proche = (t: Trophee) => (t.niveau === 3 ? 0 : t.valeur / t.paliers[t.niveau])
  const rangee = [...liste].sort((a, b) => b.niveau - a.niveau || proche(b) - proche(a))
  return (
    <section className="trophees-bloc">
      <div className="titre-section"><h2>Tes trophées</h2><p className="doux chiffres">{gagnes} sur {liste.length * 3}</p></div>
      <ul className="trophees">
        {(tout ? rangee : rangee.slice(0, 8)).map((t) => {
          const but = t.paliers[Math.min(t.niveau, 2)], date = t.niveau ? trophees[`${t.cle}-${t.niveau}`] : null
          return (
            <li key={t.cle} className={t.niveau ? '' : 'a-gagner'} style={{ '--p': Math.min(1, t.valeur / but) } as CSSProperties} title={date ? `${METAUX[t.niveau - 1]} depuis le ${new Date(date).toLocaleDateString('fr-FR')}` : undefined}>
              <Medaille t={t} />
              <span className="trophee-texte"><b>{t.nom}</b><span className="doux">{t.niveau === 3 ? `${t.quoi(t.valeur)}. Tout en or\u00a0!` : `${t.quoi(but)} pour ${t.niveau ? `l'${METAUX[t.niveau].toLowerCase()}` : 'le bronze'}`}</span>
                {t.niveau < 3 && <span className="trophee-avance"><i aria-hidden="true" /><em className="chiffres">{t.valeur} / {but}</em></span>}</span>
            </li>
          )
        })}
      </ul>
      <button className="bouton" onClick={() => setTout(!tout)}>{tout ? 'En voir moins' : `Voir les ${liste.length} trophées`}</button>
    </section>
  )
}

/** Range les nouveaux trophées avec leur date, et l'annonce en haut de l'écran. */
export function GagneTrophee() {
  const liste = useTrophees(), { trophees } = useProfil(), scene = useBoite(ouverture), nouveautes = useReglage('nouveautes')
  const [annonce, setAnnonce] = useState<{ id: number; t: Trophee; n: number } | null>(null)
  const range = useRef(new Set<string>())
  useEffect(() => {
    // pas pendant l'ouverture d'un booster, ni avant d'avoir vu les nouveautés
    if (!liste || scene || !nouveautes) return
    const neufs = liste.flatMap((t) => t.paliers.slice(0, t.niveau).map((_, i) => ({ cle: `${t.cle}-${i + 1}`, t }))).filter((x) => !trophees[x.cle] && !range.current.has(x.cle))
    if (!neufs.length) return
    for (const x of neufs) range.current.add(x.cle)
    const le = new Date().toISOString()
    void changerProfil({ trophees: { ...profilActuel().trophees, ...Object.fromEntries(neufs.map((x) => [x.cle, le])) } })
    setAnnonce({ id: Date.now(), t: neufs.reduce((a, b) => (b.t.niveau > a.t.niveau ? b : a)).t, n: neufs.length })
  }, [liste, scene, nouveautes])
  useEffect(() => { if (!annonce) return; const m = setTimeout(() => setAnnonce(null), 6200); return () => clearTimeout(m) }, [annonce])
  if (!annonce) return null
  const { t, n } = annonce
  return <a key={annonce.id} className="gagne trophee-gagne" href="#/compte" role="status" onClick={() => setAnnonce(null)}><Medaille t={t} /><span>{n > 1 ? <><b>{n} trophées gagnés</b> à voir sur ton compte</> : <><b>{t.nom}</b> trophée {['de bronze', 'd’argent', 'd’or'][t.niveau - 1]}</>}</span></a>
}
