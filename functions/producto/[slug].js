/** GET /producto/:slug — la ficha con su HTML para buscadores (ver functions/_seo.js). */
import { paginaProducto, servir } from '../_seo.js'

export const onRequestGet = (context) => servir(context, (cat) => paginaProducto(cat, decodeURIComponent(context.params.slug)))
