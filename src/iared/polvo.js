/**
 * polvo.js: el polvo de oro que arma el isotipo «IA», como la portada de
 * iared.com.ar. Version corta de su motor (Proyectos/iared-web, src/motor/
 * particulas.js): solo el isotipo, sin la red ni la linea que siguen al scroll.
 *
 * Canvas 2D sin dependencias. Se detiene fuera de pantalla y con la pestaña
 * oculta; con movimiento reducido dibuja un solo cuadro, ya armado.
 */

/* Trazos originales del manual de marca v2.0 (pag. 6): no redibujar. */
const TRAZOS = [
  'M80.310 266.926 L80.310 302.776',
  'M94.776 302.776 L110.499 266.926 L126.223 302.776 C119.933 303.405 109.241 300.260 102.952 292.713',
]
const GROSOR = 8.805
const CAJA = { x: 74.4, y: 261, w: 58.2, h: 47.8 }
const ORO = ['#8C6A2A', '#B8913F', '#E0C373', '#F8E49D', '#D2AE58']

/** Puntos al azar dentro del isotipo, centrados en 0 y con alto = 1. */
function muestrear(cantidad) {
  const escala = 6
  const c = document.createElement('canvas')
  c.width = Math.round(CAJA.w * escala)
  c.height = Math.round(CAJA.h * escala)
  const g = c.getContext('2d', { willReadFrequently: true })
  g.setTransform(escala, 0, 0, escala, -CAJA.x * escala, -CAJA.y * escala)
  g.lineWidth = GROSOR
  g.lineCap = 'round'
  g.lineJoin = 'round'
  TRAZOS.forEach((d) => g.stroke(new Path2D(d)))
  const { data } = g.getImageData(0, 0, c.width, c.height)
  const adentro = []
  for (let i = 0; i < c.width * c.height; i++) if (data[i * 4 + 3] > 140) adentro.push(i)
  return Array.from({ length: cantidad }, () => {
    const i = adentro[Math.floor(Math.random() * adentro.length)]
    return [((i % c.width) + Math.random() - c.width / 2) / c.height, (Math.floor(i / c.width) + Math.random() - c.height / 2) / c.height]
  })
}

/** Dibuja en `canvas` hasta que se llama a la funcion que devuelve. */
export function iniciarPolvo(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const cantidad = window.matchMedia('(max-width: 720px)').matches ? 1400 : 2800
  const granos = muestrear(cantidad).map(([ix, iy]) => ({
    ix,
    iy,
    x: null,
    y: null,
    vel: 0.03 + Math.random() * 0.05,
    tam: Math.random() < 0.08 ? 2.2 : 1 + Math.random() * 0.9,
    color: ORO[Math.floor(Math.random() * ORO.length)],
    fase: Math.random() * Math.PI * 2,
  }))
  let ancho = 0
  let alto = 0
  let raf = 0
  let enPantalla = false
  let puntero = null

  const medir = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    ancho = canvas.clientWidth
    alto = canvas.clientHeight
    canvas.width = Math.round(ancho * dpr)
    canvas.height = Math.round(alto * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  const cuadro = (ahora) => {
    const t = ahora / 1000
    const lado = Math.min(alto * 0.8, (ancho * 0.84 * CAJA.h) / CAJA.w)
    ctx.clearRect(0, 0, ancho, alto)
    ctx.globalCompositeOperation = 'lighter'
    for (const q of granos) {
      const tx = ancho / 2 + q.ix * lado + Math.sin(t * 0.8 + q.fase) * 0.7
      const ty = alto / 2 + q.iy * lado + Math.cos(t * 0.7 + q.fase) * 0.7
      if (quieto) {
        q.x = tx
        q.y = ty
      } else {
        if (q.x === null) {
          q.x = Math.random() * ancho
          q.y = Math.random() * alto
        }
        q.x += (tx - q.x) * q.vel
        q.y += (ty - q.y) * q.vel
        if (puntero) {
          const dx = q.x - puntero.x
          const dy = q.y - puntero.y
          const d = Math.hypot(dx, dy) || 1
          if (d < 70) {
            const f = (1 - d / 70) * 4
            q.x += (dx / d) * f
            q.y += (dy / d) * f
          }
        }
      }
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 1.3 + q.fase) ** 2
      ctx.fillStyle = q.color
      ctx.fillRect(q.x, q.y, q.tam, q.tam)
    }
    raf = !quieto && enPantalla && !document.hidden ? requestAnimationFrame(cuadro) : 0
  }
  const seguir = () => {
    if (!raf && enPantalla && !document.hidden) raf = requestAnimationFrame(cuadro)
  }

  const mover = (e) => {
    const r = canvas.getBoundingClientRect()
    puntero = { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const salir = () => {
    puntero = null
  }
  const tamano = new ResizeObserver(() => {
    medir()
    seguir()
  })
  const vista = new IntersectionObserver(([e]) => {
    enPantalla = e.isIntersecting
    seguir()
  })
  tamano.observe(canvas)
  vista.observe(canvas)
  canvas.addEventListener('pointermove', mover, { passive: true })
  canvas.addEventListener('pointerleave', salir)
  document.addEventListener('visibilitychange', seguir)

  return () => {
    cancelAnimationFrame(raf)
    tamano.disconnect()
    vista.disconnect()
    canvas.removeEventListener('pointermove', mover)
    canvas.removeEventListener('pointerleave', salir)
    document.removeEventListener('visibilitychange', seguir)
  }
}
