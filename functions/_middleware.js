/**
 * Política de bots en todas las páginas, no solo en las fichas (orden del CEO, 29/12: solo los
 * buscadores que suman al SEO). La lista vive en _seo.js. robots.txt, la API y los archivos quedan
 * libres.
 */
import { rechazoDeBot } from './_seo.js'

export function onRequest(context) {
  const { pathname } = new URL(context.request.url)
  const libre = pathname === '/robots.txt' || pathname.startsWith('/api/') || /\.(?!html$)[a-z0-9]+$/i.test(pathname)
  return (!libre && rechazoDeBot(context.request)) || context.next()
}
