/** « Revu », « refait », « relu » : chaque fois avec sa date et sa note, sans perdre la première. */
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { oublierVision, refaire } from '../donnees/collection'
import { REFAIT, type Titre } from '../modele'
import { annoncer } from './annonces'
import { ChoixDate, ChoixNote, depuisJour } from './champs'

const RANG = ['1re fois', '2e fois', '3e fois']
export function Revu({ t }: { t: Titre }) {
  const [saisie, setSaisie] = useState<{ le: string | null; note: number | null } | null>(null)
  if (t.statut !== 'fini') return null
  const mot = REFAIT[t.type]
  async function enregistrer() {
    const annuler = await refaire(t.id, saisie!.le, saisie!.note)
    setSaisie(null)
    annoncer(`${t.titre}, ${mot}. C'est noté.`, { nom: 'Annuler', faire: () => void annuler() })
  }
  return (
    <div className="revu">
      {t.visions && (
        <ol>
          {t.visions.map((v, i) => (
            <li key={i}>
              <b>{RANG[i] ?? `${i + 1}e fois`}</b>
              <span className="doux">{v.le ? new Date(v.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date oubliée'}</span>
              <span className="chiffres">{v.note !== null ? `${v.note}/10` : '–'}</span>
              {i > 0 ? <button className="rond" aria-label={`Enlever la ${RANG[i] ?? `${i + 1}e fois`}`} onClick={() => void oublierVision(t.id, i)}><X aria-hidden="true" /></button> : <span />}
            </li>
          ))}
        </ol>
      )}
      {saisie ? (
        <div className="revu-saisie">
          <ChoixDate nom={`${mot[0].toUpperCase()}${mot.slice(1)} le`} valeur={saisie.le} changer={(le) => setSaisie({ ...saisie, le })} />
          <p className="petit-texte">Et cette fois, tu lui mets combien&nbsp;?</p>
          <ChoixNote valeur={saisie.note} changer={(note) => setSaisie({ ...saisie, note })} />
          <div className="boutons"><button className="bouton fort" onClick={() => void enregistrer()}>Enregistrer</button><button className="bouton" onClick={() => setSaisie(null)}>Annuler</button></div>
        </div>
      ) : <button className="bouton" onClick={() => setSaisie({ le: depuisJour(new Date().toLocaleDateString('sv-SE')), note: null })}><Plus aria-hidden="true" /> Je l'ai {mot}</button>}
    </div>
  )
}
