import { memo } from 'react'
import { Link } from 'react-router-dom'
import { useTienda } from './TiendaContext.jsx'
import { BotonFavorito, Disponibilidad, ImagenProducto, InvitacionStock, LogoMarca, Precio, sePuedeComprar, GlifoOsd } from './piezas.jsx'
import { IconoBasura, IconoCarrito, IconoMas, IconoMenos, IconoWhatsapp } from './Iconos.jsx'
import { enlaceWhatsapp, mensajeProducto } from './whatsapp.js'
import { etiquetasClave } from './specs.js'

/**
 * Tarjeta de producto, superficie solida (la tienda no usa vidrio en las
 * tarjetas: se comparan precios y especificaciones, no se contempla).
 *
 * Jerarquia (escaneo en F): imagen, marca, nombre, especificaciones clave,
 * disponibilidad, precio y una sola accion. `vista="lista"` la acuesta para
 * comparar en fila, como en las tiendas de tecnologia.
 */
/* Cantidad en la tarjeta: aparece en el lugar del botón «Agregar» (mismo alto,
   sin saltos) y cambia la cantidad sin abrir la ficha ni el carrito. En 1, el
   «menos» quita el producto. */
function CantidadTarjeta({ producto, cantidad, onCambiar }) {
  const boton =
    'inline-flex h-full w-11 shrink-0 cursor-pointer items-center justify-center text-white transition-colors duration-150 hover:bg-black/25 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white'
  return (
    <div className="rv-entrar flex min-h-[44px] w-full items-stretch overflow-hidden rounded-[4px] bg-rv-red text-white [@media(hover:none)]:min-h-[48px]" role="group" aria-label={`Cantidad de ${producto.nombre} en el carrito`}>
      <button type="button" onClick={() => onCambiar(cantidad - 1)} aria-label={cantidad === 1 ? `Quitar ${producto.nombre} del carrito` : 'Restar uno'} className={boton}>
        {cantidad === 1 ? <IconoBasura className="h-4 w-4" /> : <IconoMenos className="h-4 w-4" />}
      </button>
      <span className="flex min-w-0 flex-1 items-center justify-center gap-1 font-display text-sm font-semibold" aria-live="polite">
        <span className="num">{cantidad}</span>
        <span className="truncate">en el carrito</span>
      </span>
      <button type="button" onClick={() => onCambiar(cantidad + 1)} disabled={cantidad >= 99} aria-label="Sumar uno" className={`${boton} disabled:cursor-not-allowed disabled:opacity-50`}>
        <IconoMas className="h-4 w-4" />
      </button>
    </div>
  )
}

function ProductoCard({ producto, className = '', vista = 'grilla' }) {
  const { agregar, carrito, cambiarCantidad } = useTienda()
  const comprable = sePuedeComprar(producto)
  const cantidad = carrito.find((i) => i.id === producto.id)?.cantidad || 0
  const claves = etiquetasClave(producto.specs || { tecnologias: [] })
  const lista = vista === 'lista'

  /* Agregar no abre el cajón: la confirmación sobreimpresa y la barra del
     carrito alcanzan, y la recorrida del catálogo sigue sin cortes. */
  function onAgregar(e) {
    e.preventDefault()
    agregar(producto.id, 1, { abrir: false })
  }

  const boton = !comprable ? (
    <a
      href={enlaceWhatsapp(mensajeProducto(producto))}
      target="_blank"
      rel="noopener noreferrer"
      className="rv-btn-glass w-full px-3 text-sm"
    >
      <IconoWhatsapp className="h-4 w-4" />
      Consultar ingreso
    </a>
  ) : cantidad > 0 ? (
    <CantidadTarjeta producto={producto} cantidad={cantidad} onCambiar={(n) => cambiarCantidad(producto.id, n)} />
  ) : (
    <button type="button" onClick={onAgregar} className="rv-btn-primary w-full px-3 text-sm" aria-label={`Agregar ${producto.nombre} al carrito`}>
      <IconoCarrito className="h-4 w-4" />
      Agregar
    </button>
  )

  return (
    <article
      className={`rv-solido rv-solido-hover group relative flex h-full overflow-hidden ${lista ? 'flex-row' : 'flex-col'} ${className}`}
    >
      {producto.marca?.identidad?.color && (
        <span className="absolute inset-x-0 top-0 z-10 h-[3px]" style={{ background: producto.marca.identidad.color }} aria-hidden="true" />
      )}
      <Link
        to={`/producto/${producto.slug}`}
        className={`relative block shrink-0 ${lista ? 'w-32 sm:w-44' : 'w-full'}`}
        tabIndex={-1}
        aria-hidden="true"
      >
        <ImagenProducto producto={producto} className={`${lista ? 'h-full min-h-[128px]' : 'aspect-square'} w-full`} />
      </Link>
      {!lista && <BotonFavorito id={producto.id} className="absolute right-2.5 top-2.5" />}

      <div className={`flex min-w-0 flex-1 ${lista ? 'flex-col gap-3 p-4 sm:flex-row sm:items-center' : 'flex-col'}`}>
        <Link to={`/producto/${producto.slug}`} className={`flex min-w-0 flex-1 flex-col gap-1.5 ${lista ? '' : 'px-3.5 pt-3 sm:px-4'}`}>
          <div className="flex h-7 items-center">
            {producto.combo ? (
              <span className="rv-lectura">
                <GlifoOsd forma="hueco" />
                Combo · {String(producto.combo.componentes.length).padStart(2, '0')} productos
              </span>
            ) : (
              <LogoMarca marca={producto.marca} uniforme />
            )}
          </div>
          <h3 className="line-clamp-2 min-h-[2.5em] font-display text-sm font-semibold leading-tight text-black group-hover:text-rv-red dark:text-white">
            {producto.nombre}
          </h3>
          {claves.length > 0 && (
            <ul className="flex flex-wrap gap-1" aria-label="Especificaciones clave">
              {claves.map((c) => (
                <li key={c} className="rv-sutil rounded-md px-1.5 py-0.5 text-[11px] font-medium text-black/75 dark:text-white/75">
                  {c}
                </li>
              ))}
            </ul>
          )}
          <Disponibilidad producto={producto} className="mt-1" />
          {producto.sku && lista && <p className="text-xs text-black/50 dark:text-white/50">Código {producto.sku}</p>}
        </Link>

        <div className={lista ? 'flex shrink-0 flex-col gap-2 sm:w-48 sm:items-end' : 'mt-auto px-3.5 pb-3.5 pt-2 sm:px-4 sm:pb-4'}>
          <div className={lista ? 'sm:text-right' : 'mb-2.5'}>
            <InvitacionStock producto={producto} className="mb-1 sm:ml-auto" />
            <Precio producto={producto} alinear={lista ? 'fin' : 'inicio'} />
          </div>
          <div className={lista ? 'flex w-full items-center gap-2' : ''}>
            {boton}
            {lista && <BotonFavorito id={producto.id} className="shrink-0 border border-black/10 dark:border-white/15" />}
          </div>
        </div>
      </div>
    </article>
  )
}

/* Esqueleto con la misma estructura y los mismos altos que la tarjeta: al
   llegar el catálogo nada se corre (CLS). */
export function TarjetaEsqueleto({ vista = 'grilla' }) {
  if (vista === 'lista') {
    return (
      <div className="rv-solido flex h-full min-h-[128px] flex-row overflow-hidden" aria-hidden="true">
        <div className="rv-esqueleto w-32 shrink-0 !rounded-none sm:w-44" />
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="rv-esqueleto h-7 w-24" />
          <div className="rv-esqueleto h-4 w-4/5" />
          <div className="rv-esqueleto h-4 w-2/5" />
          <div className="rv-esqueleto mt-auto h-11 w-40" />
        </div>
      </div>
    )
  }
  return (
    <div className="rv-solido flex h-full flex-col overflow-hidden" aria-hidden="true">
      <div className="rv-esqueleto aspect-square w-full !rounded-none" />
      <div className="flex flex-col gap-1.5 px-3.5 pt-3 sm:px-4">
        <div className="rv-esqueleto h-7 w-24" />
        <div className="min-h-[2.5em] text-sm leading-tight">
          <div className="rv-esqueleto mb-1 h-[1.05em] w-full" />
          <div className="rv-esqueleto h-[1.05em] w-3/5" />
        </div>
        <div className="flex gap-1">
          <div className="rv-esqueleto h-[22px] w-12" />
          <div className="rv-esqueleto h-[22px] w-10" />
        </div>
        <div className="rv-esqueleto mt-1 h-6 w-28" />
      </div>
      <div className="mt-auto px-3.5 pb-3.5 pt-2 sm:px-4 sm:pb-4">
        <div className="rv-esqueleto mb-2.5 h-7 w-32" />
        <div className="rv-esqueleto h-11 w-full [@media(hover:none)]:h-12" />
      </div>
    </div>
  )
}

export default memo(ProductoCard)
