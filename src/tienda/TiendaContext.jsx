import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cargarCatalogo, conPreciosDeCanal, conStockDeSesion, normalizarCatalogo, ocultarStock } from './catalogo.js'
import { useCuenta } from '../cuenta/CuentaContext.jsx'
import { registrarEvento } from './popularidad.js'
import { aCentavos } from './formato.js'

/**
 * TiendaContext
 * -----------------------------------------------------------------------
 * Estado de la tienda compartido por todas las paginas:
 *
 *   catalogo    { estado: 'cargando'|'listo'|'error'|'sin-fuente', datos }
 *   carrito     [{ id, cantidad }]   solo ids: el precio nunca viaja desde
 *                                    el navegador, lo resuelve el servidor
 *   favoritos   [id]
 *   vistos      [id]  ultimos productos abiertos (mas reciente primero)
 *
 * Carrito, favoritos y vistos persisten en localStorage del visitante. Si el
 * almacenamiento no esta disponible (modo privado, bloqueado) la tienda
 * funciona igual durante la visita.
 */

const TiendaContext = createContext(null)

const CLAVES = { carrito: 'rv-carrito-v1', favoritos: 'rv-favoritos-v1', vistos: 'rv-vistos-v1' }
const MAX_CANTIDAD = 99
const MAX_VISTOS = 12

function leer(clave, porDefecto) {
  try {
    const crudo = window.localStorage.getItem(clave)
    const valor = crudo ? JSON.parse(crudo) : porDefecto
    return Array.isArray(valor) ? valor : porDefecto
  } catch {
    return porDefecto
  }
}

function usePersistido(clave, porDefecto) {
  const [valor, setValor] = useState(() => leer(clave, porDefecto))
  useEffect(() => {
    try {
      window.localStorage.setItem(clave, JSON.stringify(valor))
    } catch {
      /* sin almacenamiento: queda en memoria */
    }
  }, [clave, valor])
  return [valor, setValor]
}

const VACIO = { estado: 'cargando', datos: normalizarCatalogo({}) }

export function TiendaProvider({ children }) {
  const [catalogoPublico, setCatalogo] = useState(VACIO)
  const { cuenta, canal, stock } = useCuenta()
  const [intento, setIntento] = useState(0)
  const [carrito, setCarrito] = usePersistido(CLAVES.carrito, [])
  const [favoritos, setFavoritos] = usePersistido(CLAVES.favoritos, [])
  const [vistos, setVistos] = usePersistido(CLAVES.vistos, [])
  const [carritoAbierto, setCarritoAbierto] = useState(false)
  const [ultimoAgregado, setUltimoAgregado] = useState(null)

  useEffect(() => {
    const control = new AbortController()
    setCatalogo((c) => ({ ...c, estado: 'cargando' }))
    cargarCatalogo({ signal: control.signal })
      .then(setCatalogo)
      .catch((error) => {
        if (control.signal.aborted) return
        console.error('[tienda] No se pudo cargar el catálogo:', error)
        setCatalogo({ estado: 'error', datos: normalizarCatalogo({}) })
      })
    return () => control.abort()
  }, [intento])

  /* Con sesion de un cliente Mayorista o Distribuidor, sus precios reemplazan
     a los publicos en toda la tienda: tarjetas, ficha, buscador, filtros,
     carrito y mensaje del pedido. Con cualquier sesion, ademas, la cantidad
     en stock reemplaza al tramo. Sin sesion, nada de stock. */
  const conSesion = Boolean(cuenta)
  const catalogo = useMemo(() => {
    const { datos } = catalogoPublico
    return {
      ...catalogoPublico,
      datos: conSesion ? conStockDeSesion(conPreciosDeCanal(datos, canal), stock) : ocultarStock(datos),
    }
  }, [catalogoPublico, conSesion, canal, stock])

  const reintentar = useCallback(() => setIntento((n) => n + 1), [])

  const agregar = useCallback(
    (id, cantidad = 1, { abrir = true } = {}) => {
      setCarrito((items) => {
        const existente = items.find((i) => i.id === id)
        if (existente) {
          return items.map((i) => (i.id === id ? { ...i, cantidad: Math.min(MAX_CANTIDAD, i.cantidad + cantidad) } : i))
        }
        return [...items, { id, cantidad: Math.min(MAX_CANTIDAD, cantidad) }]
      })
      registrarEvento('carrito', [id])
      setUltimoAgregado({ id, marca: Date.now() })
      if (abrir) setCarritoAbierto(true)
    },
    [setCarrito]
  )

  const cambiarCantidad = useCallback(
    (id, cantidad) => {
      const n = Math.max(0, Math.min(MAX_CANTIDAD, Math.floor(Number(cantidad) || 0)))
      setCarrito((items) => (n === 0 ? items.filter((i) => i.id !== id) : items.map((i) => (i.id === id ? { ...i, cantidad: n } : i))))
    },
    [setCarrito]
  )

  const quitar = useCallback((id) => setCarrito((items) => items.filter((i) => i.id !== id)), [setCarrito])
  const vaciar = useCallback(() => setCarrito([]), [setCarrito])

  const alternarFavorito = useCallback(
    (id) => setFavoritos((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids])),
    [setFavoritos]
  )

  const registrarVisto = useCallback(
    (id) => setVistos((ids) => [id, ...ids.filter((x) => x !== id)].slice(0, MAX_VISTOS)),
    [setVistos]
  )

  /* Lineas del carrito resueltas contra el catalogo. Un producto que dejo de
     publicarse queda marcado como no disponible en vez de desaparecer solo.
     Importes en centavos enteros: `subtotal` con IVA (lo que se cobra) y
     `subtotalSinIva` (null si el ERP no mando el sin IVA del producto). */
  const lineas = useMemo(
    () =>
      carrito.map((item) => {
        const producto = catalogo.datos.porId.get(item.id) || null
        const conPrecio = producto && producto.precio !== null
        return {
          ...item,
          producto,
          subtotal: conPrecio ? (aCentavos(producto.precio) * item.cantidad) / 100 : null,
          subtotalSinIva: conPrecio && producto.precioSinIva != null ? (aCentavos(producto.precioSinIva) * item.cantidad) / 100 : null,
        }
      }),
    [carrito, catalogo.datos]
  )

  /* `subtotal` = total con IVA. Desglose (sin IVA e IVA) solo si todos los
     productos con precio traen el sin IVA del ERP: el IVA es la diferencia de
     las dos sumas, nunca una alicuota aplicada en el navegador. */
  const resumen = useMemo(() => {
    const unidades = carrito.reduce((s, i) => s + i.cantidad, 0)
    const conPrecio = lineas.filter((l) => l.subtotal !== null)
    const totalC = conPrecio.reduce((s, l) => s + aCentavos(l.subtotal), 0)
    const desglose = conPrecio.length > 0 && conPrecio.every((l) => l.subtotalSinIva !== null)
    const netoC = desglose ? conPrecio.reduce((s, l) => s + aCentavos(l.subtotalSinIva), 0) : null
    return {
      unidades,
      moneda: catalogo.datos.moneda,
      subtotal: totalC / 100,
      subtotalSinIva: netoC === null ? null : netoC / 100,
      iva: netoC === null ? null : (totalC - netoC) / 100,
      hayAConfirmar: lineas.some((l) => l.subtotal === null),
    }
  }, [carrito, lineas, catalogo.datos.moneda])

  const valor = useMemo(
    () => ({
      catalogo,
      reintentar,
      carrito,
      lineas,
      resumen,
      agregar,
      cambiarCantidad,
      quitar,
      vaciar,
      favoritos,
      alternarFavorito,
      vistos,
      registrarVisto,
      carritoAbierto,
      setCarritoAbierto,
      ultimoAgregado,
    }),
    [
      catalogo,
      reintentar,
      carrito,
      lineas,
      resumen,
      agregar,
      cambiarCantidad,
      quitar,
      vaciar,
      favoritos,
      alternarFavorito,
      vistos,
      registrarVisto,
      carritoAbierto,
      ultimoAgregado,
    ]
  )

  return <TiendaContext.Provider value={valor}>{children}</TiendaContext.Provider>
}

export function useTienda() {
  const ctx = useContext(TiendaContext)
  if (!ctx) throw new Error('useTienda debe usarse dentro de <TiendaProvider>')
  return ctx
}
