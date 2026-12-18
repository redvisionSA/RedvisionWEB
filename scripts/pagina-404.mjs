/**
 * dist/404.html = el index.html de la SPA con titulo de "no encontrada" y noindex.
 * Uso: node scripts/pagina-404.mjs <nombre del sitio>
 * Con este archivo, Cloudflare Pages responde 404 (no la home con 200) a toda ruta
 * que no sea un archivo, una Function o una ruta de public/_redirects; React
 * arranca igual y muestra su pagina de "no encontrada".
 */
import { readFileSync, writeFileSync } from 'node:fs'

const indice = readFileSync('dist/index.html', 'utf8')
const nombre = process.argv[2] || ''
const html = indice
  .replace(/<title>[^<]*<\/title>/, `<title>Página no encontrada${nombre ? ` | ${nombre.trim()}` : ''}</title>`)
  .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow" />')
  .replace(/<link rel="canonical"[^>]*>/g, '')
  .replace(/<meta property="og:url"[^>]*>/g, '')
if (html === indice || !/noindex/.test(html)) throw new Error('pagina-404: no se pudo marcar noindex en dist/index.html')
writeFileSync('dist/404.html', html)
console.log('pagina-404: dist/404.html listo')
