import { useLocation } from 'react-router-dom'
import { useTienda } from './TiendaContext.jsx'
import { formatoPrecio } from './formato.js'
import { IconoCarrito } from './Iconos.jsx'

/**
 * Barra fija del carrito en teléfono y tablet (por debajo de `lg`): unidades y
 * total a la vista mientras se recorre el catálogo, y un toque abre el cajón.
 * Solo con algo en el carrito y en las páginas de recorrida: la ficha tiene su
 * propia barra de compra y el carrito ya es el cierre del pedido.
 *
 * `useBarraCarrito()` dice si se ve, para que el botón de WhatsApp y los
 * avisos fijos suban y no la tapen.
 */
const RUTAS = /^\/(productos(\/.*)?|favoritos)?$/

export function useBarraCarrito() {
  const { pathname } = useLocation()
  const { carrito } = useTienda()
  return carrito.length > 0 && RUTAS.test(pathname)
}

export default function BarraCarrito() {
  const visible = useBarraCarrito()
  const { resumen, setCarritoAbierto, carritoAbierto } = useTienda()
  if (!visible) return null

  /* El número que se ve en las tarjetas: sin IVA «+ IVA» si todos lo traen */
  const sinIva = resumen.subtotalSinIva !== null
  const total = formatoPrecio(sinIva ? resumen.subtotalSinIva : resumen.subtotal, resumen.moneda)

  return (
    <>
    {/* Reserva el alto de la barra al final de la página: no tapa el pie */}
    <div className="h-[76px] lg:hidden" aria-hidden="true" />
    <div className="rv-barra-carrito fixed inset-x-0 bottom-0 z-[65] border-t rv-hairline bg-white px-3 pt-2.5 dark:bg-[#121214] lg:hidden" style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}>
      <button
        type="button"
        onClick={() => setCarritoAbierto(true)}
        aria-expanded={carritoAbierto}
        aria-haspopup="dialog"
        className="rv-btn-primary w-full !justify-between px-4"
      >
        <span className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap">
          <IconoCarrito className="h-5 w-5 shrink-0" />
          Carrito
          <span className="num rounded-[2px] bg-white px-1.5 py-0.5 font-osd text-xs font-medium text-black">
            {resumen.unidades}
            <span className="sr-only"> {resumen.unidades === 1 ? 'unidad' : 'unidades'}</span>
          </span>
        </span>
        <span className="num inline-flex items-baseline gap-1 whitespace-nowrap font-display text-base font-bold">
          {total}
          <span className="font-osd text-[11px] font-medium">{sinIva ? '+ IVA' : 'c/IVA'}</span>
        </span>
      </button>
    </div>
    </>
  )
}
