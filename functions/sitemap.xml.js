/** GET /sitemap.xml — fichas, categorias e institucionales, desde el catalogo del ERP (ver functions/_seo.js). */
import { leerCatalogo, rechazoDeBot, sitemap } from './_seo.js'

export async function onRequestGet(context) {
  const rechazo = rechazoDeBot(context.request)
  if (rechazo) return rechazo
  const cat = await leerCatalogo(context.env)
  return new Response(sitemap(cat), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': `public, max-age=${cat ? 3600 : 300}` },
  })
}
