/** GET /categoria-producto/... de la web vieja (WooCommerce): 301 a la categoria nueva o al catalogo (ver functions/_seo.js). */
import { categoriaVieja, servir } from '../_seo.js'

export const onRequestGet = (context) =>
  servir(context, (cat) => categoriaVieja(cat, [].concat(context.params.ruta || []).map((s) => decodeURIComponent(s))))
