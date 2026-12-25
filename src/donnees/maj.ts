/**
 * Les mises à jour de l'appli installée. Le fichier latest.json de la dernière version publiée sur GitHub dit
 * quelle version existe ; chaque installeur est signé, et l'appli refuse celui qui n'a pas la bonne signature.
 */
import type { Update } from '@tauri-apps/plugin-updater'
import { dansTauri } from '../catalogues/http'
import { annoncer } from '../composants/annonces'
import { boite } from './etat'

export type EtatMaj =
  | { phase: 'repos' | 'cherche' | 'a_jour' }
  | { phase: 'prete'; version: string; notes: string | null }
  | { phase: 'telecharge'; part: number | null }
  | { phase: 'installe' }
  | { phase: 'erreur'; message: string }

export const etatMaj = boite<EtatMaj>({ phase: 'repos' })
export const versionInstallee = async () => (dansTauri ? (await import('@tauri-apps/api/app')).getVersion() : __VERSION__)

let trouvee: Update | null = null

export async function chercherMaj(discret = false) {
  if (!dansTauri || !['repos', 'a_jour', 'erreur'].includes(etatMaj.lire().phase)) return
  if (!discret) etatMaj.changer({ phase: 'cherche' })
  try {
    trouvee = await (await import('@tauri-apps/plugin-updater')).check({ timeout: 15000 })
    if (!trouvee) return etatMaj.changer({ phase: 'a_jour' })
    etatMaj.changer({ phase: 'prete', version: trouvee.version, notes: trouvee.body ?? null })
    if (discret) annoncer(`Ma Collec' ${trouvee.version} est prête.`, { nom: 'Mettre à jour', faire: () => void installerMaj() })
  } catch {
    etatMaj.changer(discret ? { phase: 'repos' } : { phase: 'erreur', message: "Impossible de vérifier pour l'instant. Regarde ta connexion Internet, puis réessaie." })
  }
}

export async function installerMaj() {
  if (!trouvee) return
  let total = 0, recu = 0
  etatMaj.changer({ phase: 'telecharge', part: null })
  try {
    await trouvee.downloadAndInstall((e) => {
      if (e.event === 'Started') total = e.data.contentLength ?? 0
      if (e.event === 'Progress') { recu += e.data.chunkLength; etatMaj.changer({ phase: 'telecharge', part: total ? recu / total : null }) }
      if (e.event === 'Finished') etatMaj.changer({ phase: 'installe' })
    })
    // sous Windows, l'installeur ferme et rouvre l'appli tout seul
    await (await import('@tauri-apps/plugin-process')).relaunch()
  } catch (e) {
    etatMaj.changer({ phase: 'erreur', message: `La mise à jour n'a pas pu s'installer. (${e instanceof Error ? e.message : String(e)})` })
  }
}
