import { useEffect, useState } from 'react'

const SITIO = 'REDVISION'
/* El mismo valor que index.html; las paginas de cuenta lo cambian a noindex */
const ROBOTS_BASE = 'index, follow, max-image-preview:large'
const DESCRIPCION_BASE =
  'Importamos tecnología, vendemos soluciones: videovigilancia, control de accesos, detección de intrusión, redes y energía. Precios a la vista, envíos a todo el país y asesoramiento técnico.'

/* Pagina con la que se entro al sitio (la que armo el servidor) */
const RUTA_DE_ENTRADA = typeof window !== 'undefined' ? window.location.pathname : ''

function fijarMeta(nombre, valor, atributo = 'name') {
  let nodo = document.head.querySelector(`meta[${atributo}="${nombre}"]`)
  if (!nodo) {
    nodo = document.createElement('meta')
    nodo.setAttribute(atributo, nombre)
    document.head.appendChild(nodo)
  }
  nodo.setAttribute('content', valor)
}

/** Titulo, descripcion y canonica por ruta (SPA: lo leen navegadores y Google al renderizar). */
export function usePagina({ titulo, descripcion, indexar = true } = {}) {
  useEffect(() => {
    const tituloCompleto = titulo ? `${titulo} | ${SITIO}` : `${SITIO} | Importamos tecnología, vendemos soluciones`
    document.title = tituloCompleto
    fijarMeta('robots', indexar ? ROBOTS_BASE : 'noindex, nofollow')
    fijarMeta('description', descripcion || DESCRIPCION_BASE)
    fijarMeta('og:title', tituloCompleto, 'property')
    fijarMeta('og:description', descripcion || DESCRIPCION_BASE, 'property')
    /* El JSON-LD y el og:url que puso el servidor (functions/_seo.js) son de la
       URL de entrada: al navegar a otra pagina ya no valen. */
    if (window.location.pathname !== RUTA_DE_ENTRADA) {
      document.head.querySelectorAll('script[data-seo], meta[property="og:url"][data-seo]').forEach((n) => n.remove())
    }
    let canonica = document.head.querySelector('link[rel="canonical"]')
    if (!canonica) {
      canonica = document.createElement('link')
      canonica.setAttribute('rel', 'canonical')
      document.head.appendChild(canonica)
    }
    canonica.setAttribute('href', `https://redvision.com.ar${window.location.pathname}`)
  }, [titulo, descripcion, indexar])
}

/** Contenedor de pagina interior: deja lugar a la barra de dos filas. */
export default function Pagina({ children, className = '' }) {
  return (
    <div className={`mx-auto max-w-[1400px] px-4 pb-10 pt-[100px] sm:px-5 sm:pt-[108px] lg:pt-[116px] ${className}`}>
      {children}
    </div>
  )
}

/* Resumen de reseñas de Google (public/resenas.json), compartido. */
let cacheResenas = null
export function useResenas() {
  const [datos, setDatos] = useState(cacheResenas)
  useEffect(() => {
    if (cacheResenas) return undefined
    let vivo = true
    fetch('/resenas.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        cacheResenas = json
        if (vivo) setDatos(json)
      })
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [])
  return datos
}
