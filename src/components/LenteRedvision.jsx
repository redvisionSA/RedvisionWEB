import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Html, Lightformer, useGLTF, useProgress } from '@react-three/drei'
import * as THREE from 'three'

/* =========================================================================
 * «EL LENTE» — la pieza 3D del inicio de REDVISION.
 *
 * El isotipo (rombo gris, anillo negro, lente rojo con brillo blanco) hecho
 * instrumento óptico. Lo genera blender/lente_redvision.py; este archivo solo
 * lo anima. Contrato del GLB (verificado leyendo el archivo exportado):
 *
 *   REDVISION_LENTE -> MARCO, FRAGMENTO_1..3, OJO
 *   OJO             -> BARRIL, LEMA, MONTURA, FONDO, LENTE, BRILLO, HOJA_01..08
 *
 *   Mirada       OJO gira (x/y); el marco queda quieto, solo «mira» el ojo.
 *   Diafragma    cada HOJA_n gira sobre su Z: rotation.z = -rad(ángulo), con el
 *                ángulo entre +16 (abierto, radio libre 0,365: hojas ocultas) y -27
 *                (cerrado, 0,06).
 *   Fondo        FONDO emite el rojo: abierto, el ojo es rojo; al cerrarse las
 *                hojas negras lo tapan.
 *
 * Interacción:
 *   cursor / giroscopio   el ojo sigue a la persona, con inercia
 *   reposo                el ojo recorre la escena solo y el diafragma respira
 *   «Ver productos»       el diafragma se abre del todo (atención)
 *   toque o clic          «captura»: cierra de golpe, abre y destella el rojo
 *   scroll                al dejar el inicio, el ojo baja la mirada y los
 *                         fragmentos se alejan («sin límites»)
 *   cada 7 s              un reflejo recorre el aluminio
 * ====================================================================== */
export const MODEL_URL = '/redvision-lente.glb'
export const DRACO_PATH = '/draco/'

/* +16: las hojas quedan detrás de la montura y el ojo es redondo como el isotipo */
const ANGULO_ABIERTO = 16
const ANGULO_CERRADO = -27

const PAN_MAX = THREE.MathUtils.degToRad(24)
const TILT_MAX = THREE.MathUtils.degToRad(17)
const PARALAJE = 0.32 // fracción del giro del ojo que acompaña la pieza entera

const K = 6 // amortiguación de la mirada (4-8)
const ESPERA_REPOSO = 4.5 // s sin interacción antes del recorrido solo
const UMBRAL_TOQUE = 8 // px: por encima, el gesto era un scroll
const DURACION_CAPTURA = 0.9 // s
const PERIODO_REFLEJO = 7 // s
const DURACION_REFLEJO = 1.5 // s
const EPSILON = 1e-4

/* Giroscopio: grados de inclinación del dispositivo para el recorrido completo */
const GIRO_RANGO_X = 30
const GIRO_RANGO_Y = 24
const GIRO_BETA_REPOSO = 48

const suavizar = (actual, objetivo, dt, k = K) => actual + (objetivo - actual) * (1 - Math.exp(-k * dt))
const limitar = (v) => THREE.MathUtils.clamp(v, -1, 1)

/* =========================================================================
 * CONTROLES: cursor en escritorio, giroscopio en el teléfono.
 * Sin arrastre con el dedo: el lienzo devuelve el scroll al navegador.
 * iOS 13+ exige pedir el permiso del sensor desde un gesto; el Hero muestra
 * el botón solo en ese caso.
 * ====================================================================== */
function soportaGiro() {
  return typeof window !== 'undefined' && typeof window.DeviceOrientationEvent !== 'undefined'
}

function necesitaPermisoGiro() {
  return soportaGiro() && typeof window.DeviceOrientationEvent.requestPermission === 'function'
}

export function useControlesLente({ hayCursor, habilitado }) {
  const objetivo = useRef({ x: 0, y: 0 })
  const ultimaInteraccion = useRef(-Infinity)
  const notificar = useRef(null)

  const [giroActivo, setGiroActivo] = useState(false)
  const [giroEstado, setGiroEstado] = useState(() => {
    if (!soportaGiro()) return 'no-soportado'
    return necesitaPermisoGiro() ? 'requiere-permiso' : 'disponible'
  })

  const marcar = useCallback(() => {
    ultimaInteraccion.current = performance.now() / 1000
    notificar.current?.()
  }, [])

  useEffect(() => {
    if (!habilitado || !hayCursor) return undefined
    const onMove = (event) => {
      objetivo.current.x = limitar((event.clientX / window.innerWidth) * 2 - 1)
      objetivo.current.y = limitar((event.clientY / window.innerHeight) * 2 - 1)
      marcar()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [habilitado, hayCursor, marcar])

  useEffect(() => {
    if (!habilitado || !giroActivo) return undefined
    const onOrient = (event) => {
      if (event.gamma == null || event.beta == null) return
      objetivo.current.x = limitar(-event.gamma / GIRO_RANGO_X)
      objetivo.current.y = limitar((event.beta - GIRO_BETA_REPOSO) / GIRO_RANGO_Y)
      marcar()
    }
    window.addEventListener('deviceorientation', onOrient)
    return () => window.removeEventListener('deviceorientation', onOrient)
  }, [habilitado, giroActivo, marcar])

  const activarGiro = useCallback(async () => {
    if (!soportaGiro()) return
    if (necesitaPermisoGiro()) {
      try {
        const respuesta = await window.DeviceOrientationEvent.requestPermission()
        if (respuesta !== 'granted') {
          setGiroEstado('denegado')
          return
        }
      } catch {
        setGiroEstado('denegado')
        return
      }
    }
    setGiroEstado('activo')
    setGiroActivo(true)
  }, [])

  /* Android y la mayoría de las tablets: se enciende solo */
  useEffect(() => {
    if (hayCursor || giroActivo || giroEstado !== 'disponible') return
    activarGiro()
  }, [hayCursor, giroActivo, giroEstado, activarGiro])

  return useMemo(
    () => ({ objetivo, ultimaInteraccion, notificar, giroEstado, giroActivo, activarGiro }),
    [giroEstado, giroActivo, activarGiro]
  )
}

/* =========================================================================
 * ESTUDIO: el mismo armado de fotografía de producto que blender/ (softboxes
 * que el metal refleja). Se dibuja una sola vez en un cubemap (frames={1}),
 * con formas procedurales: no descarga ningún archivo.
 * ====================================================================== */
function Estudio() {
  return (
    <Environment frames={1} resolution={256}>
      {/* Gris medio: el aluminio refleja gris (no blanco ni negro) y los chaflanes pulidos
          muestran el degradé de los paneles */}
      <color attach="background" args={['#5c5c62']} />
      <Lightformer form="rect" intensity={3.2} scale={[5, 1.6]} position={[-1.2, 3.2, 3.2]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.2} scale={[1.4, 4.5]} position={[-3.6, 0.2, 2]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.5} scale={[1, 4]} position={[3.4, -0.4, 1.6]} target={[0, 0, 0]} />
      {/* detrás de la cámara: lo que refleja el frente plano del marco */}
      <Lightformer form="rect" intensity={0.6} scale={[7, 2.2]} position={[-0.8, 4.5, 10]} target={[0, 0, 0]} />
      {/* Carpa: cuatro paneles en el plano de la pieza, en las diagonales (el marco es un
          rombo: sus cantos pulidos a 45° miran a las diagonales). Son los que hacen
          destellar los cantos, como el aluminio mecanizado real: cara gris satinada,
          canto brillante. */}
      <Lightformer form="rect" intensity={2.6} scale={[1.4, 9]} position={[3.4, 3.4, 0.4]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.2} scale={[1.4, 9]} position={[-3.4, 3.4, 0.4]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.6} scale={[1.4, 9]} position={[3.4, -3.4, 0.4]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.4} scale={[1.4, 9]} position={[-3.4, -3.4, 0.4]} target={[0, 0, 0]} />
    </Environment>
  )
}

/* =========================================================================
 * ENCUADRE: la pieza mide 2,35 x 2 m (con los fragmentos). Se toma la
 * distancia mínima que la deja entrar entera por alto y por ancho.
 * ====================================================================== */
const ANCHO_PIEZA = 2.75 // con aire y con el ojo girado
const ALTO_PIEZA = 2.35
const DESPLAZAMIENTO_X = -0.16 // los fragmentos cargan el peso a la derecha

function distanciaCamara(aspect, fovGrados) {
  const vFov = THREE.MathUtils.degToRad(fovGrados)
  const porAlto = ALTO_PIEZA / 2 / Math.tan(vFov / 2)
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(aspect, 0.01))
  const porAncho = ANCHO_PIEZA / 2 / Math.tan(hFov / 2)
  return Math.max(porAlto, porAncho)
}

function Camara({ fov = 30 }) {
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    camera.fov = fov
    camera.position.set(0, 0, distanciaCamara(size.width / Math.max(size.height, 1), fov))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, fov, invalidate])
  return null
}

/* =========================================================================
 * MODELO
 * ====================================================================== */
function ModeloLente({ controles, activo, atento, salida, captura, reflejoRef, onListo }) {
  const { scene } = useGLTF(MODEL_URL, DRACO_PATH)
  const { invalidate, scene: escena3d } = useThree()

  const partes = useMemo(() => {
    const buscar = (n) => scene.getObjectByName(n) || null
    const hojas = Array.from({ length: 8 }, (_, i) => buscar(`HOJA_0${i + 1}`)).filter(Boolean)
    const fragmentos = [1, 2, 3].map((i) => buscar(`FRAGMENTO_${i}`)).filter(Boolean)
    const fondo = buscar('FONDO')
    const brillo = buscar('BRILLO')
    scene.traverse((n) => {
      if (!n.isMesh) return
      n.castShadow = false
      n.receiveShadow = false
      n.raycast = () => null // el clic se mide sobre el contenedor, no por rayos
    })
    if (import.meta.env.DEV && (!buscar('OJO') || hojas.length !== 8)) {
      console.warn('[LenteRedvision] El GLB no trae OJO o las 8 hojas: ver blender/lente_redvision.py')
    }
    return {
      ojo: buscar('OJO'),
      hojas,
      fragmentos,
      baseFragmentos: fragmentos.map((f) => f.position.clone()),
      fondo,
      brillo,
      fondoBase: fondo?.material?.emissiveIntensity ?? 1,
      brilloBase: brillo?.material?.emissiveIntensity ?? 1,
    }
  }, [scene])

  useEffect(() => {
    invalidate()
    onListo?.()
  }, [scene, invalidate, onListo])

  /* Las fuentes de control piden un frame al escribir (render bajo demanda) */
  useEffect(() => {
    controles.notificar.current = invalidate
    return () => {
      controles.notificar.current = null
    }
  }, [controles, invalidate])

  const estado = useRef({ x: 0, y: 0, apertura: 0.02, salida: 0, salto: 0 })

  /* Solo en desarrollo: leer el estado y disparar la captura desde la consola */
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    window.__rvLente = () => {
      const mats = {}
      scene.traverse((n) => {
        if (n.material) mats[n.material.name] = [n.material.type, n.material.metalness, n.material.roughness, n.material.color?.getHexString()]
      })
      return { ...estado.current, giroHoja: partes.hojas[0]?.rotation.z, mats, env: Boolean(escena3d.environment) }
    }
    return () => {
      delete window.__rvLente
    }
  }, [partes, scene, escena3d])

  useFrame((state, delta) => {
    const { ojo, hojas, fragmentos, baseFragmentos, fondo, brillo } = partes
    if (!ojo) return
    const dt = Math.min(delta, 0.1)
    const t = state.clock.elapsedTime
    const ahora = performance.now() / 1000
    const e = estado.current
    const anterior = e.x + e.y + e.apertura + e.salida

    /* ---- mirada ---- */
    const objetivo = controles.objetivo.current
    const enReposo = activo && ahora - controles.ultimaInteraccion.current > ESPERA_REPOSO
    const tx = enReposo ? Math.sin(t * 0.3) * 0.5 : objetivo.x
    const ty = enReposo ? Math.sin(t * 0.21) * 0.35 : objetivo.y
    e.x = suavizar(e.x, tx, dt)
    e.y = suavizar(e.y, ty, dt)
    e.salida = suavizar(e.salida, salida.current, dt, 8)

    const miraY = THREE.MathUtils.clamp(e.y + e.salida * 0.9, -1.2, 1.4)
    ojo.rotation.set(miraY * TILT_MAX, e.x * PAN_MAX, 0)
    scene.rotation.set(miraY * TILT_MAX * PARALAJE + e.salida * 0.22, e.x * PAN_MAX * PARALAJE, 0)

    /* ---- diafragma ---- */
    const c = captura.current
    const p = c == null ? null : (ahora - c) / DURACION_CAPTURA
    let objetivoApertura
    let k = 5
    if (p != null && p < 0.28) {
      objetivoApertura = 1
      k = 26 // el obturador cierra de golpe
    } else if (atento) {
      objetivoApertura = 0
    } else if (activo) {
      objetivoApertura = 0.04 + 0.04 * Math.sin(t * 0.9) // respira, casi redondo como el isotipo
    } else {
      objetivoApertura = 0.02
    }
    if (p != null && p >= 1.4) captura.current = null
    e.apertura = suavizar(e.apertura, objetivoApertura, dt, k)
    const angulo = THREE.MathUtils.degToRad(ANGULO_ABIERTO + (ANGULO_CERRADO - ANGULO_ABIERTO) * e.apertura)
    for (const h of hojas) h.rotation.set(0, 0, -angulo)

    /* ---- destello de la captura: el rojo de adentro sube y baja ---- */
    const destello = p != null && p >= 0.28 ? Math.max(0, 1 - (p - 0.28) / 1.1) : 0
    if (fondo?.material) fondo.material.emissiveIntensity = partes.fondoBase * (1 + 2.2 * destello)
    if (brillo?.material) brillo.material.emissiveIntensity = partes.brilloBase * (1 + 0.8 * destello)

    /* ---- fragmentos: flotan apenas y se alejan al salir del inicio ---- */
    fragmentos.forEach((f, i) => {
      const base = baseFragmentos[i]
      const flota = activo ? Math.sin(t * 0.8 + i * 1.3) * 0.012 * (i + 1) : 0
      f.position.set(base.x + e.salida * 0.35 * (i + 1) + flota, base.y + flota * 0.6, base.z)
    })

    /* ---- reflejo que recorre el aluminio ---- */
    const luz = reflejoRef.current
    if (luz) {
      const fase = activo ? (t % PERIODO_REFLEJO) / DURACION_REFLEJO : 2
      if (fase <= 1) {
        luz.position.set(-3 + 6 * fase, 2.2 - 1.2 * fase, 2.2)
        luz.intensity = 1.6 * Math.sin(Math.PI * fase)
      } else {
        luz.intensity = 0
      }
    }

    /* ---- render bajo demanda ---- */
    const cambio = Math.abs(e.x + e.y + e.apertura + e.salida - anterior) > EPSILON
    if (activo) {
      /* En reposo alcanza con la mitad de los cuadros: ahorra batería */
      e.salto = (e.salto + 1) % 2
      if (!enReposo || e.salto === 0 || p != null) invalidate()
    } else if (cambio || p != null) {
      invalidate()
    }
  })

  return <primitive object={scene} position={[DESPLAZAMIENTO_X, 0, 0]} />
}

useGLTF.preload(MODEL_URL, DRACO_PATH)

/* Si el GLB no llega: un lente plano con los mismos colores, para que el inicio no quede vacío */
function LenteProxy({ onListo }) {
  const { invalidate } = useThree()
  useEffect(() => {
    invalidate()
    onListo?.()
  }, [invalidate, onListo])
  return (
    <group position={[DESPLAZAMIENTO_X, 0, 0]}>
      <mesh rotation={[0, 0, Math.PI / 4]}>
        <torusGeometry args={[0.86, 0.05, 8, 4]} />
        <meshStandardMaterial color="#9a9a9e" metalness={1} roughness={0.35} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.51, 0.06, 16, 64]} />
        <meshStandardMaterial color="#0b0b0d" roughness={0.45} />
      </mesh>
      <mesh>
        <circleGeometry args={[0.36, 64]} />
        <meshStandardMaterial color="#D61922" emissive="#D61922" emissiveIntensity={0.6} />
      </mesh>
    </group>
  )
}

class LimiteModelo extends Component {
  constructor(props) {
    super(props)
    this.state = { fallo: false }
  }
  static getDerivedStateFromError() {
    return { fallo: true }
  }
  componentDidCatch(error) {
    if (import.meta.env.DEV) console.warn('[LenteRedvision] No se pudo cargar', MODEL_URL, error)
  }
  render() {
    return this.state.fallo ? this.props.fallback : this.props.children
  }
}

function Cargando() {
  const { progress } = useProgress()
  return (
    <Html center>
      <p className="whitespace-nowrap font-display text-[11px] uppercase tracking-[0.24em] text-rv-red">
        Enfocando {Math.round(progress)}%
      </p>
    </Html>
  )
}

/* =========================================================================
 * LIENZO DEL HERO
 * ====================================================================== */
export default function LenteRedvision({ className = '', atento = false, onControles, onListo }) {
  const contenedorRef = useRef(null)
  const inicioToque = useRef(null)
  const captura = useRef(null)
  const salida = useRef(0)
  const reflejoRef = useRef(null)
  const [enPantalla, setEnPantalla] = useState(false)
  const [sinMovimiento, setSinMovimiento] = useState(false)
  const [hayCursor, setHayCursor] = useState(true)

  useEffect(() => {
    const mm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mh = window.matchMedia('(hover: hover) and (pointer: fine)')
    setSinMovimiento(mm.matches)
    setHayCursor(mh.matches)
    const onMM = (e) => setSinMovimiento(e.matches)
    const onMH = (e) => setHayCursor(e.matches)
    mm.addEventListener('change', onMM)
    mh.addEventListener('change', onMH)
    return () => {
      mm.removeEventListener('change', onMM)
      mh.removeEventListener('change', onMH)
    }
  }, [])

  useEffect(() => {
    const node = contenedorRef.current
    if (!node) return undefined
    const observer = new IntersectionObserver(([entry]) => setEnPantalla(entry.isIntersecting), { rootMargin: '150px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const activo = !sinMovimiento && enPantalla
  const controles = useControlesLente({ hayCursor, habilitado: activo })

  useEffect(() => {
    onControles?.(controles)
  }, [onControles, controles])

  /* Scroll: cuánto del lienzo ya salió por arriba (0 a 1) */
  useEffect(() => {
    if (!activo) return undefined
    const onScroll = () => {
      const r = contenedorRef.current?.getBoundingClientRect()
      if (!r) return
      salida.current = THREE.MathUtils.clamp(-r.top / Math.max(r.height, 1), 0, 1)
      controles.notificar.current?.()
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [activo, controles])

  /* «Ver productos» abre el diafragma: pedir un cuadro al cambiar */
  useEffect(() => {
    controles.notificar.current?.()
  }, [atento, controles])

  const disparar = useCallback(
    (event) => {
      const inicio = inicioToque.current
      inicioToque.current = null
      if (inicio && Math.hypot(event.clientX - inicio.x, event.clientY - inicio.y) > UMBRAL_TOQUE) return
      if (sinMovimiento) return
      captura.current = performance.now() / 1000
      controles.notificar.current?.()
    },
    [controles, sinMovimiento]
  )

  /* `rv-robot` devuelve el gesto vertical al navegador (ver src/index.css) */
  return (
    <div
      ref={contenedorRef}
      className={`rv-robot ${className}`}
      onPointerDown={(e) => {
        inicioToque.current = { x: e.clientX, y: e.clientY }
      }}
      onClick={disparar}
    >
      <Canvas
        frameloop={enPantalla ? 'demand' : 'never'}
        dpr={[1, hayCursor ? 2 : 1.6]}
        camera={{ position: [0, 0, 6], fov: 30, near: 0.1, far: 50 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          /* Khronos PBR Neutral: deja el rojo #D61922 en marca (ACES lo desatura) */
          gl.toneMapping = THREE.NeutralToneMapping
          gl.toneMappingExposure = 1
          gl.outputColorSpace = THREE.SRGBColorSpace
        }}
        aria-label="El lente de REDVISION: sigue al visitante y se cierra como un obturador al tocarlo."
      >
        <Camara />
        <Estudio />
        {/* Los reflejos los da el estudio; las luces directas solo modelan volumen.
            Más fuertes lavan el aluminio rugoso a blanco. */}
        <directionalLight position={[-2.5, 3, 4]} intensity={0.7} />
        <directionalLight position={[3, -1, 2.5]} intensity={0.25} />
        <directionalLight ref={reflejoRef} position={[-3, 2.2, 2.2]} intensity={0} />
        <LimiteModelo fallback={<LenteProxy onListo={onListo} />}>
          <Suspense fallback={<Cargando />}>
            <ModeloLente
              controles={controles}
              activo={activo}
              atento={atento}
              salida={salida}
              captura={captura}
              reflejoRef={reflejoRef}
              onListo={onListo}
            />
          </Suspense>
        </LimiteModelo>
      </Canvas>
    </div>
  )
}
