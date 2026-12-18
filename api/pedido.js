/**
 * api/pedido.js
 * -----------------------------------------------------------------------
 * Recibe el pedido del carrito (src/paginas/Carrito.jsx) y lo envia a ventas
 * por correo (Resend). Fase 1: no hay cobro en linea; un asesor confirma
 * stock, precio y envio.
 *
 * REGLA: el navegador nunca manda precios. Solo ids y cantidades. Los
 * precios se leen aca, del mismo endpoint del ERP que alimenta la tienda.
 * Si el catalogo no responde, el pedido igual se registra con "precio a
 * confirmar": no se pierde una venta por una caida momentanea.
 *
 * MONEDA (02/12/2026): todo lo que no es MercadoLibre se vende en dolares + IVA
 * al cambio del dia. Si el catalogo del ERP trae `usdSell`/`priceUsd`, el
 * pedido se valoriza en U$D (`priceUsd` con IVA, `netPriceUsd` sin IVA, tambien
 * los de la lista del cliente con sesion) y el correo lleva el dolar del dia
 * como referencia. Un ERP viejo, sin esos campos: en pesos, como antes. Misma
 * regla que src/tienda/catalogo.js (monedaDe): nunca se mezclan monedas.
 *
 * Corre en Cloudflare Pages (functions/api/pedido.js la adapta; produccion)
 * y en Vercel. Las variables se leen en cada pedido: en Cloudflare llegan en
 * `req.env`, en Vercel en `process.env`.
 *
 * Cliente con sesion en la tienda (Mayorista, Distribuidor): el navegador
 * manda su accessToken en `Authorization` y aca se leen del ERP sus datos
 * (GET me) y los precios de su lista (GET me/prices), con ese token. Asi el
 * pedido lleva el mismo precio que vio la persona sin que el navegador mande
 * precios. Si el ERP no confirma la sesion, se usan los publicos y el correo
 * lo avisa.
 *
 * Variables de entorno:
 *   RESEND_API_KEY           obligatoria (la misma del formulario de contacto)
 *   RESEND_FROM              opcional; con dominio verificado tambien se envia
 *                            copia al cliente
 *   PEDIDOS_EMAIL_DESTINO    opcional; si falta, CONTACTO_EMAIL_DESTINO o la casilla de ventas
 *   CATALOGO_URL             endpoint del ERP (si falta, VITE_CATALOGO_URL y despues el de produccion)
 *   CUENTAS_URL              base de las cuentas de la tienda en el ERP (si falta, VITE_CUENTAS_URL y
 *                            despues el de produccion)
 *   PEDIDOS_PRUEBA_EMAIL_DESTINO  opcional; unica casilla que recibe los pedidos de prueba
 *
 * PEDIDOS DE PRUEBA (cuentas de prueba del ERP, `account.test`): si el cuerpo
 * trae `prueba: true` o la cuenta leida del ERP (GET me) trae `test: true`, el
 * pedido NO llega a ventas ni al cliente. Con PEDIDOS_PRUEBA_EMAIL_DESTINO va
 * solo ahi, con asunto «[PRUEBA] …»; sin ella no se manda nada. Responde
 * `{ ok, prueba: true, numero: 'PRUEBA-…' }` y no necesita RESEND_API_KEY.
 * La marca del navegador solo puede volver un pedido real en prueba, nunca al
 * reves: una cuenta de prueba del ERP es prueba aunque el cuerpo no lo diga.
 */

function configuracion(req) {
  const env = req?.env || globalThis.process?.env || {}
  return {
    apiKey: env.RESEND_API_KEY,
    destinoPrueba: env.PEDIDOS_PRUEBA_EMAIL_DESTINO || '',
    destinatario: env.PEDIDOS_EMAIL_DESTINO || env.CONTACTO_EMAIL_DESTINO || 'ecommerce2.redvision@gmail.com',
    remitente: env.RESEND_FROM || 'REDVISION Web <onboarding@resend.dev>',
    dominioVerificado: Boolean(env.RESEND_FROM),
    // El mismo endpoint publico que usa la tienda (src/tienda/catalogo.js): sin variable, el de produccion.
    catalogoUrl: env.CATALOGO_URL || env.VITE_CATALOGO_URL || 'https://api-erp.redvision.com.ar/storefront/catalog',
    // La misma base que usa la tienda (src/cuenta/api.js)
    cuentasUrl: (env.CUENTAS_URL || env.VITE_CUENTAS_URL || 'https://api-erp.redvision.com.ar/shop/redvision').replace(/\/+$/, ''),
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_ITEMS = 60
const MAX_CANTIDAD = 99

const PERFILES = { consumidor: 'Consumidor final', instalador: 'Instalador / integrador', empresa: 'Empresa' }
const PAGOS = { transferencia: 'Transferencia bancaria', efectivo: 'Efectivo en el local', mercadopago: 'Mercado Pago (link de pago)' }

function escaparHtml(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function texto(valor, max = 300) {
  return String(valor ?? '').trim().slice(0, max)
}

/* Precio del ERP (string decimal) a centavos enteros: sin errores de coma flotante */
function aCentavos(precio) {
  if (precio === null || precio === undefined) return null
  const m = String(precio).trim().match(/^(\d+)(?:\.(\d{1,4}))?$/)
  if (!m) return null
  const decimales = (m[2] || '').padEnd(2, '0')
  const centavos = Number(m[1]) * 100 + Number(decimales.slice(0, 2)) + (Number(decimales[2] || 0) >= 5 ? 1 : 0)
  return centavos > 0 ? centavos : null
}

const ARS = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' })
const USD = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function formatoCentavos(c, moneda = 'ARS') {
  return moneda === 'USD' ? `U$D ${USD.format(c / 100)}` : ARS.format(c / 100)
}

/* Misma regla que la tienda (src/tienda/catalogo.js): la moneda es la del catalogo entero */
function monedaDe(json) {
  if (json && json.usdSell !== undefined) return 'USD'
  return [...(json?.products || []), ...(json?.combos || [])].some((p) => p && p.priceUsd !== undefined) ? 'USD' : 'ARS'
}

/* Campos del ERP de cada moneda: [con IVA, sin IVA] */
const CAMPOS = { USD: ['priceUsd', 'netPriceUsd'], ARS: ['price', 'netPrice'] }

/* Dolar vendedor del dia que informa el ERP ("1450.5"), solo de referencia */
function cotizacionDe(valor) {
  if (valor === null || valor === undefined || valor === '') return null
  const n = Number(valor)
  return Number.isFinite(n) && n > 0 ? n : null
}

function numeroPedido(prefijo = 'RV-W') {
  const ahora = new Date()
  const ar = new Date(ahora.toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }))
  const fecha = `${String(ar.getFullYear()).slice(2)}${String(ar.getMonth() + 1).padStart(2, '0')}${String(ar.getDate()).padStart(2, '0')}`
  const azar = (globalThis.crypto?.randomUUID?.() || Math.random().toString(16).slice(2)).replace(/-/g, '').slice(0, 5).toUpperCase()
  return `${prefijo}-${fecha}-${azar}`
}

async function leerCatalogo(url) {
  if (!url) return null
  try {
    const control = new AbortController()
    const corte = setTimeout(() => control.abort(), 6000)
    const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: control.signal })
    clearTimeout(corte)
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const json = await r.json()
    const moneda = monedaDe(json)
    /* Combos de ML aprobados en el ERP (`combos`, 17/11): mismo id en el carrito,
       precio calculado por el ERP con sus componentes. */
    return {
      productos: new Map([...(json.products || []), ...(json.combos || []).map((c) => ({ ...c, esCombo: true }))].map((p) => [String(p.id), p])),
      moneda,
      cotizacion: moneda === 'USD' ? cotizacionDe(json.usdSell) : null,
    }
  } catch (error) {
    console.error('[api/pedido] Catálogo no disponible, el pedido sigue con precio a confirmar:', error.message)
    return null
  }
}

const LISTAS = { GREMIO: 'Gremio', MAYORISTA: 'Mayorista', DISTRIBUIDOR: 'Distribuidor' }

async function leerJson(url, token) {
  const control = new AbortController()
  const corte = setTimeout(() => control.abort(), 6000)
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` }, signal: control.signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return await r.json()
  } finally {
    clearTimeout(corte)
  }
}

/**
 * Cuenta y lista de precios del cliente con sesion. null sin token;
 * { error } si el ERP no la confirma (token vencido, ERP caido).
 */
async function leerCuenta(cuentasUrl, autorizacion) {
  const token = String(autorizacion || '').match(/^Bearer\s+(\S{10,4096})$/)?.[1]
  if (!token) return null
  try {
    const [cuenta, lista] = await Promise.all([leerJson(`${cuentasUrl}/me`, token), leerJson(`${cuentasUrl}/me/prices`, token)])
    const precios = lista.priceTier && lista.priceTier !== 'GREMIO' ? new Map((lista.prices || []).map((x) => [String(x.id), x])) : null
    return { cuenta, tier: lista.priceTier, link: lista.link, precios }
  } catch (error) {
    console.error('[api/pedido] No se pudo confirmar la cuenta del cliente; se usan los precios públicos:', error.message)
    return { error: true }
  }
}

function sinCorreoConfigurado(res) {
  console.error('[api/pedido] Falta la variable RESEND_API_KEY.')
  return res.status(500).json({
    ok: false,
    error: 'El envío de pedidos no está configurado todavía. Envíelo por WhatsApp con el botón de abajo.',
  })
}

async function enviarCorreo(apiKey, cuerpo) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
  if (!r.ok) {
    const detalle = await r.text().catch(() => '')
    throw new Error(`Resend ${r.status}: ${detalle.slice(0, 300)}`)
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, error: 'Método no permitido.' })
  }

  let cuerpo
  try {
    cuerpo = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  } catch {
    return res.status(400).json({ ok: false, error: 'Solicitud inválida.' })
  }

  /* Honeypot: responde ok sin enviar nada */
  if (cuerpo._hp) return res.status(200).json({ ok: true, numero: numeroPedido(), total: null })

  const c = cuerpo.cliente || {}
  const cliente = {
    nombre: texto(c.nombre, 120),
    telefono: texto(c.telefono, 40),
    email: texto(c.email, 160),
    perfil: PERFILES[c.perfil] || PERFILES.consumidor,
    cuit: texto(c.cuit, 20),
    pago: PAGOS[c.pago] || PAGOS.transferencia,
    entrega: c.entrega === 'envio' ? 'envio' : 'retiro',
    direccion: texto(c.direccion, 160),
    localidad: texto(c.localidad, 80),
    provincia: texto(c.provincia, 60),
    cp: texto(c.cp, 12),
    comentarios: texto(c.comentarios, 1500),
  }

  const faltantes = []
  if (!cliente.nombre) faltantes.push('nombre')
  if (!cliente.telefono) faltantes.push('teléfono')
  if (!EMAIL_RE.test(cliente.email)) faltantes.push('correo')
  if (cliente.entrega === 'envio' && (!cliente.direccion || !cliente.localidad || !cliente.provincia || !cliente.cp)) {
    faltantes.push('dirección de envío')
  }
  if (faltantes.length) {
    return res.status(400).json({ ok: false, error: `Datos inválidos o faltantes: ${faltantes.join(', ')}.` })
  }

  const items = Array.isArray(cuerpo.items) ? cuerpo.items : []
  const limpios = items
    .slice(0, MAX_ITEMS)
    .map((i) => ({ id: texto(i?.id, 80), cantidad: Math.floor(Number(i?.cantidad)) }))
    .filter((i) => i.id && Number.isInteger(i.cantidad) && i.cantidad >= 1 && i.cantidad <= MAX_CANTIDAD)
  if (!limpios.length) {
    return res.status(400).json({ ok: false, error: 'El carrito está vacío.' })
  }

  const { apiKey, destinoPrueba, destinatario, remitente, dominioVerificado, catalogoUrl, cuentasUrl } = configuracion(req)
  const pruebaPedida = cuerpo.prueba === true
  /* Sin clave y sin marca de prueba se corta antes de leer el ERP. Con sesion
     puede ser una cuenta de prueba (se sabe recien con GET me): se lee igual. */
  const conSesion = Boolean(req.headers?.authorization)
  if (!apiKey && !pruebaPedida && !conSesion) return sinCorreoConfigurado(res)

  const [catalogo, sesion] = await Promise.all([leerCatalogo(catalogoUrl), leerCuenta(cuentasUrl, req.headers?.authorization)])
  const prueba = pruebaPedida || sesion?.cuenta?.test === true
  if (!apiKey && !prueba) return sinCorreoConfigurado(res)
  /* Lista del cliente: su precio o, si no lo tiene en su lista, a confirmar (como lo vio) */
  const precios = sesion?.precios || null
  /* Moneda del catalogo publico (sin catalogo no hay precios: solo rotula). La
     lista del cliente se lee en la misma moneda, como en la tienda. */
  const moneda = catalogo?.moneda || 'USD'
  const [campoConIva, campoSinIva] = CAMPOS[moneda]
  const fmt = (c) => formatoCentavos(c, moneda)
  const lineas = limpios.map((i) => {
    const p = catalogo?.productos.get(i.id)
    const fuente = precios ? precios.get(i.id) : p
    const unitario = fuente ? aCentavos(fuente[campoConIva]) : null
    /* Sin IVA del ERP, solo informativo para ventas: se cobra con IVA */
    const neto = unitario !== null ? aCentavos(fuente[campoSinIva]) : null
    return {
      cantidad: i.cantidad,
      nombre: p?.name || `Producto ${i.id}`,
      sku: p?.sku || '',
      /* Lo que trae el combo, para que ventas arme el pedido sin abrir la tienda */
      componentes: p?.esCombo && Array.isArray(p.components)
        ? p.components.map((x) => `${Number(x.qty) || 1} × ${texto(x.sku || x.name, 80)}`).join(' + ')
        : '',
      publicado: catalogo ? Boolean(p) : null,
      unitario,
      subtotal: unitario !== null ? unitario * i.cantidad : null,
      subtotalNeto: neto !== null && neto <= unitario ? neto * i.cantidad : null,
    }
  })
  const todosConPrecio = lineas.every((l) => l.subtotal !== null)
  const totalCentavos = lineas.reduce((s, l) => s + (l.subtotal || 0), 0)
  /* Linea sin IVA del correo: solo si todos los productos con precio la traen */
  const conPrecio = lineas.filter((l) => l.subtotal !== null)
  const netoCentavos = conPrecio.length && conPrecio.every((l) => l.subtotalNeto !== null) ? conPrecio.reduce((s, l) => s + l.subtotalNeto, 0) : null
  const lineaSinIva = netoCentavos !== null ? `Subtotal sin IVA: ${fmt(netoCentavos)} · IVA: ${fmt(totalCentavos - netoCentavos)}` : null
  /* En dolares: el dolar del dia que informa el ERP, de referencia para cobrar en pesos */
  const lineaCambio =
    moneda === 'USD'
      ? catalogo?.cotizacion
        ? `Precios en dólares. Al cambio del día: U$D 1 = ${formatoCentavos(Math.round(catalogo.cotizacion * 100), 'ARS')} (dólar vendedor que informa el ERP al recibir el pedido).`
        : 'Precios en dólares; en pesos, al cambio del día del pago.'
      : null

  const numero = numeroPedido(prueba ? 'PRUEBA' : 'RV-W')
  const asunto = `${prueba ? '[PRUEBA] ' : ''}Pedido web ${numero} — ${cliente.nombre}`
  const entregaTexto =
    cliente.entrega === 'envio'
      ? `Envío a ${cliente.direccion}, ${cliente.localidad}, ${cliente.provincia} (CP ${cliente.cp})`
      : 'Retiro en el local'

  const filasProductos = lineas
    .map(
      (l) => `<tr>
        <td style="padding:8px;border-bottom:1px solid #eee;font-size:14px;">${l.cantidad}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;font-size:14px;">${escaparHtml(l.nombre)}${l.sku ? `<br><span style="color:#888;font-size:12px;">${escaparHtml(l.sku)}</span>` : ''}${l.componentes ? `<br><span style="color:#888;font-size:12px;">Combo: ${escaparHtml(l.componentes)}</span>` : ''}${l.publicado === false ? '<br><b style="color:#D61922;font-size:12px;">No figura en el catálogo actual</b>' : ''}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;font-size:14px;text-align:right;white-space:nowrap;">${l.unitario !== null ? fmt(l.unitario) : 'A confirmar'}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;font-size:14px;text-align:right;white-space:nowrap;">${l.subtotal !== null ? fmt(l.subtotal) : 'A confirmar'}</td>
      </tr>`
    )
    .join('')

  const cuentaTienda = sesion?.error
    ? 'Tenía sesión, pero el ERP no la confirmó: precios de lista Gremio. Verificar la lista del cliente.'
    : sesion
      ? [
          sesion.cuenta.name,
          sesion.cuenta.loginName ? `usuario ${sesion.cuenta.loginName}` : null,
          sesion.cuenta.username ? `documento ${sesion.cuenta.username}` : 'sin cliente vinculado',
          sesion.cuenta.test === true ? 'CUENTA DE PRUEBA' : null,
          sesion.cuenta.email,
          `lista ${LISTAS[sesion.tier] || sesion.tier}`,
          sesion.link === 'PENDING' ? 'vinculación pendiente de aprobar' : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : null

  const datos = [
    ...(cuentaTienda ? [['Cuenta de la tienda', cuentaTienda]] : []),
    ['Nombre', cliente.nombre],
    ['Teléfono / WhatsApp', cliente.telefono],
    ['Correo', cliente.email],
    ['Compra como', cliente.perfil],
    ['CUIT', cliente.cuit || '—'],
    ['Medio de pago preferido', cliente.pago],
    ['Entrega', entregaTexto],
    ['Comentarios', cliente.comentarios || '—'],
  ]

  const html = `
  <div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:640px;color:#111;">
    <h2 style="margin:0 0 4px;">${escaparHtml(asunto)}</h2>
    <p style="margin:0 0 16px;color:#666;font-size:13px;">Pedido sin cobro: confirmar stock, precio y envío con el cliente.${precios ? ` <b>Precios de la lista ${escaparHtml(LISTAS[sesion.tier] || sesion.tier)} del cliente.</b>` : ''}${catalogo ? '' : ' <b style="color:#D61922;">El catálogo no respondió: todos los precios quedan a confirmar.</b>'}</p>
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
      <thead><tr style="text-align:left;color:#666;font-size:12px;text-transform:uppercase;">
        <th style="padding:8px;">Cant.</th><th style="padding:8px;">Producto</th><th style="padding:8px;text-align:right;">Unitario con IVA</th><th style="padding:8px;text-align:right;">Subtotal con IVA</th>
      </tr></thead>
      <tbody>${filasProductos}</tbody>
    </table>
    ${lineaSinIva ? `<p style="font-size:13px;color:#666;text-align:right;margin:0 0 4px;">${escaparHtml(lineaSinIva)}</p>` : ''}
    <p style="font-size:16px;text-align:right;margin:0 0 ${lineaCambio ? '4px' : '20px'};"><b>Total ${todosConPrecio ? '' : 'parcial '}con IVA: ${fmt(totalCentavos)}</b></p>
    ${lineaCambio ? `<p style="font-size:13px;color:#666;text-align:right;margin:0 0 20px;">${escaparHtml(lineaCambio)}</p>` : ''}
    <table style="width:100%;border-collapse:collapse;">
      ${datos
        .map(
          ([k, v]) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;color:#666;font-size:12px;text-transform:uppercase;white-space:nowrap;vertical-align:top;">${escaparHtml(k)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:14px;white-space:pre-wrap;">${escaparHtml(v)}</td></tr>`
        )
        .join('')}
    </table>
    <p style="margin-top:20px;font-size:12px;color:#999;">Enviado desde la tienda de redvision.com.ar</p>
  </div>`.trim()

  const textoPlano = [
    asunto,
    '',
    ...lineas.map(
      (l) => `${l.cantidad} x ${l.nombre}${l.sku ? ` [${l.sku}]` : ''}${l.componentes ? ` (combo: ${l.componentes})` : ''} — ${l.subtotal !== null ? fmt(l.subtotal) : 'a confirmar'}`
    ),
    ...(lineaSinIva ? [lineaSinIva] : []),
    `Total ${todosConPrecio ? '' : 'parcial '}con IVA: ${fmt(totalCentavos)}`,
    ...(lineaCambio ? [lineaCambio] : []),
    '',
    ...datos.map(([k, v]) => `${k}: ${v}`),
  ].join('\n')

  /* total = con IVA, en `moneda` (la confirmacion del carrito lo muestra tal cual) */
  const total = todosConPrecio ? totalCentavos / 100 : null

  /* Pedido de prueba: nunca a ventas ni al cliente. Solo a la casilla de
     pruebas, si existe; si ese correo falla, el pedido de prueba igual es ok. */
  if (prueba) {
    if (apiKey && destinoPrueba) {
      await enviarCorreo(apiKey, {
        from: remitente,
        to: [destinoPrueba],
        subject: asunto,
        html: `<p style="font-family:Arial,sans-serif;color:#D61922;font-weight:bold;">PEDIDO DE PRUEBA: no llega a Ventas.</p>${html}`,
        text: `PEDIDO DE PRUEBA: no llega a Ventas.\n\n${textoPlano}`,
      }).catch((error) => console.error('[api/pedido] Correo del pedido de prueba no enviado:', error.message))
    }
    return res.status(200).json({ ok: true, prueba: true, numero, moneda, total })
  }

  try {
    await enviarCorreo(apiKey, {
      from: remitente,
      to: [destinatario],
      reply_to: cliente.email,
      subject: asunto,
      html,
      text: textoPlano,
    })
  } catch (error) {
    console.error('[api/pedido] No se pudo enviar el pedido a ventas:', error.message)
    return res.status(502).json({ ok: false, error: 'No se pudo registrar el pedido. Envíelo por WhatsApp con el botón de abajo.' })
  }

  /* Copia al cliente: solo con dominio propio verificado en Resend. Si falla,
     el pedido ya llego a ventas: no se informa error al cliente. Se espera
     la respuesta porque la funcion se congela al responder. */
  if (dominioVerificado) {
    await enviarCorreo(apiKey, {
      from: remitente,
      to: [cliente.email],
      subject: `Recibimos su pedido ${numero} — REDVISION`,
      html: `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:640px;color:#111;"><p>Hola ${escaparHtml(cliente.nombre)}, recibimos su pedido <b>${numero}</b>. Un asesor confirma stock, precio final y envío, y le envía los datos de pago. No se realizó ningún cobro.</p>${html}</div>`,
      text: textoPlano,
    }).catch((error) => console.error('[api/pedido] Copia al cliente no enviada:', error.message))
  }

  return res.status(200).json({ ok: true, numero, moneda, total })
}
