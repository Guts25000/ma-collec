/** La fenêtre « Partager » : on voit l'image, puis on l'envoie, on l'enregistre ou on la copie. */
import { Copy, Download, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { afficheCarte, afficheTop, afficheVitrine } from '../cartes/affichePartage'
import { useVitrine } from '../cartes/Vitrine'
import { useCollection, useProfil } from '../donnees/collection'
import { meilleurs, NOM_TYPE } from '../modele'
import { copierImage, enregistrerImage, partagerImage, peutPartager } from './actions'
import { annoncer } from './annonces'
import { Feuille } from './Feuilles'
import type { APartager } from './fenetre'

export function Partage({ quoi }: { quoi: APartager }) {
  const titres = useCollection(), { pseudo } = useProfil(), { cartes } = useVitrine()
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null)
  const [panne, setPanne] = useState(false)
  const nom = quoi.quoi === 'carte' ? `${quoi.carte.nom}` : quoi.quoi === 'vitrine' ? 'Ma vitrine' : quoi.type ? `Mon top ${NOM_TYPE[quoi.type].plusieurs.toLowerCase()}` : 'Mon top 5'

  useEffect(() => {
    // la vitrine arrive un instant après l'ouverture
    if (quoi.quoi === 'vitrine' && !cartes.length) return
    let la = true, url = ''
    const faire = quoi.quoi === 'carte' ? afficheCarte(quoi.carte, pseudo) : quoi.quoi === 'vitrine' ? afficheVitrine(cartes, pseudo) : afficheTop(meilleurs(titres, quoi.type), nom, pseudo)
    faire.then((blob) => { if (la) setImage({ blob, url: (url = URL.createObjectURL(blob)) }) }, () => { if (la) setPanne(true) })
    return () => { la = false; if (url) URL.revokeObjectURL(url) }
  }, [cartes.length])

  const fichier = image && new File([image.blob], `${nom.replace(/[\\/:*?"<>|]/g, '')}.png`, { type: 'image/png' })
  const envoyer = !!fichier && peutPartager(fichier)
  return (
    <Feuille titre="Partager" large={460} gauche={<span />}>
      <div className="partage">
        <div className="partage-image" aria-busy={!image && !panne}>{image ? <img src={image.url} alt={nom} /> : <p className="doux" role="status">{panne ? "L'image n'a pas pu se faire. Vérifie ta connexion et réessaie." : 'Je dessine ton image…'}</p>}</div>
        <div className="boutons">
          {envoyer && <button className="bouton fort" onClick={() => void partagerImage(fichier)}><Share2 aria-hidden="true" /> Partager</button>}
          <button className={`bouton ${envoyer ? '' : 'fort'}`} disabled={!fichier} onClick={() => void enregistrerImage(fichier!).then((ok) => { if (ok) annoncer('Image enregistrée.') }, () => annoncer("L'image n'a pas pu s'enregistrer."))}><Download aria-hidden="true" /> Enregistrer</button>
          <button className="bouton" disabled={!fichier} onClick={() => void copierImage(image!.blob).then((ok) => annoncer(ok ? 'Image copiée. Colle-la où tu veux.' : 'La copie ne marche pas ici. Enregistre-la plutôt.'))}><Copy aria-hidden="true" /> Copier</button>
        </div>
      </div>
    </Feuille>
  )
}
