import { useCuenta } from './CuentaContext.jsx'
import { useTienda } from '../tienda/TiendaContext.jsx'
import { useBarraCarrito } from '../tienda/BarraCarrito.jsx'

/**
 * Cuenta de prueba (`account.test` del ERP): aviso fijo en todo el sitio
 * mientras dure la sesión. El carrito manda `prueba: true` y api/pedido.js
 * no lo hace llegar a Ventas (la cuenta de prueba del ERP manda igual).
 * Placa negra con el punto REC: lo único que no puede pasar inadvertido.
 */
export function esCuentaDePrueba(cuenta) {
  return cuenta?.test === true
}

export default function AvisoPrueba() {
  const { cuenta } = useCuenta()
  const { catalogo } = useTienda()
  const barra = useBarraCarrito()
  if (!esCuentaDePrueba(cuenta)) return null
  /* Sube sobre la barra del carrito (teléfono) y sobre la franja de demostración */
  const abajo = catalogo.datos.demo ? 'bottom-12' : 'bottom-3'
  return (
    <div
      role="status"
      className={`pointer-events-none fixed left-3 z-[66] flex max-w-[calc(100%-6.5rem)] items-center gap-2 rounded-[4px] border border-white/25 bg-black px-3 py-2 font-osd text-[11px] font-medium uppercase leading-snug tracking-[0.08em] text-white sm:max-w-sm ${abajo} ${barra ? 'max-lg:bottom-[84px]' : ''}`}
    >
      <span className="rv-rec shrink-0" aria-hidden="true" />
      Cuenta de prueba: los pedidos no llegan a Ventas
    </div>
  )
}
