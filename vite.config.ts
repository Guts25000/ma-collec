import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import paquet from './package.json' with { type: 'json' }

/**
 * Petit relais utilisé UNIQUEMENT avec `npm run dev` dans un navigateur.
 * Un navigateur refuse de lire certains sites (Steam par exemple) à cause de la
 * règle CORS. L'appli Tauri n'a pas ce problème : ses requêtes partent du Rust.
 */
function relaisDev(): Plugin {
  return {
    name: 'relais-dev',
    configureServer(serveur) {
      serveur.middlewares.use('/relais', async (req, res) => {
        const cible = new URL(req.url ?? '', 'http://x').searchParams.get('url')
        if (!cible?.startsWith('http')) {
          res.statusCode = 400
          return res.end('url manquante')
        }
        const morceaux: Buffer[] = []
        for await (const m of req) morceaux.push(m as Buffer)
        const entetes: Record<string, string> = { 'User-Agent': 'MaCollec/3.0 (https://github.com/Guts25000/ma-collec)' }
        for (const nom of ['content-type', 'accept', 'authorization', 'apikey', 'prefer']) {
          const v = req.headers[nom]
          if (typeof v === 'string') entetes[nom] = v
        }
        try {
          const r = await fetch(cible, {
            method: req.method,
            headers: entetes,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(morceaux),
          })
          res.statusCode = r.status
          res.setHeader('content-type', r.headers.get('content-type') ?? 'application/octet-stream')
          res.end(Buffer.from(await r.arrayBuffer()))
        } catch (e) {
          res.statusCode = 502
          res.end(String(e))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), relaisDev()],
  clearScreen: false,
  define: { __VERSION__: JSON.stringify(paquet.version) },
  // chemins relatifs : la version web marche aussi dans un sous-dossier
  base: './',
  server: { port: 1420, strictPort: true, host: process.env.TAURI_DEV_HOST || false },
  build: { target: ['es2022', 'chrome111', 'safari16.4'], sourcemap: false },
})
