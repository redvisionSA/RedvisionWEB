import { useEffect, useState } from 'react'

/**
 * iaredEnVivo.js (18/12/2026)
 * -----------------------------------------------------------------------
 * Lo que IARED publica en su API pública de solo lectura
 * (https://iared.com.ar/api/v1/giro.json) y su bloque embebible
 * (https://iared.com.ar/embed/v1/giro/). Contacto y textos de IARED salen de
 * ahí: un cambio publicado en IARED se ve en esta tienda sin volver a
 * publicarla (caché del navegador: 60 s).
 *
 * Si la API no responde (6 s) o trae algo inesperado, la tienda sigue con lo
 * de datos/iared.js, como antes. De la respuesta solo se toman textos cortos y
 * enlaces de iared.com.ar o wa.me; nada se inserta como HTML.
 * Límite entre empresas: no se manda nada de REDVISION a IARED (pedido sin
 * cookies; el origen solo viaja como utm_source en los enlaces).
 */

export const SITIO_IARED = 'https://iared.com.ar'
export const URL_GIRO = `${SITIO_IARED}/api/v1/giro.json`
/** Desde dónde se muestra: lo usa IARED para el utm_source y el trato (usted). */
export const ORIGEN = 'redvision'
export const URL_BLOQUE = `${SITIO_IARED}/embed/v1/giro/?sitio=${ORIGEN}&trato=usted`
const ESPERA_MS = 6000

const texto = (v, max = 400) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
function enlace(v, prefijos) {
  if (typeof v !== 'string') return null
  try {
    const u = new URL(v)
    return prefijos.some((p) => u.href.startsWith(p)) ? u.href : null
  } catch {
    return null
  }
}

function validar(j) {
  if (!j || j.version !== 1) return null
  const canal = Array.isArray(j.contacto) ? j.contacto[0] : null
  const servicios = (Array.isArray(j.servicios) ? j.servicios.slice(0, 8) : [])
    .map((s) => ({ icono: texto(s?.icono, 40), titulo: texto(s?.titulo, 80), texto: texto(s?.texto), textoUsted: texto(s?.textoUsted) }))
    .filter((s) => s.titulo && s.texto)
  return {
    sitio: enlace(j.marca?.sitio, [SITIO_IARED]),
    whatsapp: enlace(canal?.whatsapp, ['https://wa.me/']),
    telefono: texto(canal?.telefono, 40),
    servicios,
  }
}

let pedido = null
let datos = null

/** Un solo pedido por visita; si falla, el próximo componente que lo pida reintenta. */
export function cargarIared() {
  if (!pedido) {
    const ctrl = new AbortController()
    const reloj = setTimeout(() => ctrl.abort(), ESPERA_MS)
    pedido = fetch(URL_GIRO, { signal: ctrl.signal, credentials: 'omit' })
      .then((r) => (r.ok ? r.json() : null))
      .then(validar)
      .catch(() => null)
      .then((d) => {
        clearTimeout(reloj)
        datos = d
        if (!d) pedido = null
        return d
      })
  }
  return pedido
}

/** Datos en vivo de IARED, o `null` mientras cargan o si la API no responde. */
export function useIaredEnVivo() {
  const [d, setD] = useState(datos)
  useEffect(() => {
    if (datos) return undefined
    let vivo = true
    cargarIared().then((x) => vivo && setD(x))
    return () => {
      vivo = false
    }
  }, [])
  return d
}
