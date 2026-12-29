/**
 * Pruebas de functions/_seo.js (HTML de fichas y categorias, sitemap y bots).
 * Correr: npm run probar
 * La reescritura con HTMLRewriter se prueba con `wrangler pages dev` (no existe en Node).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leerCatalogo, paginaCategoria, paginaProducto, prepararCatalogo, rechazoDeBot, sitemap, SITIO } from '../functions/_seo.js'

const CRUDO = {
  usdSell: '1450',
  updatedAt: '2026-12-18T11:00:00-03:00',
  brands: [
    { slug: 'dahua', name: 'Dahua' },
    { slug: 'generico', name: 'Genérico' },
  ],
  categories: [
    { slug: 'cctv', name: 'CCTV', parent: null },
    { slug: 'camaras-ip', name: 'Cámaras IP', parent: 'cctv' },
  ],
  products: [
    { id: 'p1', slug: 'camara-ip-4mp', sku: 'DH-IPC-1', name: 'Cámara IP 4 MP <b>', description: '', brand: 'dahua', category: 'camaras-ip', imageUrl: 'https://img.test/1.jpg', price: '176175.00', priceUsd: '121.5', availability: 'disponible' },
    { id: 'p2', slug: 'balun', sku: 'B1', name: 'Balun', description: 'Par de baluns', brand: 'generico', category: 'cctv', imageUrl: null, priceUsd: null, availability: 'raro' },
  ],
  combos: [],
}

const cat = prepararCatalogo(CRUDO)
const ld = (pagina) => pagina.esquema['@graph']

test('ficha: titulo, canonica propia, oferta en la moneda del catalogo y texto escapado', () => {
  const p = paginaProducto(cat, 'camara-ip-4mp')
  assert.equal(p.estado, 200)
  assert.equal(p.titulo, 'Cámara IP 4 MP <b> DH-IPC-1 | REDVISION')
  assert.equal(p.canonica, `${SITIO.origen}/producto/camara-ip-4mp`)
  assert.equal(p.imagen, 'https://img.test/1.jpg')
  const producto = ld(p).find((n) => n['@type'] === 'Product')
  assert.equal(producto.offers.priceCurrency, 'ARS', 'Google lee el precio en pesos (Merchant Center)')
  assert.equal(producto.offers.price, '176175.00', 'el mismo que se muestra: el price del ERP')
  assert.equal(producto.offers.availability, 'https://schema.org/InStock')
  assert.equal(producto.brand.name, 'Dahua')
  assert.equal(producto.category, 'CCTV > Cámaras IP')
  assert.match(p.cuerpo, /<h1>Cámara IP 4 MP &lt;b&gt;<\/h1>/)
  assert.doesNotMatch(p.cuerpo, /<b>/)
  const migas = ld(p).find((n) => n['@type'] === 'BreadcrumbList')
  assert.deepEqual(migas.itemListElement.map((i) => i.name), ['Inicio', 'Productos', 'CCTV', 'Cámaras IP', 'Cámara IP 4 MP <b>'])
})

test('ficha sin precio ni marca: sin oferta, marca generica no se nombra, disponibilidad desconocida = a pedido', () => {
  const p = paginaProducto(cat, 'balun')
  const producto = ld(p).find((n) => n['@type'] === 'Product')
  assert.equal(producto.offers, undefined)
  assert.equal(producto.brand, undefined)
  assert.match(p.cuerpo, /Precio: consultar<\/p>/)
  // 23/12: el stock no se escribe en la pagina, se ve al ingresar
  assert.doesNotMatch(p.cuerpo, /(a pedido|sin stock|disponible|últimas unidades)/i)
})

test('ficha inexistente: va a la busqueda con sus palabras; slug vacio da 404 noindex', () => {
  assert.deepEqual(paginaProducto(cat, 'no-existe'), { redirigir: '/productos?q=no%20existe' })
  const p = paginaProducto(cat, '---')
  assert.equal(p.estado, 404)
  assert.equal(p.canonica, null)
  assert.equal(p.robots, 'noindex, follow')
})

test('categoria: cuenta descendientes, lista fichas y subcategorias', () => {
  const p = paginaCategoria(cat, 'cctv')
  assert.equal(p.titulo, 'CCTV | REDVISION')
  assert.match(p.descripcion, /2 productos/)
  assert.match(p.cuerpo, /href="\/productos\/camaras-ip"/)
  assert.match(p.cuerpo, /href="\/producto\/camara-ip-4mp"/)
  assert.equal(ld(p).find((n) => n['@type'] === 'ItemList').numberOfItems, 2)
})

test('categoria: link viejo de linea redirige; inexistente va al catalogo', () => {
  assert.deepEqual(paginaCategoria(cat, 'accesos'), { redirigir: '/productos' })
  assert.deepEqual(paginaCategoria(cat, 'ip'), { redirigir: '/productos/camaras-ip' })
  const conAccesos = prepararCatalogo({
    ...CRUDO,
    categories: [...CRUDO.categories, { slug: 'control-de-accesos', name: 'Control de accesos', parent: null }],
    products: [...CRUDO.products, { id: 'p3', slug: 'lector', name: 'Lector', category: 'control-de-accesos', priceUsd: '10' }],
  })
  assert.deepEqual(paginaCategoria(conAccesos, 'accesos'), { redirigir: '/productos/control-de-accesos' })
})

test('/productos: raices con productos', () => {
  const p = paginaCategoria(cat, null)
  assert.equal(p.canonica, `${SITIO.origen}/productos`)
  assert.match(p.cuerpo, /href="\/productos\/cctv"/)
})

test('sitemap: fichas con fecha, categorias e institucionales; sin catalogo, solo lo fijo', () => {
  const xml = sitemap(cat)
  assert.match(xml, /<loc>https:\/\/[^<]+\/producto\/camara-ip-4mp<\/loc><lastmod>2026-12-18<\/lastmod>/)
  assert.match(xml, /\/productos\/camaras-ip<\/loc>/)
  assert.match(xml, /\/empresa<\/loc>/)
  assert.doesNotMatch(sitemap(null), /\/producto\//)
})

test('bots: solo buscadores, OAI-SearchBot, PerplexityBot, Claude-SearchBot y vistas previas', () => {
  const ua = (s) => rechazoDeBot(new Request('https://x.test/', { headers: { 'user-agent': s } }))
  const permitidos = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)',
    'Mozilla/5.0 (compatible; Applebot/0.1)',
    'Mozilla/5.0 (compatible; DuckDuckBot/1.1)',
    'Mozilla/5.0 (compatible; DuckAssistBot/1.2)',
    'Mozilla/5.0 (compatible; meta-webindexer/1.1)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'WhatsApp/2.23.20.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Claude/19.39161.1 Chrome/156.0.8078.129 Safari/537.36 MSIX',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  ]
  for (const s of permitidos) assert.equal(ua(s), null, s)
  const bloqueados = [
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)',
    'CCBot/2.0 (https://commoncrawl.org/faq/)',
    'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
    'GoogleOther',
    'python-requests/2.32.3',
    'curl/8.5.0',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0 Safari/537.36',
  ]
  for (const s of bloqueados) assert.equal(ua(s)?.status, 403, s)
})

test('catalogo: memorizado; si el ERP cae, sirve el ultimo que tuvo', async () => {
  let pedidos = 0
  const ok = async () => {
    pedidos++
    return new Response(JSON.stringify(CRUDO), { status: 200 })
  }
  const caido = async () => {
    pedidos++
    return new Response('x', { status: 503 })
  }
  const env = { CATALOGO_URL: 'https://erp.test/storefront/catalog' }
  const t0 = Date.parse('2026-12-18T12:00:00Z')
  const a = await leerCatalogo(env, { fetchFn: ok, ahora: t0 })
  const b = await leerCatalogo(env, { fetchFn: ok, ahora: t0 + 60_000 })
  assert.equal(a, b)
  assert.equal(pedidos, 1)
  const c = await leerCatalogo(env, { fetchFn: caido, ahora: t0 + 10 * 60_000 })
  assert.equal(c, a)
  assert.equal(await leerCatalogo({ CATALOGO_URL: 'https://otro.test/' }, { fetchFn: caido, ahora: t0 }), null)
})

test('web vieja: todo redirige; a una ficha solo si es inequivoca, si no a la busqueda', async () => {
  const { productoViejo, paginaProductoVieja, categoriaVieja, masParecido } = await import('../functions/_seo.js')
  assert.equal(productoViejo(cat, 'camara-ip-4mp-2')?.slug, 'camara-ip-4mp')
  assert.equal(paginaProducto(cat, 'camara-ip-4mp-3').redirigir, '/producto/camara-ip-4mp')
  assert.equal(productoViejo(cat, 'nada-que-ver'), null)
  assert.deepEqual(paginaProducto(cat, 'nada-que-ver'), { redirigir: '/productos?q=nada%20que%20ver' })
  assert.equal(paginaProductoVieja(cat, 'balun').redirigir, '/producto/balun')
  assert.deepEqual(paginaProductoVieja(cat, 'mg-01'), { redirigir: '/productos?q=mg%2001' })
  assert.equal(masParecido(cat, 'camara-ip-4-mp-dh-ipc-1')?.slug, 'camara-ip-4mp', 'parecido claro por nombre y modelo')
  assert.equal(masParecido(cat, 'camara'), null, 'una palabra sola no alcanza')
  const dos = prepararCatalogo({ ...CRUDO, products: [
    { id: 'a', slug: 'splitter-1-a-2-x1', sku: 'X1', name: 'Splitter 1 a 2', category: 'cctv', priceUsd: '1', availability: 'disponible' },
    { id: 'b', slug: 'splitter-1-a-2-x2', sku: 'X2', name: 'Splitter 1 a 2', category: 'cctv', priceUsd: '1', availability: 'disponible' },
  ] })
  assert.equal(productoViejo(dos, 'splitter-1-a-2'), null, 'dos candidatos: no se adivina')
  assert.equal(paginaProducto(dos, 'splitter-1-a-2').redirigir, '/productos?q=splitter%201%202')
  assert.equal(paginaProducto(cat, 'pulsador-metalico-3').redirigir, '/productos?q=pulsador%20metalico')
  assert.equal(categoriaVieja(cat, ['cctv', 'camaras-ip']).redirigir, '/productos/camaras-ip')
  assert.equal(categoriaVieja(cat, ['accesos', 'lectores']).redirigir, '/productos')
  assert.equal(categoriaVieja(cat, ['ip']).redirigir, '/productos/camaras-ip')
})

test('MPN: solo Dahua y Hikvision, con el SKU (codigo de modelo del fabricante)', () => {
  const p = ld(paginaProducto(cat, 'camara-ip-4mp')).find((n) => n['@type'] === 'Product')
  assert.equal(p.mpn, 'DH-IPC-1')
  const g = ld(paginaProducto(cat, 'balun')).find((n) => n['@type'] === 'Product')
  assert.equal(g.mpn, undefined)
})

test('tabla vieja: el SKU de la web anterior manda', async () => {
  const { TABLA_VIEJA } = await import('../functions/_tabla-vieja.js')
  TABLA_VIEJA['camara-vieja-cualquiera'] = 'dh-ipc-1'
  try {
    assert.equal(paginaProducto(cat, 'camara-vieja-cualquiera').redirigir, '/producto/camara-ip-4mp')
  } finally {
    delete TABLA_VIEJA['camara-vieja-cualquiera']
  }
})

test('precio en pesos: visible en la ficha y el mismo que en el JSON-LD', () => {
  const p = paginaProducto(cat, 'camara-ip-4mp')
  assert.match(p.cuerpo, /en pesos: <strong>\$\s?176\.175<\/strong>/)
  const ld = JSON.stringify(p)
  assert.match(ld, /"priceCurrency":"ARS","price":"176175.00"/)
})
