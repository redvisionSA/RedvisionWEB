import { Link } from 'react-router-dom'
import { ALCANCE_IARED, AvisoRespaldo, BloqueIaredEnVivo, BotonIared, MarcaIared, PolvoIared, ServiciosIared, useFuenteIared } from '../components/Iared.jsx'
import { useIaredEnVivo } from '../datos/iaredEnVivo.js'
import IARED from '../datos/iared.js'
import { Migas } from '../tienda/piezas.jsx'
import Pagina, { usePagina } from './Pagina.jsx'

/**
 * /iared: pagina que deriva los proyectos a IARED. REDVISION no ofrece
 * proyectos ni puesta en marcha; aca se explica que resuelve IARED y se
 * deriva al interesado. Sin cifras, clientes ni plazos (no hay datos todavia).
 * /proyectos redirige aca (App.jsx).
 *
 * El contenido va en superficies `.iared-zona` (negro y oro, tipografias y logo
 * del manual de IARED, sin el rojo de REDVISION); la barra, el video y el pie
 * siguen siendo de la tienda.
 */

/* Por que confiar: solo lo que es cierto por como se organizan las marcas */
const CONFIANZA = [
  {
    titulo: 'Dedicada a proyectos',
    texto: 'Es su actividad, no un complemento de una venta: relevamiento, ingeniería y puesta en marcha son lo que hace.',
  },
  {
    titulo: 'Un único interlocutor',
    texto: 'IARED lo acompaña desde la primera visita hasta que el sistema queda en funcionamiento.',
  },
  {
    titulo: 'Recomendada por REDVISION',
    texto: 'Es a quien REDVISION deriva los proyectos de sus clientes.',
  },
]

const PASOS = [
  { n: '01', titulo: 'Cuéntenos qué necesita', texto: 'El lugar, lo que desea cubrir y cualquier dato con el que ya cuente.' },
  { n: '02', titulo: 'IARED lo contacta', texto: 'Para comprender el caso y coordinar el relevamiento.' },
  { n: '03', titulo: 'Acuerdo directo con IARED', texto: 'Relevamiento, propuesta y condiciones se acuerdan directamente con IARED.' },
]

export default function Iared() {
  useFuenteIared()
  // 18/12: con la API de IARED en línea, «Qué resuelve» es el bloque que publica IARED.
  const enVivo = useIaredEnVivo()
  usePagina({
    titulo: 'Proyectos de seguridad electrónica con IARED',
    descripcion: `IARED, ${IARED.eslogan}: relevamiento, ingeniería, integración y puesta en marcha de proyectos de seguridad electrónica. REDVISION lo deriva.`,
  })

  return (
    <Pagina>
      <Migas items={[{ label: 'Inicio', to: '/' }, { label: 'Proyectos' }]} />

      <div className="iared-zona flex flex-col gap-4">
        <section aria-labelledby="titulo-pagina-iared" className="iared-fondo iared-linea iared-panel">
          <div className="iared-portada">
            <div>
              <MarcaIared grande />
              <h1 id="titulo-pagina-iared" className="iared-h1">
                Proyectos de seguridad electrónica, <span className="iared-oro">con IARED</span>
              </h1>
              <p className="iared-bajada">
                REDVISION comercializa equipamiento. Si lo que usted necesita es un proyecto completo, desde el relevamiento hasta la puesta en
                marcha, lo derivamos a <strong className="iared-fuerte">IARED</strong>, que se dedica a proyectos e integración con inteligencia
                aplicada a la red.
              </p>
              <div className="iared-acciones">
                <BotonIared />
                <Link to="/productos" className="iared-cta-sec">
                  Solo necesito equipos
                </Link>
              </div>
              <AvisoRespaldo />
            </div>
            <PolvoIared />
          </div>
        </section>

        {enVivo ? (
          <BloqueIaredEnVivo />
        ) : (
          <section aria-labelledby="titulo-alcance" className="iared-fondo iared-panel">
            <div className="iared-encabezado">
              <p className="iared-etiqueta">Qué resuelve</p>
              <h2 id="titulo-alcance" className="iared-h2">
                Todo lo que va más allá de adquirir el equipo
              </h2>
            </div>
            <ServiciosIared alcance={ALCANCE_IARED} />
          </section>
        )}

        <section aria-labelledby="titulo-confianza" className="iared-marfil iared-panel">
          <div className="iared-dos">
            <div>
              <p className="iared-etiqueta">Por qué IARED</p>
              <h2 id="titulo-confianza" className="iared-h2">
                Un proyecto requiere a alguien dedicado solo a eso
              </h2>
              <p className="iared-bajada">
                Separar la comercialización de los proyectos deja a cada uno en su especialidad.
              </p>
            </div>
            <ul className="iared-motivos">
              {CONFIANZA.map((c) => (
                <li key={c.titulo}>
                  <span className="iared-tilde" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l5 5 9-10" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="iared-h3">{c.titulo}</h3>
                    <p className="iared-suave">{c.texto}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="titulo-pasos" className="iared-panel iared-negro iared-cinta">
          <div className="iared-encabezado">
            <p className="iared-etiqueta">Cómo es el contacto</p>
            <h2 id="titulo-pasos" className="iared-h2">
              Tres pasos
            </h2>
          </div>
          <ol className="iared-grilla iared-grilla--3 iared-pasos">
            {PASOS.map((p) => (
              <li key={p.n}>
                <span className="iared-paso" aria-hidden="true">
                  {p.n}
                </span>
                <h3 className="iared-h3">{p.titulo}</h3>
                <p className="iared-suave">{p.texto}</p>
              </li>
            ))}
          </ol>
          <div className="iared-cierre">
            <p>¿Desea que IARED evalúe su proyecto?</p>
            <BotonIared />
          </div>
        </section>
      </div>
    </Pagina>
  )
}
