/** Même contrat que SQLite, mais pour un navigateur : IndexedDB, la petite base intégrée aux navigateurs. */
import { depuisLaV1, nouveauTitre, type Titre } from '../modele'
import type { Objet, Stockage, Table } from './stockage'

type Ligne<T> = T & { a_envoyer: 0 | 1 }

/** IndexedDB marche par évènements ; on l'emballe dans des promesses pour pouvoir écrire `await`. */
const attendre = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, non) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => non(r.error)
  })

export async function ouvrirNavigateur(): Promise<Stockage> {
  const ouverture = indexedDB.open('macollec', 2)
  ouverture.onupgradeneeded = () => {
    const db = ouverture.result
    // on n'ajoute que ce qui manque : une base de la première version garde ses titres
    if (!db.objectStoreNames.contains('titres')) db.createObjectStore('titres', { keyPath: 'id' })
    if (!db.objectStoreNames.contains('objets')) db.createObjectStore('objets', { keyPath: 'id' })
    for (const nom of ['reglages', 'reserve']) if (!db.objectStoreNames.contains(nom)) db.createObjectStore(nom)
  }
  const db = await attendre(ouverture)
  // sans ça, un iPhone qui manque de place pourrait vider la base
  void navigator.storage?.persist?.().catch(() => {})
  const magasin = (nom: string, mode: IDBTransactionMode = 'readonly') => db.transaction(nom, mode).objectStore(nom)

  function table<T extends { id: string; modifie_le: string }>(nom: string, nettoyer: (l: T) => T): Table<T> {
    const lignes = () => attendre(magasin(nom).getAll() as IDBRequest<Ligne<T>[]>)
    const propre = ({ a_envoyer: _, ...t }: Ligne<T>) => nettoyer(t as unknown as T)
    async function ecrire(liste: Ligne<T>[]) {
      const m = magasin(nom, 'readwrite')
      await Promise.all(liste.map((l) => attendre(m.put(l))))
    }
    return {
      tout: async () => (await lignes()).map(propre),
      ecrire: (liste, aEnvoyer) => ecrire(liste.map((t) => ({ ...t, a_envoyer: aEnvoyer ? 1 : 0 }))),
      aEnvoyer: async () => (await lignes()).filter((l) => l.a_envoyer).map(propre),
      async marquerEnvoyes(liste) {
        const versions = new Map(liste.map((t) => [t.id, t.modifie_le]))
        await ecrire((await lignes()).filter((l) => versions.get(l.id) === l.modifie_le).map((l) => ({ ...l, a_envoyer: 0 })))
      },
    }
  }

  const titres = table<Titre>('titres', (t) => (t.historique ? nouveauTitre(t) : depuisLaV1(nouveauTitre(t))))
  const objets = table<Objet>('objets', (o) => o)
  const lireTexte = async (nom: string, cle: string) => ((await attendre(magasin(nom).get(cle))) as string | undefined) ?? null

  return {
    titres,
    objets,
    async toutRenvoyer() {
      await titres.ecrire(await titres.tout(), true)
      await objets.ecrire(await objets.tout(), true)
    },
    async reglages() {
      const m = magasin('reglages')
      const [cles, valeurs] = await Promise.all([attendre(m.getAllKeys()), attendre(m.getAll())])
      return Object.fromEntries(cles.map((c, i) => [String(c), String(valeurs[i])]))
    },
    async ecrireReglage(cle, valeur) {
      const m = magasin('reglages', 'readwrite')
      if (valeur === null) await attendre(m.delete(cle))
      else await attendre(m.put(valeur, cle))
    },
    lireReserve: (cle) => lireTexte('reserve', cle),
    async ecrireReserve(cle, valeur) {
      await attendre(magasin('reserve', 'readwrite').put(valeur, cle))
    },
  }
}
