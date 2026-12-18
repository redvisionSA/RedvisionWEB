/** GET /productos — el catalogo con su HTML para buscadores (ver functions/_seo.js). */
import { paginaCategoria, servir } from '../_seo.js'

export const onRequestGet = (context) => servir(context, (cat) => paginaCategoria(cat, null))
