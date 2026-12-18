/**
 * Pruebas de api/pedido.js con fetch simulado (sin red, sin ERP, sin Resend).
 * Correr: npm run probar
 *
 * El fetch falso responde el catalogo, las rutas de la cuenta (me, me/prices)
 * y anota cada correo que se intentaria mandar por Resend.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/pedido.js'

const CATALOGO = 'https://erp.test/storefront/catalog'
const CUENTAS = 'https://erp.test/shop/redvision'

const catalogoJson = {
  usdSell: '1450',
  products: [{ id: 'p1', name: 'Cámara IP 4 MP', sku: 'DH-IPC-1', price: '0', netPrice: '0', priceUsd: '121.00', netPriceUsd: '100.00' }],
}

function simularFetch({ cuenta = null } = {}) {
  const correos = []
  globalThis.fetch = async (url, opciones = {}) => {
    const u = String(url)
    const json = (cuerpo, status = 200) => ({ ok: status < 400, status, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) })
    if (u === CATALOGO) return json(catalogoJson)
    if (u === `${CUENTAS}/me`) return cuenta ? json(cuenta) : json({ message: 'no' }, 401)
    if (u === `${CUENTAS}/me/prices`) return json({ priceTier: 'GREMIO', prices: [] })
    if (u === 'https://api.resend.com/emails') {
      correos.push(JSON.parse(opciones.body))
      return json({ id: 'x' })
    }
    throw new Error(`URL no simulada: ${u}`)
  }
  return correos
}

function llamar(cuerpo, { env = {}, token = null } = {}) {
  return new Promise((resolve, reject) => {
    let status = 200
    const res = {
      setHeader: () => res,
      status(c) {
        status = c
        return res
      },
      json(obj) {
        resolve({ status, body: obj })
        return res
      },
    }
    const req = {
      method: 'POST',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(cuerpo),
      env: { CATALOGO_URL: CATALOGO, CUENTAS_URL: CUENTAS, ...env },
    }
    handler(req, res).catch(reject)
  })
}

const pedido = (extra = {}) => ({
  cliente: { nombre: 'Prueba', telefono: '11 5555 5555', email: 'cliente@ejemplo.com', entrega: 'retiro' },
  items: [{ id: 'p1', cantidad: 2 }],
  ...extra,
})

test('pedido real: va a ventas con el número RV-W', async () => {
  const correos = simularFetch()
  const r = await llamar(pedido(), { env: { RESEND_API_KEY: 'k', PEDIDOS_EMAIL_DESTINO: 'ventas@ejemplo.com' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.ok, true)
  assert.equal(r.body.prueba, undefined)
  assert.match(r.body.numero, /^RV-W-\d{6}-[0-9A-F]{5}$/)
  assert.equal(r.body.moneda, 'USD')
  assert.equal(r.body.total, 242)
  assert.equal(correos.length, 1)
  assert.deepEqual(correos[0].to, ['ventas@ejemplo.com'])
})

test('pedido real sin RESEND_API_KEY: error controlado', async () => {
  simularFetch()
  const r = await llamar(pedido())
  assert.equal(r.status, 500)
  assert.equal(r.body.ok, false)
})

test('prueba: true sin destino de prueba: ok, sin ningún correo', async () => {
  const correos = simularFetch()
  const r = await llamar(pedido({ prueba: true }), { env: { RESEND_API_KEY: 'k', PEDIDOS_EMAIL_DESTINO: 'ventas@ejemplo.com', RESEND_FROM: 'a@b.c' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.ok, true)
  assert.equal(r.body.prueba, true)
  assert.match(r.body.numero, /^PRUEBA-\d{6}-/)
  assert.equal(r.body.total, 242)
  assert.equal(correos.length, 0)
})

test('prueba: true con destino de prueba: solo a esa casilla, asunto [PRUEBA]', async () => {
  const correos = simularFetch()
  const r = await llamar(pedido({ prueba: true }), {
    env: { RESEND_API_KEY: 'k', PEDIDOS_EMAIL_DESTINO: 'ventas@ejemplo.com', RESEND_FROM: 'a@b.c', PEDIDOS_PRUEBA_EMAIL_DESTINO: 'pruebas@ejemplo.com' },
  })
  assert.equal(r.body.prueba, true)
  assert.equal(correos.length, 1)
  assert.deepEqual(correos[0].to, ['pruebas@ejemplo.com'])
  assert.match(correos[0].subject, /^\[PRUEBA\] /)
})

test('prueba sin RESEND_API_KEY: igual responde ok', async () => {
  const correos = simularFetch()
  const r = await llamar(pedido({ prueba: true }), { env: { PEDIDOS_PRUEBA_EMAIL_DESTINO: 'pruebas@ejemplo.com' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.prueba, true)
  assert.equal(correos.length, 0)
})

test('cuenta de prueba del ERP (test: true) sin la marca del navegador: es prueba', async () => {
  const correos = simularFetch({ cuenta: { name: 'Ferretería', loginName: 'ferreteria-lopez', username: '20123456789', test: true } })
  const r = await llamar(pedido(), { env: { RESEND_API_KEY: 'k', PEDIDOS_EMAIL_DESTINO: 'ventas@ejemplo.com' }, token: 'token-de-prueba-123' })
  assert.equal(r.body.ok, true)
  assert.equal(r.body.prueba, true)
  assert.match(r.body.numero, /^PRUEBA-/)
  assert.equal(correos.length, 0)
})

test('cuenta de prueba sin RESEND_API_KEY: ok', async () => {
  simularFetch({ cuenta: { name: 'X', test: true } })
  const r = await llamar(pedido(), { token: 'token-de-prueba-123' })
  assert.equal(r.status, 200)
  assert.equal(r.body.prueba, true)
})

test('cuenta real (test: false) con sesión: va a ventas y nombra el usuario', async () => {
  const correos = simularFetch({ cuenta: { name: 'Ferretería', loginName: 'ferreteria-lopez', username: '20123456789', test: false } })
  const r = await llamar(pedido(), { env: { RESEND_API_KEY: 'k', PEDIDOS_EMAIL_DESTINO: 'ventas@ejemplo.com' }, token: 'token-de-prueba-123' })
  assert.equal(r.body.prueba, undefined)
  assert.equal(correos.length, 1)
  assert.match(correos[0].text, /usuario ferreteria-lopez/)
})
