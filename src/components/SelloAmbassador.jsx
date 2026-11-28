import { useId, useLayoutEffect, useRef, useState } from 'react'

/**
 * Sello «HIK Tech Ambassador» de Hikvision, versión dorada.
 * -----------------------------------------------------------------------
 * REDVISION y Control Red son dos de las cuatro empresas de Argentina con la
 * distinción Hik Tech Ambassador de Hikvision. Este sello reproduce el
 * diseño de la placa del programa (versión dorada sobre oscuro):
 *
 *   línea 1   pastilla dorada con «HIK» (las letras del wordmark oficial de
 *             Hikvision, recortado de marcas/hikvision.svg) + «TECH» plateado
 *   línea 2   «Ambassador» dorado, más grande; la segunda «a» es un objetivo
 *             (anillo con punto) con su palo recto a la derecha, como en el
 *             original: sin el palo se leería «o»
 *   letra     geométrica de «a» de dos pisos, como la placa: Montserrat
 *             (Google Fonts, subconjunto con solo estas letras)
 *   armado    la primera línea va corrida a la derecha (la pastilla arranca
 *             sobre la «m») y es más angosta que «Ambassador»
 *
 * Dos versiones, las mismas dos de la placa (pedido del usuario, 28/11):
 *   tema claro    placa dorada, letras negras, pastilla HIK plateada
 *   tema oscuro   placa negra, «Ambassador» dorado, «TECH» plateado, HIK dorada
 * Cada una trae su propio fondo, así se lee sobre cualquier página. Con
 * tono="oro" o tono="negro" se fuerza una. Los colores salen de variables CSS
 * (.hik-embajador en el CSS global); acá solo se dibuja. El mapa de América de la placa no entra a
 * este tamaño. Estilos: .hik-embajador. Si Hikvision entrega el logo
 * vectorial oficial del programa, se reemplaza este dibujo.
 */
const LETRAS_HIK =
  'M 7.2207,0.1927 0,19.7747 l 5.88476,0 3.45313,-9.3652 7.00586,0 -3.45313,9.3652 4.59766,0 c 0.7775,0 1.44554,-0.4908 1.71679,-1.1758 0.003,-0.01 0.006,-0.013 0.01,-0.018 l 6.7793,-18.3887 -5.88477,0 -2.7793,7.5391 -7.00586,0 2.7793,-7.5391 -5.88281,0 z m 22.51367,0 -7.21875,19.582 5.88281,0 7.21875,-19.582 -0.16992,0 -5.54101,0 -0.17188,0 z m 9.88672,0 -7.21875,19.582 5.88281,0 2.76758,-7.5098 1.4707,-1.1289 3.90235,7.5664 0.002,-0.01 c 0.005,0.01 0.007,0.013 0.01,0.018 0.32,0.6638 1.02257,1.1014 1.79882,1.0489 -0.0137,0 -0.0287,0.01 -0.0449,0.01 l 4.9961,0 -6.21485,-12.0508 9.80274,-7.5274 -4.39649,0 -9.58984,7.3633 2.71484,-7.3633 -5.88281,0 z'

const ANCHO_INICIAL = 262
const BASE_AMB = 78 // línea de base de «Ambassador»
const CUERPO_AMB = 40 // tamaño de «Ambassador»
const TRAZO = CUERPO_AMB * 0.12 // grosor del trazo de Montserrat Bold a este cuerpo
const RADIO_EXT = CUERPO_AMB * 0.268 // alto x / 2: el anillo mide lo mismo que la «o»

export default function SelloAmbassador({ empresa = 'REDVISION', className = '', compacto = false, tono = 'auto' }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const textoRef = useRef(null)
  const [ancho, setAncho] = useState(ANCHO_INICIAL)
  const [sangria, setSangria] = useState(ANCHO_INICIAL * 0.16)
  const [objetivo, setObjetivo] = useState(null)

  /* La «a» que se vuelve objetivo se ubica midiendo el texto ya dibujado con
     su fuente: así coincide sea cual sea la tipografía que cargó el navegador. */
  useLayoutEffect(() => {
    const medir = () => {
      const t = textoRef.current
      if (!t) return
      try {
        const a = t.getExtentOfChar(3)
        /* Anillo apoyado en la línea de base, del alto de la «o»; el palo va sobre
           su trazo derecho y mide exactamente lo mismo que el anillo: simétrico. */
        const r = RADIO_EXT - TRAZO / 2
        const cx = a.x + CUERPO_AMB * 0.045 + RADIO_EXT
        setObjetivo({ cx, cy: BASE_AMB - RADIO_EXT, r })
        setAncho(Math.ceil(t.getBBox().width + 6))
        /* la pastilla arranca sobre la «m», como en la placa */
        setSangria(t.getExtentOfChar(1).x - 2)
      } catch {
        /* sin medidas (por ejemplo, oculto): queda la «a» normal */
      }
    }
    medir()
    document.fonts?.ready.then(medir).catch(() => {})
  }, [])

  const titulo = `${empresa} es Hik Tech Ambassador oficial de Hikvision: una de las cuatro empresas de Argentina con esta distinción`
  const colores = {
    '--g-oro': `url(#oro${id})`,
    '--g-plata': `url(#plata${id})`,
  }
  const clases = ['hik-embajador', compacto && 'hik-embajador--compacto', tono !== 'auto' && `hik-embajador--${tono}`, className]
  return (
    <span className={clases.filter(Boolean).join(' ')} style={colores} title={titulo} role="img" aria-label={titulo}>
      <svg viewBox={`0 0 ${ancho} 86`} className="hik-embajador__svg" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`oro${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbe7a1" />
            <stop offset="0.45" stopColor="#e0bd5e" />
            <stop offset="0.6" stopColor="#c39a3d" />
            <stop offset="1" stopColor="#efd283" />
          </linearGradient>
          <linearGradient id={`plata${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.55" stopColor="#e6e6ea" />
            <stop offset="1" stopColor="#cbcbd1" />
          </linearGradient>
        </defs>

        {/* línea 1: pastilla HIK + TECH, corrida a la derecha */}
        <g transform={`translate(${sangria} 0)`}>
          <rect x="0" y="4" width="78" height="32" rx="16" style={{ fill: 'var(--hik-pastilla)' }} />
          <svg x="9" y="7.5" width="60" height="25" viewBox="6.6 -0.6 49.4 21.17" preserveAspectRatio="xMidYMid meet">
            <path d={LETRAS_HIK} style={{ fill: 'var(--hik-letras)' }} />
          </svg>
          <text x="83" y="35" fontFamily="Montserrat, system-ui, sans-serif" fontWeight="600" fontSize="36" letterSpacing="0.5" style={{ fill: 'var(--hik-tech)' }}>
            TECH
          </text>
        </g>

        {/* línea 2: Ambassador, con la segunda «a» como objetivo */}
        <text ref={textoRef} x="2" y={BASE_AMB} fontFamily="Montserrat, system-ui, sans-serif" fontWeight="700" fontSize={CUERPO_AMB} style={{ fill: 'var(--hik-amb)' }}>
          <tspan>Amb</tspan>
          <tspan fillOpacity={objetivo ? 0 : 1}>a</tspan>
          <tspan>ssador</tspan>
        </text>
        {objetivo && (
          <g>
            <circle cx={objetivo.cx} cy={objetivo.cy} r={objetivo.r} strokeWidth={TRAZO} style={{ fill: 'none', stroke: 'var(--hik-amb)' }} />
            <circle cx={objetivo.cx} cy={objetivo.cy} r={objetivo.r * 0.45} strokeWidth={TRAZO * 0.35} style={{ fill: 'none', stroke: 'var(--hik-amb)' }} />
            <circle cx={objetivo.cx} cy={objetivo.cy} r={objetivo.r * 0.14} style={{ fill: 'var(--hik-amb)' }} />
            {/* el palo recto a la derecha (lo que hace que se lea «a» y no «o»):
                sobre el trazo derecho del anillo y de su mismo alto, de borde a borde */}
            <rect
              x={objetivo.cx + objetivo.r - TRAZO / 2}
              y={objetivo.cy - RADIO_EXT}
              width={TRAZO}
              height={RADIO_EXT * 2}
              style={{ fill: 'var(--hik-amb)' }}
            />
          </g>
        )}
      </svg>
    </span>
  )
}
