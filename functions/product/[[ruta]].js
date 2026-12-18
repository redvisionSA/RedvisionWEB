/** GET /product/:slug de la web vieja (WooCommerce): 301 a la ficha nueva o 404 (ver functions/_seo.js). */
import { paginaProductoVieja, servir } from '../_seo.js'

export const onRequestGet = (context) =>
  servir(context, (cat) => paginaProductoVieja(cat, decodeURIComponent([].concat(context.params.ruta || [''])[0])))
