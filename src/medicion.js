/**
 * Medición (Google Analytics 4, sin Tag Manager: quien entra a un contenedor puede correr código en
 * un sitio con cuentas de clientes). Sin `EMPRESA.analytics` no se carga nada de Google; la
 * referencia de campaña en el mensaje de WhatsApp funciona igual.
 *
 * En la propiedad de GA4 hay que apagar «Cambios de página según eventos del historial del
 * navegador» (Medición mejorada): las vistas las manda esta página y si no se cuentan dos veces.
 */
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import EMPRESA from './datos/empresa.js'

const CLAVE = 'campana'
/* Lo único de la dirección que llega a Google: los enlaces de /cuenta traen claves en `?token=`. */
const PARAMETROS = ['q', 'marca', 'categoria', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid']

export function urlLimpia(href) {
  const url = new URL(href)
  for (const nombre of [...url.searchParams.keys()]) {
    if (!PARAMETROS.includes(nombre)) url.searchParams.delete(nombre)
  }
  url.hash = ''
  return url.toString()
}

/* Va dentro de un mensaje que escribe el cliente: solo letras, números, guion y guion bajo. */
export function campanaDe(search) {
  const valor = new URLSearchParams(search).get('utm_campaign') || ''
  return /^[a-z0-9_-]{1,40}$/i.test(valor) ? valor : ''
}

function campana() {
  try {
    return sessionStorage.getItem(CLAVE) || ''
  } catch {
    return ''
  }
}

const esWhatsapp = (url) => url.hostname === 'wa.me' || url.hostname === 'api.whatsapp.com'

export function conReferencia(href, ref) {
  const url = new URL(href)
  if (!ref || !esWhatsapp(url)) return href
  const texto = url.searchParams.get('text') || `Hola ${EMPRESA.nombre}`
  if (texto.includes('(ref: ')) return href
  url.searchParams.delete('text')
  const resto = url.searchParams.toString()
  return `${url.origin}${url.pathname}?${resto ? `${resto}&` : ''}text=${encodeURIComponent(`${texto} (ref: ${ref})`)}`
}

let cargado = false

function gtag(...args) {
  if (!EMPRESA.analytics) return
  window.dataLayer = window.dataLayer || []
  if (!cargado) {
    cargado = true
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${EMPRESA.analytics}`
    document.head.appendChild(script)
    empujar('js', new Date())
    empujar('set', { page_location: urlLimpia(window.location.href) })
    empujar('config', EMPRESA.analytics, { send_page_view: false })
  }
  empujar(...args)
}

/* gtag.js espera el objeto `arguments`, no un arreglo. */
function empujar() {
  window.dataLayer.push(arguments) // eslint-disable-line prefer-rest-params
}

const enCuenta = () => window.location.pathname.startsWith('/cuenta')

function alTocar(evento) {
  const enlace = evento.target.closest?.('a[href]')
  if (!enlace) return
  const url = new URL(enlace.href)
  const esLlamada = url.protocol === 'tel:'
  if (!esLlamada && !esWhatsapp(url)) return

  /* El código del mensaje manda; en una ficha sin código, el de la dirección. */
  const producto =
    url.searchParams.get('text')?.match(/\(código ([^)]+)\)/)?.[1] ??
    window.location.pathname.match(/^\/producto\/([^/]+)/)?.[1] ??
    ''
  if (!esLlamada) enlace.href = conReferencia(enlace.href, campana())
  if (enCuenta()) return
  gtag('event', esLlamada ? 'clic_llamada' : 'clic_whatsapp', {
    marca: EMPRESA.nombre,
    pagina: window.location.pathname,
    producto,
    campana: campana(),
  })
}

/** Una vez, antes de dibujar: guarda la campaña con la que se entró y escucha los toques. */
export function iniciarMedicion() {
  const nueva = campanaDe(window.location.search)
  if (nueva) {
    try {
      sessionStorage.setItem(CLAVE, nueva)
    } catch {
      /* sin almacenamiento (modo privado): no hay referencia, el resto sigue */
    }
  }
  document.addEventListener('click', alTocar, true)
  document.addEventListener('auxclick', alTocar, true)
}

let ultima = ''

/** Una vista por cambio de dirección (la SPA no recarga). La espera evita contar cada tecla de la búsqueda. */
export function useMedicion() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    const espera = setTimeout(() => {
      if (enCuenta()) return
      const pagina = urlLimpia(window.location.href)
      if (pagina === ultima) return
      ultima = pagina
      gtag('set', { page_location: pagina })
      gtag('event', 'page_view', { page_location: pagina, page_title: document.title })
    }, 600)
    return () => clearTimeout(espera)
  }, [pathname, search])
}
