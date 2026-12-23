import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import IARED, { contactoIared } from '../datos/iared.js'
import { SITIO_IARED, URL_BLOQUE, useIaredEnVivo } from '../datos/iaredEnVivo.js'
import { iniciarPolvo } from '../iared/polvo.js'
import '../iared/iared.css'

/**
 * Iared.jsx
 * -----------------------------------------------------------------------
 * Piezas de IARED en la tienda de REDVISION: la marca, el boton que deriva y
 * el bloque destacado del inicio. Los proyectos (relevamiento, ingenieria,
 * integracion, puesta en marcha) los realiza IARED; la tienda solo le da
 * visibilidad. Datos en src/datos/iared.js.
 *
 * Marca invitada con su propio manual (v2.0, diciembre 2026): negro y oro, Sora
 * e Inter y el logo oficial, en un bloque propio y separado del resto. Es
 * oscuro en los dos temas de la tienda. Nada del rojo de REDVISION adentro, ni del
 * verde de la marca anterior. Estilos en src/iared/iared.css.
 */

/* Alcance de IARED: sin cifras, plazos ni clientes.
   Iconos de linea, trazo 2, extremos redondeados (manual: estilo Lucide). */
export const ALCANCE_IARED = [
  {
    titulo: 'Relevamiento y diseño',
    texto: 'Visita al sitio, análisis de lo que debe cubrirse y un proyecto pensado para ese lugar.',
    icono: 'M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3V7Z M9 4v13 M15 7v13',
  },
  {
    titulo: 'Integración con IA aplicada',
    texto: 'Videovigilancia, control de accesos, intrusión y redes como una sola solución, con analítica que detecta y avisa.',
    icono: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z M10 7h4 M7 10v4 M17 10v4 M10 17h4',
  },
  {
    titulo: 'Puesta en marcha',
    texto: 'Instalación, configuración y verificación del sistema en funcionamiento, punto por punto.',
    icono: 'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2.1 2.1 M16.3 16.3l2.1 2.1 M5.6 18.4l2.1-2.1 M16.3 7.7l2.1-2.1 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  },
  {
    titulo: 'Capacitación en obra',
    texto: 'Entrega del sistema al personal que lo va a operar, con la explicación de cada componente.',
    icono: 'M3 9l9-5 9 5-9 5-9-5Z M7 11.5V16c0 1.2 2.2 3 5 3s5-1.8 5-3v-4.5',
  },
]

/* Sora e Inter (tipografias del manual) solo cuando aparece IARED: el resto de
   la tienda no las descarga. Mismo proveedor que las fuentes de index.html. */
const FUENTES = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Sora:wght@300;600;700&display=swap'
export function useFuenteIared() {
  useEffect(() => {
    if (document.getElementById('fuente-iared')) return
    const link = document.createElement('link')
    link.id = 'fuente-iared'
    link.rel = 'stylesheet'
    link.href = FUENTES
    document.head.appendChild(link)
  }, [])
}

export function IconoLinea({ d }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

/** Logo oficial, version principal: oro y blanco, siempre sobre negro o grafito. */
export function MarcaIared({ grande = false }) {
  const { logo, nombre, eslogan } = IARED
  const ancho = grande ? 310 : 250
  return (
    <img
      className={`iared-logo ${grande ? 'iared-logo--grande' : ''}`}
      src={logo.src}
      alt={`${nombre} — ${eslogan}`}
      width={ancho}
      height={Math.round((ancho * logo.alto) / logo.ancho)}
      decoding="async"
    />
  )
}

/** Isotipo «IA» en polvo de oro, como la portada de iared.com.ar. Decorativo. */
export function PolvoIared() {
  const lienzo = useRef(null)
  useEffect(() => iniciarPolvo(lienzo.current), [])
  return <canvas ref={lienzo} className="iared-polvo" aria-hidden="true" />
}

/** Lo que resuelve IARED, en cuatro tarjetas numeradas. */
export function ServiciosIared({ alcance, titulo: Titulo = 'h3' }) {
  return (
    <ul className="iared-grilla iared-grilla--4" aria-label="Qué resuelve IARED">
      {alcance.map((a, i) => (
        <li key={a.titulo} className="iared-tarjeta">
          <span className="iared-numero" aria-hidden="true">
            {String(i + 1).padStart(2, '0')}
          </span>
          <span className="iared-icono">
            <IconoLinea d={a.icono} />
          </span>
          <Titulo className="iared-h3">{a.titulo}</Titulo>
          <p className="iared-suave">{a.texto}</p>
        </li>
      ))}
    </ul>
  )
}

/** Boton que deriva a IARED (o al respaldo temporal, ver datos/iared.js). */
export function BotonIared({ children = 'Solicitar contacto de IARED' }) {
  const c = contactoIared(useIaredEnVivo())
  return (
    <a href={c.href} {...(c.externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="iared-cta">
      {children}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </a>
  )
}

/** Aviso honesto mientras IARED no tiene canales propios. */
export function AvisoRespaldo() {
  const enVivo = useIaredEnVivo()
  if (!contactoIared(enVivo).respaldo) return null
  return (
    <p className="iared-nota">
      Mientras IARED habilita sus propios canales, la consulta ingresa por el WhatsApp de REDVISION y se la derivamos.
    </p>
  )
}

/** Bloque destacado del inicio: reemplaza al antiguo departamento de proyectos. */
export function BloqueIared() {
  const alcance = alcanceIared(useIaredEnVivo())
  useFuenteIared()
  return (
    <section id="iared" aria-labelledby="titulo-iared" className="iared-zona iared-fondo iared-panel iared-linea scroll-mt-40">
      <div className="iared-portada">
        <div>
          <MarcaIared />
          <p className="iared-etiqueta">Proyectos e integración</p>
          <h2 id="titulo-iared" className="iared-h2">
            ¿Necesita un proyecto completo? <span className="iared-oro">Lo resuelve IARED.</span>
          </h2>
          <p className="iared-bajada">
            REDVISION se dedica a la comercialización de equipamiento. Los proyectos de seguridad electrónica, desde el relevamiento hasta la
            puesta en marcha, los realiza <strong className="iared-fuerte">IARED</strong>: proyectos e integración con inteligencia aplicada a la
            red.
          </p>
          <div className="iared-acciones">
            <BotonIared />
            <Link to="/iared" className="iared-cta-sec">
              Conocer IARED
            </Link>
          </div>
          <AvisoRespaldo />
        </div>
        <PolvoIared />
      </div>
      <ServiciosIared alcance={alcance} />
    </section>
  )
}

/* En vivo desde la API de IARED (18/12/2026) ----------------------------- */

const ICONO_POR_SERVICIO = { mapa: 0, analitica: 1, encendido: 2, capacitacion: 3 }

/** Textos de los servicios desde la API de IARED; íconos propios. Sin API, ALCANCE_IARED. */
export function alcanceIared(enVivo) {
  if (!enVivo?.servicios?.length) return ALCANCE_IARED
  return enVivo.servicios.map((s, i) => ({
    titulo: s.titulo,
    texto: s.textoUsted ?? s.texto,
    icono: ALCANCE_IARED[ICONO_POR_SERVICIO[s.icono] ?? i % ALCANCE_IARED.length].icono,
  }))
}

/**
 * El bloque de IARED tal como lo publica IARED (servicios, equipo y contacto),
 * en un iframe aislado: no puede leer ni cambiar la tienda (otro origen,
 * sandbox sin navegación de la ventana). Avisa su alto por postMessage; se
 * acepta solo de iared.com.ar y de este iframe. Sin barra propia: angostaba el
 * contenido y dejaba trabado el alto, con la barra a la vista.
 */
export function BloqueIaredEnVivo() {
  const marco = useRef(null)
  const [alto, setAlto] = useState(960)
  useEffect(() => {
    const recibir = (e) => {
      if (e.origin !== SITIO_IARED || e.source !== marco.current?.contentWindow) return
      const a = Number(e.data?.alto)
      if (e.data?.tipo === 'iared-giro:alto' && Number.isFinite(a) && a > 200 && a < 8000) setAlto(Math.ceil(a))
    }
    window.addEventListener('message', recibir)
    return () => window.removeEventListener('message', recibir)
  }, [])
  return (
    <iframe
      ref={marco}
      src={URL_BLOQUE}
      title="IARED: qué hace y quiénes llevan los proyectos"
      loading="lazy"
      scrolling="no"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="strict-origin-when-cross-origin"
      style={{ height: alto }}
      className="iared-marco"
    />
  )
}
