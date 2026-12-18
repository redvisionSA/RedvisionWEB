import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTienda } from '../tienda/TiendaContext.jsx'
import LineaCarrito from '../tienda/LineaCarrito.jsx'
import { Aviso, Campo, GlifoOsd, Migas, ResumenIva } from '../tienda/piezas.jsx'
import { formatoPrecio } from '../tienda/formato.js'
import { enlaceWhatsapp, mensajePedido } from '../tienda/whatsapp.js'
import { IconoCheck, IconoEscudo, IconoWhatsapp } from '../tienda/Iconos.jsx'
import EMPRESA from '../datos/empresa.js'
import { registrarEvento } from '../tienda/popularidad.js'
import Pagina, { usePagina } from './Pagina.jsx'
import { useCuenta } from '../cuenta/CuentaContext.jsx'
import { tokenVigente } from '../cuenta/sesion.js'
import { esCuentaDePrueba } from '../cuenta/AvisoPrueba.jsx'

/**
 * Carrito y cierre del pedido.
 *
 * Fase 1 (decision de la empresa): no se cobra en linea. El pedido llega a
 * ventas por correo (api/pedido.js) y el visitante lo confirma tambien por
 * WhatsApp. El navegador solo manda ids y cantidades: los precios los
 * resuelve el servidor contra el catalogo del ERP.
 */

const PASOS = ['Carrito', 'Datos', 'Confirmación']

const PERFILES = [
  { id: 'consumidor', label: 'Consumidor final' },
  { id: 'instalador', label: 'Instalador / integrador' },
  { id: 'empresa', label: 'Empresa' },
]

const PAGOS = [
  { id: 'transferencia', label: 'Transferencia bancaria' },
  { id: 'efectivo', label: 'Efectivo en el local' },
  { id: 'mercadopago', label: 'Mercado Pago (link de pago)' },
]

const PROVINCIAS = [
  'Ciudad Autónoma de Buenos Aires', 'Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes',
  'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro',
  'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function Pasos({ actual }) {
  return (
    <ol className="mb-6 flex items-center gap-2 px-1" aria-label="Pasos del pedido">
      {PASOS.map((p, i) => (
        <li key={p} className="flex items-center gap-2">
          <span
            className={`num inline-flex h-7 w-7 items-center justify-center rounded-[2px] font-osd text-xs font-medium ${
              i < actual ? 'bg-black text-white dark:bg-white dark:text-black' : i === actual ? 'bg-rv-red text-white' : 'text-black/65 dark:text-white/70'
            }`}
            style={i > actual ? { border: '1px solid rgba(127,127,127,0.35)' } : undefined}
            aria-current={i === actual ? 'step' : undefined}
          >
            {i < actual ? <IconoCheck className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span className={`font-display text-xs font-semibold uppercase tracking-wide ${i === actual ? 'text-black dark:text-white' : 'rv-muted hidden sm:inline'}`}>{p}</span>
          {i < PASOS.length - 1 && <span className="mx-0.5 h-px w-4 bg-black/20 dark:bg-white/25 sm:mx-1 sm:w-10" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  )
}

function Confirmacion({ pedido }) {
  /* Pedido de prueba (cuenta de prueba del ERP): no llegó a Ventas, así que no
     se ofrece confirmarlo por WhatsApp */
  if (pedido.prueba) {
    return (
      <Pagina>
        <Pasos actual={2} />
        <div className="rv-solido mx-auto max-w-2xl p-6 text-center sm:p-10">
          <span className="rv-lectura rv-lectura--grande mx-auto mb-5">
            <span className="rv-rec" aria-hidden="true" />
            Pedido de prueba
          </span>
          <h1 className="text-onglass font-display text-2xl font-bold sm:text-3xl">Pedido de prueba</h1>
          <p className="mt-2 font-display text-lg font-semibold text-black dark:text-white">
            N.º <span className="num">{pedido.numero}</span>
          </p>
          <p className="rv-muted mx-auto mt-3 max-w-md text-sm leading-relaxed">
            Se registró con una cuenta de prueba: no llega a Ventas ni genera ningún compromiso.
          </p>
          {pedido.total !== null && (
            <p className="mt-4 text-sm text-black/80 dark:text-white/85">
              Total estimado: <strong className="num font-display text-lg">{formatoPrecio(pedido.total, pedido.moneda)}</strong> con IVA
            </p>
          )}
          <div className="mt-6 flex justify-center">
            <Link to="/productos" className="rv-btn-primary">
              Seguir comprando
            </Link>
          </div>
        </div>
      </Pagina>
    )
  }
  return (
    <Pagina>
      <Pasos actual={2} />
      <div className="rv-solido mx-auto max-w-2xl p-6 text-center sm:p-10">
        <span className="rv-lectura rv-lectura--grande mx-auto mb-5">
          <GlifoOsd forma="lleno" className="h-3 w-3" />
          Pedido recibido
        </span>
        <h1 className="text-onglass font-display text-2xl font-bold sm:text-3xl">Recibimos su pedido</h1>
        <p className="mt-2 font-display text-lg font-semibold text-black dark:text-white">
          N.º <span className="num">{pedido.numero}</span>
        </p>
        <p className="rv-muted mx-auto mt-3 max-w-md text-sm leading-relaxed">
          Un asesor confirma stock, precio final y costo de envío, y le envía los datos de pago. No se realizó ningún cobro.
          Para agilizarlo, confirme el pedido por WhatsApp.
        </p>
        {pedido.total !== null && (
          <p className="mt-4 text-sm text-black/80 dark:text-white/85">
            Total estimado: <strong className="num font-display text-lg">{formatoPrecio(pedido.total, pedido.moneda)}</strong> con IVA
          </p>
        )}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <a href={enlaceWhatsapp(pedido.mensaje)} target="_blank" rel="noopener noreferrer" className="rv-btn-primary">
            <IconoWhatsapp className="h-4 w-4" />
            Confirmar por WhatsApp
          </a>
          <Link to="/productos" className="rv-btn-glass">
            Seguir comprando
          </Link>
        </div>
      </div>
    </Pagina>
  )
}

export default function Carrito() {
  usePagina({ titulo: 'Carrito' })
  const { lineas, resumen, vaciar, catalogo } = useTienda()
  const { cuenta, canal } = useCuenta()
  const [entrega, setEntrega] = useState('retiro')
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')
  const [pedido, setPedido] = useState(null)
  const [mensajeRespaldo, setMensajeRespaldo] = useState('')

  if (pedido) return <Confirmacion pedido={pedido} />

  const validas = lineas.filter((l) => l.producto)
  const prueba = esCuentaDePrueba(cuenta)
  /* Datos de la cuenta precargados (se pueden corregir): nombre, correo y el
     documento como CUIT. La clave remonta los campos si cambia la sesión. */
  const precarga = {
    nombre: cuenta?.name || '',
    email: cuenta?.email || '',
    cuit: /^\d{7,11}$/.test(String(cuenta?.username || '')) ? cuenta.username : '',
  }
  const claveDatos = cuenta ? cuenta.loginName || cuenta.username || cuenta.email || 'cuenta' : 'anonimo'

  async function onSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const d = Object.fromEntries(new FormData(form).entries())
    const e = {}
    if (!String(d.nombre || '').trim()) e.nombre = 'Indique nombre y apellido.'
    if (!String(d.telefono || '').trim()) e.telefono = 'Indique un teléfono o WhatsApp.'
    if (!EMAIL_RE.test(String(d.email || '').trim())) e.email = 'Verifique el correo (ejemplo: nombre@dominio.com).'
    if (entrega === 'envio') {
      ;['direccion', 'localidad', 'provincia', 'cp'].forEach((k) => {
        if (!String(d[k] || '').trim()) e[k] = 'Dato necesario para cotizar el envío.'
      })
    }
    setErrores(e)
    if (Object.keys(e).length) {
      form.querySelector(`[name="${Object.keys(e)[0]}"]`)?.focus()
      return
    }

    const cliente = {
      nombre: d.nombre,
      telefono: d.telefono,
      email: d.email,
      perfil: d.perfil,
      cuit: d.cuit,
      pago: d.pago,
      entrega,
      direccion: d.direccion,
      localidad: d.localidad,
      provincia: d.provincia,
      cp: d.cp,
      comentarios: d.comentarios,
    }
    const textoEntrega =
      entrega === 'envio' ? `Envío a ${d.direccion}, ${d.localidad}, ${d.provincia} (${d.cp})` : 'Retiro en el local'
    const respaldo = mensajePedido({ lineas: validas, cliente: { nombre: d.nombre, entrega: textoEntrega }, lista: canal?.etiqueta, moneda: resumen.moneda })

    registrarEvento('pedido', validas.map((l) => l.id))
    setErrorEnvio('')
    setMensajeRespaldo('')
    setEnviando(true)
    try {
      /* Con sesion, el servidor lee en el ERP los precios de la lista del
         cliente con su token: el navegador sigue sin mandar precios */
      const token = cuenta ? await tokenVigente() : null
      const respuesta = await fetch('/api/pedido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ cliente, items: validas.map((l) => ({ id: l.id, cantidad: l.cantidad })), _hp: d._hp, ...(prueba ? { prueba: true } : {}) }),
      })
      const r = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok || !r.ok) throw new Error(r.error || 'No se pudo registrar el pedido.')
      setPedido({
        prueba: r.prueba === true,
        numero: r.numero,
        /* Importe y moneda del servidor (api/pedido.js), nunca los de esta pantalla */
        moneda: r.moneda === 'USD' ? 'USD' : 'ARS',
        total: typeof r.total === 'number' ? r.total : null,
        mensaje: mensajePedido({
          numero: r.numero,
          lineas: validas,
          cliente: { nombre: d.nombre, entrega: textoEntrega },
          lista: canal?.etiqueta,
          moneda: resumen.moneda,
        }),
      })
      vaciar()
      window.scrollTo({ top: 0 })
    } catch (error) {
      setErrorEnvio(error.message || 'No se pudo registrar el pedido.')
      /* Un pedido de prueba nunca se ofrece mandar a Ventas por WhatsApp */
      if (!prueba) setMensajeRespaldo(respaldo)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Pagina>
      <Migas items={[{ label: 'Inicio', to: '/' }, { label: 'Carrito' }]} />
      <Pasos actual={validas.length ? 1 : 0} />

      {lineas.length === 0 ? (
        <div className="rv-solido mx-auto max-w-xl p-8 text-center">
          <h1 className="text-onglass font-display text-2xl font-bold">Su carrito está vacío</h1>
          <p className="rv-muted mt-2 text-sm">Busque por producto, código o marca, o recorra las líneas del catálogo.</p>
          <Link to="/productos" className="rv-btn-primary mt-5">
            Ver productos
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6">
          <div className="flex flex-col gap-5">
            <div className="rv-solido p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h1 className="text-onglass font-display text-xl font-bold sm:text-2xl">Su pedido</h1>
                <button type="button" onClick={vaciar} className="rv-link text-xs font-semibold uppercase tracking-wide">
                  Vaciar carrito
                </button>
              </div>
              {catalogo.estado === 'cargando' ? (
                <p className="rv-muted py-6 text-sm">Actualizando precios…</p>
              ) : (
                <ul className="divide-y divide-black/10 dark:divide-white/10">
                  {lineas.map((l) => (
                    <LineaCarrito key={l.id} linea={l} />
                  ))}
                </ul>
              )}
            </div>

            <div className="rv-solido p-5 sm:p-6" key={claveDatos}>
              <h2 className="text-onglass mb-1 font-display text-lg font-bold">Sus datos</h2>
              <p className="rv-muted mb-4 text-xs">
                {cuenta ? (
                  'Completamos con los datos de su cuenta. Puede corregirlos para este pedido.'
                ) : (
                  <>
                    ¿Tiene cuenta?{' '}
                    <Link to="/cuenta/ingresar?volver=/carrito" className="rv-link font-semibold">
                      Ingrese
                    </Link>{' '}
                    y completamos sus datos y los precios de su lista.
                  </>
                )}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo id="nombre" label="Nombre y apellido *" error={errores.nombre}>
                  <input id="nombre" name="nombre" autoComplete="name" defaultValue={precarga.nombre} className="rv-field text-base" aria-invalid={!!errores.nombre} />
                </Campo>
                <Campo id="telefono" label="Teléfono / WhatsApp *" error={errores.telefono}>
                  <input id="telefono" name="telefono" type="tel" autoComplete="tel" inputMode="tel" className="rv-field text-base" aria-invalid={!!errores.telefono} />
                </Campo>
                <Campo id="email" label="Correo electrónico *" error={errores.email}>
                  <input id="email" name="email" type="email" autoComplete="email" inputMode="email" defaultValue={precarga.email} className="rv-field text-base" aria-invalid={!!errores.email} />
                </Campo>
                <Campo id="perfil" label="Compra como">
                  <select id="perfil" name="perfil" className="rv-field cursor-pointer text-base" defaultValue="consumidor">
                    {PERFILES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo id="cuit" label="CUIT (opcional, para factura A)">
                  <input id="cuit" name="cuit" inputMode="numeric" defaultValue={precarga.cuit} className="rv-field text-base" placeholder="30-12345678-9" />
                </Campo>
                <Campo id="pago" label="Medio de pago preferido">
                  <select id="pago" name="pago" className="rv-field cursor-pointer text-base" defaultValue="transferencia">
                    {PAGOS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>

              <fieldset className="mt-6">
                <legend className="mb-2 text-xs font-semibold text-black/80 dark:text-white/85">Entrega</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { id: 'retiro', titulo: 'Retiro en el local', texto: `${EMPRESA.direccion.calle}, CABA. Le avisamos cuando está listo.` },
                    { id: 'envio', titulo: 'Envío a domicilio', texto: 'Todo el país. El costo se cotiza al confirmar.' },
                  ].map((op) => (
                    <label
                      key={op.id}
                      className={`rv-sutil flex cursor-pointer items-start gap-3 rounded-xl p-4 transition-colors ${entrega === op.id ? '!border-rv-red ring-1 ring-rv-red' : ''}`}
                    >
                      <input
                        type="radio"
                        name="entrega"
                        value={op.id}
                        checked={entrega === op.id}
                        onChange={() => setEntrega(op.id)}
                        className="mt-1 h-4 w-4 accent-[#D61922]"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-black dark:text-white">{op.titulo}</span>
                        <span className="rv-muted block text-xs">{op.texto}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {entrega === 'envio' && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Campo id="direccion" label="Calle y número *" error={errores.direccion} className="sm:col-span-2">
                    <input id="direccion" name="direccion" autoComplete="street-address" className="rv-field text-base" />
                  </Campo>
                  <Campo id="localidad" label="Localidad *" error={errores.localidad}>
                    <input id="localidad" name="localidad" autoComplete="address-level2" className="rv-field text-base" />
                  </Campo>
                  <Campo id="cp" label="Código postal *" error={errores.cp}>
                    <input id="cp" name="cp" autoComplete="postal-code" className="rv-field text-base" />
                  </Campo>
                  <Campo id="provincia" label="Provincia *" error={errores.provincia} className="sm:col-span-2">
                    <select id="provincia" name="provincia" className="rv-field cursor-pointer text-base" defaultValue="">
                      <option value="" disabled>
                        Seleccione
                      </option>
                      {PROVINCIAS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </Campo>
                </div>
              )}

              <Campo id="comentarios" label="Comentarios (opcional)" className="mt-4">
                <textarea id="comentarios" name="comentarios" rows={3} className="rv-field text-base" placeholder="Horario de entrega, datos del proyecto, consultas técnicas…" />
              </Campo>

              {/* Honeypot: invisible para personas */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="_hp">No completar</label>
                <input id="_hp" name="_hp" tabIndex={-1} autoComplete="off" />
              </div>
            </div>
          </div>

          <div className="lg:sticky lg:top-[110px] lg:self-start">
            <div className="rv-solido p-5 sm:p-6">
              <h2 className="text-onglass font-display text-lg font-bold">Resumen</h2>
              {/* Subtotal sin IVA, IVA y total con IVA (lo que se paga), sumados de los valores del ERP */}
              <div className="mt-4">
                <ResumenIva
                  resumen={resumen}
                  grande
                  productos={`${resumen.unidades} ${resumen.unidades === 1 ? 'unidad' : 'unidades'}`}
                  etiquetaTotal="Total estimado con IVA"
                  filas={
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="rv-muted">Envío</dt>
                      <dd className="text-black dark:text-white">{entrega === 'retiro' ? 'Sin cargo (retiro)' : 'A cotizar'}</dd>
                    </div>
                  }
                />
              </div>
              <p className="rv-muted mt-1 text-xs">
                {canal ? `Precios de su lista ${canal.etiqueta}. ` : ''}
                {resumen.subtotalSinIva === null ? 'IVA incluido.' : 'Es lo que se paga: incluye el IVA de cada producto.'}
                {resumen.moneda === 'USD'
                  ? catalogo.datos.cotizacion
                    ? ` En dólares; en pesos, al cambio del día (hoy U$D 1 = ${formatoPrecio(catalogo.datos.cotizacion, 'ARS')}).`
                    : ' En dólares; en pesos, al cambio del día.'
                  : ''}
                {resumen.hayAConfirmar ? ' Incluye productos con precio a confirmar.' : ''}
              </p>

              {errorEnvio && (
                <Aviso
                  tono="error"
                  lectura="Pedido · no enviado"
                  className="mt-4"
                  titulo={errorEnvio}
                  acciones={
                    mensajeRespaldo && (
                      <a href={enlaceWhatsapp(mensajeRespaldo)} target="_blank" rel="noopener noreferrer" className="rv-btn-primary w-full">
                        <IconoWhatsapp className="h-4 w-4" />
                        Enviar el pedido por WhatsApp
                      </a>
                    )
                  }
                >
                  {mensajeRespaldo && <p>El detalle quedó guardado en el carrito. Puede enviarlo ahora por WhatsApp.</p>}
                </Aviso>
              )}

              {prueba && (
                <Aviso tono="atencion" lectura="Cuenta de prueba" className="mt-4" titulo="Este pedido no llega a Ventas.">
                  <p>Se registra como pedido de prueba.</p>
                </Aviso>
              )}
              <button type="submit" disabled={enviando || validas.length === 0} className="rv-btn-primary mt-5 w-full" aria-busy={enviando || undefined}>
                {enviando ? 'Enviando pedido…' : prueba ? 'Confirmar pedido de prueba' : 'Confirmar pedido'}
              </button>
              <p className="rv-muted mt-3 flex items-start gap-2 text-xs leading-relaxed">
                <IconoEscudo className="mt-0.5 h-4 w-4 shrink-0" />
                No se cobra nada ahora. Un asesor confirma stock, precio y envío y le envía los datos de pago.
              </p>
            </div>
          </div>
        </form>
      )}
    </Pagina>
  )
}
