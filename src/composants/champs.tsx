/** Les contrôles de la fiche : statut, note, progression. */
import { Bookmark, Check, Minus, Play, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { avancer, episodesDeLaSaison, NOM_STATUT, STATUTS, type Statut, type Titre } from '../modele'

export const ICONE_STATUT = { a_faire: Bookmark, en_cours: Play, fini: Check, abandonne: X }

export function ChoixStatut({ valeur, changer, nom = 'Statut' }: { valeur: Statut | null; changer: (s: Statut) => void; nom?: string }) {
  return (
    <div className="statuts" role="radiogroup" aria-label={nom}>
      {STATUTS.map((s) => {
        const Icone = ICONE_STATUT[s]
        return (
          <button key={s} role="radio" aria-checked={valeur === s} className="statut" onClick={() => changer(s)}>
            <Icone aria-hidden="true" />
            {NOM_STATUT[s]}
          </button>
        )
      })}
    </div>
  )
}

export function ChoixNote({ valeur, changer }: { valeur: number | null; changer: (n: number | null) => void }) {
  const [survol, setSurvol] = useState<number | null>(null)
  const montree = survol ?? valeur
  return (
    <div className="note">
      {montree === null ? (
        <p className="note-chiffre vide">Pas noté</p>
      ) : (
        <p className="note-chiffre" aria-hidden="true">{montree}<small>/10</small></p>
      )}
      <div className="note-points" role="radiogroup" aria-label="Note sur 10" onPointerLeave={() => setSurvol(null)}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            role="radio"
            aria-checked={valeur === n}
            aria-label={`${n} sur 10`}
            className={montree !== null && n <= montree ? 'plein' : ''}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setSurvol(n)}
            onClick={() => { changer(valeur === n ? null : n); setSurvol(null) }}
          />
        ))}
      </div>
      {valeur !== null && <button className="lien" onClick={() => changer(null)}>Effacer la note</button>}
    </div>
  )
}

/** Un nombre avec − et +, qu'on peut aussi taper. */
export function Compteur({ valeur, changer, min = 0, max, nom, plus }: { valeur: number; changer: (n: number) => void; min?: number; max?: number | null; nom: string; plus?: () => void }) {
  const [texte, setTexte] = useState(String(valeur))
  const enSaisie = useRef(false)
  useEffect(() => { if (!enSaisie.current) setTexte(String(valeur)) }, [valeur])
  const borner = (n: number) => Math.max(min, max ? Math.min(max, n) : n)
  const valider = () => {
    enSaisie.current = false
    const n = borner(Math.round(Number(texte.replace(',', '.'))) || 0)
    setTexte(String(n))
    if (n !== valeur) changer(n)
  }
  return (
    <div className="compteur">
      <button onClick={() => changer(borner(valeur - 1))} disabled={valeur <= min} aria-label={`${nom} : un de moins`}><Minus /></button>
      <input
        inputMode="numeric"
        aria-label={nom}
        value={texte}
        onFocus={(e) => { enSaisie.current = true; e.target.select() }}
        onChange={(e) => setTexte(e.target.value)}
        onBlur={valider}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <button onClick={plus ?? (() => changer(borner(valeur + 1)))} disabled={!plus && !!max && valeur >= max} aria-label={`${nom} : un de plus`}><Plus /></button>
    </div>
  )
}

export function ChoixProgression({ t, changer }: { t: Titre; changer: (c: Partial<Titre>) => void }) {
  const p = t.progression ?? 0
  if (t.type === 'film') return null

  if (t.type === 'jeu') {
    return (
      <div className="progression">
        <div className="progression-groupe">
          <span>Heures de jeu</span>
          <Compteur nom="Heures de jeu" valeur={p} changer={(n) => changer({ progression: n })} />
        </div>
      </div>
    )
  }

  if (t.type === 'serie') {
    const max = episodesDeLaSaison(t)
    const saison = t.saison ?? 1
    return (
      <div className="progression">
        <div className="progression-groupe">
          <span>Saison</span>
          <Compteur nom="Saison" min={1} max={t.saisons?.length} valeur={saison} changer={(n) => changer({ saison: n, progression: 0 })} />
        </div>
        <div className="progression-groupe">
          <span>Épisode{max && ` sur ${max}`}</span>
          <Compteur nom="Épisode" max={max} valeur={p} changer={(n) => changer({ saison, progression: n })} plus={() => changer(avancer(t))} />
        </div>
        {max && <Jauge part={p / max} />}
      </div>
    )
  }

  const pluriel = t.type === 'anime' ? 'épisodes' : t.unite === 'chapitre' ? 'chapitres' : 'tomes'
  return (
    <div className="progression">
      <div className="progression-groupe">
        {t.type === 'manga' ? (
          <div className="mini-bascule" role="radiogroup" aria-label="Compter en">
            {(['tome', 'chapitre'] as const).map((u) => (
              <button key={u} role="radio" aria-checked={(t.unite ?? 'tome') === u} onClick={() => u !== t.unite && changer({ unite: u, progression: 0, total: null })}>
                {u === 'tome' ? 'Tome' : 'Chapitre'}
              </button>
            ))}
          </div>
        ) : (
          <span>Épisode</span>
        )}
        <Compteur nom={t.type === 'anime' ? 'Épisode' : t.unite === 'chapitre' ? 'Chapitre' : 'Tome'} max={t.total} valeur={p} changer={(n) => changer({ progression: n })} />
      </div>
      <label className="progression-groupe total">
        <span>Sur</span>
        <input
          key={`${t.unite}-${t.total}`}
          inputMode="numeric"
          defaultValue={t.total ?? ''}
          placeholder="?"
          aria-label={`Nombre total de ${pluriel}`}
          onBlur={(e) => {
            const n = Math.round(Number(e.target.value)) || null
            if (n !== t.total) changer({ total: n })
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </label>
      {!!t.total && <Jauge part={p / t.total} />}
    </div>
  )
}

const Jauge = ({ part }: { part: number }) => (
  <span className="jauge" aria-hidden="true"><i style={{ width: `${Math.min(100, part * 100)}%` }} /></span>
)
