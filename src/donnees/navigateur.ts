/** Même contrat que SQLite, mais pour un navigateur : IndexedDB, la petite base intégrée aux navigateurs. */
import type { Titre } from '../modele'
import type { Stockage } from './stockage'

type LigneTitre = Titre & { a_envoyer: 0 | 1 }

/** IndexedDB marche par évènements ; on l'emballe dans des promesses pour pouvoir écrire `await`. */
const attendre = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, non) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => non(r.error)
  })

export async function ouvrirNavigateur(): Promise<Stockage> {
  const ouverture = indexedDB.open('macollec', 1)
  ouverture.onupgradeneeded = () => {
    ouverture.result.createObjectStore('titres', { keyPath: 'id' })
    ouverture.result.createObjectStore('reglages')
  }
  const db = await attendre(ouverture)
  const table = (nom: string, mode: IDBTransactionMode = 'readonly') => db.transaction(nom, mode).objectStore(nom)
  const lignes = () => attendre(table('titres').getAll() as IDBRequest<LigneTitre[]>)
  const nettoyer = ({ a_envoyer: _, ...t }: LigneTitre): Titre => t

  async function ecrire(liste: LigneTitre[]) {
    const t = table('titres', 'readwrite')
    await Promise.all(liste.map((l) => attendre(t.put(l))))
  }

  return {
    async tout() {
      return (await lignes()).map(nettoyer)
    },
    async ecrire(titres, aEnvoyer) {
      await ecrire(titres.map((t) => ({ ...t, a_envoyer: aEnvoyer ? 1 : 0 })))
    },
    async aEnvoyer() {
      return (await lignes()).filter((l) => l.a_envoyer).map(nettoyer)
    },
    async marquerEnvoyes(titres) {
      const versions = new Map(titres.map((t) => [t.id, t.modifie_le]))
      await ecrire((await lignes()).filter((l) => versions.get(l.id) === l.modifie_le).map((l) => ({ ...l, a_envoyer: 0 })))
    },
    async toutRenvoyer() {
      await ecrire((await lignes()).map((l) => ({ ...l, a_envoyer: 1 })))
    },
    async reglages() {
      const t = table('reglages')
      const [cles, valeurs] = await Promise.all([attendre(t.getAllKeys()), attendre(t.getAll())])
      return Object.fromEntries(cles.map((c, i) => [String(c), String(valeurs[i])]))
    },
    async ecrireReglage(cle, valeur) {
      const t = table('reglages', 'readwrite')
      if (valeur === null) await attendre(t.delete(cle))
      else await attendre(t.put(valeur, cle))
    },
  }
}
