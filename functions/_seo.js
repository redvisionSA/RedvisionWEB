/**
 * functions/_seo.js
 * -----------------------------------------------------------------------
 * HTML de las fichas y categorias para buscadores y vistas previas (18/12/2026).
 *
 * La tienda es una SPA: sin esto, un bot que no ejecuta JavaScript recibe el
 * index.html de la home (titulo, canonica y descripcion de la home) en las
 * 1500+ fichas. Las Pages Functions de producto/[slug], productos/ y
 * sitemap.xml leen el catalogo publico del ERP y reescriben ese index.html en
 * el borde: titulo, descripcion, canonica, Open Graph, JSON-LD y un contenido
 * minimo dentro de #root (React lo reemplaza al arrancar).
 *
 * Solo datos reales del ERP: si el catalogo no responde, se sirve la SPA tal
 * cual (nunca un error ni un precio inventado).
 *
 * Politica de bots (decision de la empresa, 18/12/2026): entran los buscadores
 * (Google, Bing), OAI-SearchBot, PerplexityBot, Claude-SearchBot, Applebot, DuckDuckBot, DuckAssistBot y meta-webindexer, y los que arman la vista
 * previa de un link compartido. Ningun otro bot. La misma lista esta en
 * public/robots.txt; aca se hace cumplir en las paginas con datos.
 *
 * El archivo empieza con "_" para que Pages no lo publique como ruta.
 */
import { formatoPrecio, nombreConCodigo, slugify } from '../src/tienda/formato.js'
import { enlaceCategoria, indiceCategorias, rutaDeCategoria } from '../src/tienda/categorias.js'
import { LINEAS_VIEJAS } from '../src/datos/categorias.js'
import { esGenerica } from '../src/tienda/marcas.js'
import { EMPRESA } from '../src/datos/empresa.js'
import { PREGUNTAS } from '../src/datos/preguntas.js'
import { TABLA_VIEJA } from './_tabla-vieja.js'

export const SITIO = {
  nombre: 'REDVISION',
  origen: 'https://redvision.com.ar',
  /* El mismo endpoint publico que la tienda y api/pedido.js */
  catalogoPorDefecto: 'https://api-erp.redvision.com.ar/storefront/catalog',
  /* Paginas institucionales que van al sitemap */
  institucionales: ['/empresa', '/contacto', '/tecnologia', '/capacitaciones', '/iared'],
}

/* ---------------------------------------------------------------- bots */

/* Permitidos: buscadores, los dos de IA autorizados y las vistas previas de links */
const BOT_PERMITIDO =
  /googlebot|google-inspectiontool|storebot-google|adsbot-google|bingbot|oai-searchbot|perplexitybot|claude-searchbot|applebot|duckduckbot|duckassistbot|meta-webindexer|facebookexternalhit|whatsapp|twitterbot|linkedinbot|telegrambot/i
/* Lo que se presenta como bot o cliente automatico. Solo nombres exactos de
   crawlers y de herramientas (al principio del UA): una palabra suelta como
   «claude» o «fetch» tambien aparece en navegadores reales (la app de Claude
   manda «Claude/19 … Chrome/156»). */
const PARECE_BOT =
  /bot\b|bot\/|crawler|spider|scrapy|slurp|^(curl|wget|python|go-http-client|java\/|okhttp|axios|node-fetch|libwww|apache-httpclient)|headlesschrome|phantomjs|googleother|claude-(user|web|searchbot)|anthropic-ai|chatgpt-user|gptbot|cohere-ai|diffbot|bytespider|petalbot|yandex|baidu|ahrefs|semrush|mj12|dataforseo|meta-external|amazonbot|applebot|mistralai|youbot|timpibot|imagesift|omgili|perplexity-user/i

/** 403 para un bot no autorizado; null para el resto. */
export function rechazoDeBot(request) {
  const ua = request.headers.get('user-agent') || ''
  if (!ua || !PARECE_BOT.test(ua) || BOT_PERMITIDO.test(ua)) return null
  return new Response('Acceso no permitido para clientes automáticos.\n', {
    status: 403,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/* ------------------------------------------------------------ catalogo */

/* El stock no se escribe en la pagina (23/12: se ve al ingresar); solo va en el
   JSON-LD, que Google exige junto al precio, y en el orden de los listados. */
const DISPONIBILIDAD = {
  disponible: { esquema: 'https://schema.org/InStock', peso: 0 },
  ultimas: { esquema: 'https://schema.org/LimitedAvailability', peso: 1 },
  a_pedido: { esquema: 'https://schema.org/BackOrder', peso: 2 },
  sin_stock: { esquema: 'https://schema.org/OutOfStock', peso: 3 },
}

function aNumero(valor) {
  if (valor === null || valor === undefined || valor === '') return null
  const n = Number(valor)
  return Number.isFinite(n) && n > 0 ? n : null
}

/* Misma regla que src/tienda/catalogo.js (monedaDe): la moneda es la del catalogo entero */
function monedaDe(crudo) {
  if (crudo && crudo.usdSell !== undefined) return 'USD'
  return [...(crudo?.products || []), ...(crudo?.combos || [])].some((p) => p && p.priceUsd !== undefined) ? 'USD' : 'ARS'
}

/** Catalogo crudo del ERP -> lo que necesitan las paginas (sin logica de la tienda). */
export function prepararCatalogo(crudo) {
  const moneda = monedaDe(crudo)
  const campoPrecio = moneda === 'USD' ? 'priceUsd' : 'price'
  const indice = indiceCategorias(crudo.categories)
  const marcas = new Map((crudo.brands || []).map((m) => [m.slug, m]))
  const items = [...(crudo.products || []), ...(crudo.combos || []).filter((c) => c?.components?.length)]
    .filter((p) => p && p.id && p.name)
    .map((p) => {
      const marca = marcas.get(p.brand)
      return {
        slug: p.slug || slugify(`${p.name}-${p.sku || p.id}`),
        sku: p.sku || '',
        nombre: p.name,
        descripcion: (p.description || '').trim(),
        marca: marca && !esGenerica(marca) ? marca.name : null,
        ruta: rutaDeCategoria(indice, p.category),
        imagen: p.imageUrl || null,
        precio: aNumero(p[campoPrecio]),
        /* Final en pesos al cambio del dia, calculado por el ERP: el que se muestra
           en la ficha al lado del de dolares y el que va a Google (pide ARS). */
        precioPesos: moneda === 'USD' ? aNumero(p.price) : null,
        disponibilidad: DISPONIBILIDAD[p.availability] ? p.availability : 'a_pedido',
      }
    })
    .sort(
      (a, b) =>
        DISPONIBILIDAD[a.disponibilidad].peso - DISPONIBILIDAD[b.disponibilidad].peso || a.nombre.localeCompare(b.nombre, 'es')
    )
  const conteo = new Map()
  for (const it of items) for (const slug of it.ruta) conteo.set(slug, (conteo.get(slug) || 0) + 1)
  return {
    moneda,
    indice,
    items,
    porSlug: new Map(items.map((it) => [it.slug, it])),
    porSku: new Map(items.filter((it) => it.sku).map((it) => [slugify(it.sku), it])),
    conteo,
    actualizado: crudo.updatedAt || null,
  }
}

const VIGENCIA_MS = 5 * 60 * 1000 // el ERP lo publica con max-age=300
let memo = null

/**
 * Catalogo preparado, memorizado 5 minutos por instancia (parsear ~900 KB en
 * cada pedido gastaria CPU de mas). Si el ERP falla, sirve el ultimo que tuvo;
 * sin ninguno, null.
 */
export async function leerCatalogo(env, { fetchFn = fetch, ahora = Date.now() } = {}) {
  const url = env?.CATALOGO_URL || env?.VITE_CATALOGO_URL || SITIO.catalogoPorDefecto
  if (memo && memo.url === url && memo.hasta > ahora) return memo.datos
  try {
    const r = await fetchFn(url, {
      headers: { Accept: 'application/json' },
      cf: { cacheTtl: 300, cacheEverything: true },
      signal: AbortSignal.timeout(6000),
    })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const datos = prepararCatalogo(await r.json())
    memo = { url, hasta: ahora + VIGENCIA_MS, datos }
    return datos
  } catch (error) {
    console.error('[seo] Catalogo no disponible:', error?.message || error)
    return memo?.url === url ? memo.datos : null
  }
}

/* -------------------------------------------------------------- paginas */

const esc = (t) =>
  String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/* JSON dentro de <script>: sin "</" ni "<!--" que corten el bloque */
const jsonLd = (objeto) => JSON.stringify(objeto).replace(/</g, '\\u003c')

const url = (ruta) => `${SITIO.origen}${ruta}`
const enlaceProducto = (slug) => `/producto/${encodeURIComponent(slug)}`
const tituloDe = (titulo) => `${titulo} | ${SITIO.nombre}`
const nombreCategoria = (cat, slug) => cat.indice.get(slug)?.nombre || slug

/* Dahua y Hikvision: nuestro SKU es el codigo de modelo del fabricante, igual en
   todos los vendedores (decision 18/12/2026). Google lo usa como MPN si no hay GTIN. */
const MARCAS_CON_MPN = /^(dahua|hikvision)$/i

const VENDEDOR = { '@type': 'Organization', name: SITIO.nombre, url: `${SITIO.origen}/` }

function migas(cat, ruta, final) {
  const pasos = [
    { nombre: 'Inicio', ruta: '/' },
    { nombre: 'Productos', ruta: '/productos' },
    ...ruta.map((slug) => ({ nombre: nombreCategoria(cat, slug), ruta: enlaceCategoria(slug) })),
  ]
  if (final) pasos.push(final)
  return {
    html: `<nav aria-label="Ubicación">${pasos.map((p) => `<a href="${esc(p.ruta)}">${esc(p.nombre)}</a>`).join(' › ')}</nav>`,
    esquema: {
      '@type': 'BreadcrumbList',
      itemListElement: pasos.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.nombre, item: url(p.ruta) })),
    },
  }
}

const contacto = () =>
  `<p>Consultas: <a href="${esc(EMPRESA.telefono.whatsapp)}">WhatsApp ${esc(EMPRESA.telefono.display)}</a> · <a href="mailto:${esc(EMPRESA.email)}">${esc(EMPRESA.email)}</a> · ${esc(EMPRESA.direccion.completa)}</p>`

const envolver = (html) => `<main data-seo style="max-width:1100px;margin:0 auto;padding:120px 20px 40px;line-height:1.5">${html}</main>`

function noEncontrada(ruta, mensaje) {
  return {
    estado: 404,
    titulo: tituloDe('Página no encontrada'),
    descripcion: mensaje,
    canonica: null,
    robots: 'noindex, follow',
    cuerpo: envolver(`<h1>Página no encontrada</h1><p>${esc(mensaje)}</p><p><a href="/productos">Ver todos los productos</a></p>`),
    ruta,
  }
}

/** Descripcion de la ficha: la misma frase que pone la tienda (src/paginas/Producto.jsx). */
function descripcionFicha(item, moneda) {
  const precio = item.precio !== null ? `${formatoPrecio(item.precio, moneda)} con IVA. ` : ''
  return `${item.nombre}${item.marca ? ` de ${item.marca}` : ''}. ${precio}Envío a todo el país y asesoramiento técnico.`
}

/** Ficha de producto: null si no hay catalogo (se sirve la SPA sin tocar). */
/*
 * Web anterior (WordPress/WooCommerce): Google todavia tiene sus URLs
 * (/producto/<slug-viejo>/, /product/<slug>/, /categoria-producto/<a>/<b>/).
 * Decision de la empresa (18/12/2026): todo lo viejo va a la web nueva con 301.
 * Una ficha vieja va, en este orden, a:
 *   1. la ficha cuyo SKU tenia en la web vieja (TABLA_VIEJA, armada con su copia);
 *   2. la unica ficha nueva que empieza con el mismo nombre;
 *   3. la ficha mas parecida por palabras y codigos de modelo, solo si gana
 *      claro y el nombre viejo dice algo (3+ palabras o una medida/modelo):
 *      nunca se elige entre dos casi iguales;
 *   4. la busqueda del catalogo con las palabras del nombre viejo.
 */
const VACIAS = new Set(['de', 'del', 'para', 'con', 'a', 'y', 'el', 'la', 'los', 'las', 'en', 'por', 'tipo', 'c', 'p', 's'])
const palabras = (texto) => slugify(texto).split('-').filter((t) => t && !VACIAS.has(t))
const peso = (t) => (/\d/.test(t) ? 2 : 1)
const suma = (lista) => lista.reduce((n, t) => n + peso(t), 0)
const palabrasDeFicha = new WeakMap()
const PARECIDO_MINIMO = 0.85
const VENTAJA_MINIMA = 0.2

function parecido(viejas, item) {
  let nuevas = palabrasDeFicha.get(item)
  if (!nuevas) {
    nuevas = [...new Set(palabras(`${item.nombre} ${item.sku}`))]
    palabrasDeFicha.set(item, nuevas)
  }
  const enNueva = new Set(nuevas)
  const comun = suma(viejas.filter((t) => enNueva.has(t)))
  return 0.75 * (comun / suma(viejas)) + 0.25 * (comun / (suma(nuevas) || 1))
}

/** La ficha nueva claramente mas parecida a un slug viejo, o null. */
export function masParecido(cat, slugViejo) {
  const variantes = [slugViejo, slugViejo.replace(/-\d+$/, '')]
    .map((v) => [...new Set(palabras(v))])
    .filter((v) => v.length >= 3 || v.some((t) => /\d/.test(t)))
  if (!variantes.length) return null
  let primero = { puntos: 0, item: null }
  let segundo = 0
  for (const item of cat.items) {
    const puntos = Math.max(...variantes.map((v) => parecido(v, item)))
    if (puntos > primero.puntos) {
      segundo = primero.puntos
      primero = { puntos, item }
    } else if (puntos > segundo) segundo = puntos
  }
  return primero.puntos >= PARECIDO_MINIMO && primero.puntos - segundo >= VENTAJA_MINIMA ? primero.item : null
}

export function productoViejo(cat, slugViejo) {
  const base = slugify(slugViejo)
  const sku = TABLA_VIEJA[base]
  if (sku && cat.porSku.get(slugify(sku))) return cat.porSku.get(slugify(sku))
  const variantes = [...new Set([base, base.replace(/-\d+$/, '')])].filter(Boolean)
  for (const v of variantes) {
    const exacto = cat.porSlug.get(v)
    if (exacto) return exacto
    const candidatos = cat.items.filter((it) => it.slug.startsWith(`${v}-`) || slugify(it.nombre) === v)
    if (candidatos.length === 1) return candidatos[0]
  }
  return masParecido(cat, base)
}

/** Ficha vieja sin equivalente: a la busqueda del catalogo con sus palabras. */
const busquedaDe = (slugViejo) => {
  // "-2", "-3" al final despues de una palabra = copia de WooCommerce, no una medida
  const q = palabras(slugify(slugViejo).replace(/([a-z]{3,})-\d$/, '$1')).join(' ')
  return q ? `/productos?q=${encodeURIComponent(q)}` : '/productos'
}

/** /product/<slug>/ de la web vieja: a la ficha nueva o 404. */
export function paginaProductoVieja(cat, slug) {
  const item = cat.porSlug.get(slug) || productoViejo(cat, slug)
  return { redirigir: item ? enlaceProducto(item.slug) : busquedaDe(slug) }
}

/** /categoria-producto/<a>/<b>/ de la web vieja: a la categoria nueva, o al catalogo. */
export function categoriaVieja(cat, segmentos) {
  const s = segmentos.map((x) => slugify(x)).filter(Boolean)
  const ultimo = s.at(-1)
  const probables = [s.join('-'), ultimo, LINEAS_VIEJAS[ultimo], LINEAS_VIEJAS[s[0]]].filter(Boolean)
  const directa = probables.find((c) => cat.conteo.has(c))
  if (directa) return { redirigir: enlaceCategoria(directa) }
  const terminadas = ultimo ? [...cat.conteo.keys()].filter((k) => k.endsWith(`-${ultimo}`)) : []
  return { redirigir: enlaceCategoria(terminadas.length === 1 ? terminadas[0] : null) }
}

export function paginaProducto(cat, slug) {
  const item = cat.porSlug.get(slug)
  if (!item) {
    if (!slugify(slug)) return noEncontrada(enlaceProducto(slug), 'El producto no existe o ya no está publicado.')
    const viejo = productoViejo(cat, slug)
    return { redirigir: viejo ? enlaceProducto(viejo.slug) : busquedaDe(slug) }
  }
  const ruta = enlaceProducto(item.slug)
  const disp = DISPONIBILIDAD[item.disponibilidad]
  const precio = item.precio !== null ? formatoPrecio(item.precio, cat.moneda) : null
  const pesos = item.precio !== null && item.precioPesos != null ? formatoPrecio(item.precioPesos, 'ARS') : null
  const m = migas(cat, item.ruta, { nombre: item.nombre, ruta })
  const descripcion = descripcionFicha(item, cat.moneda)
  const producto = {
    '@type': 'Product',
    '@id': `${url(ruta)}#producto`,
    name: item.nombre,
    url: url(ruta),
    sku: item.sku || undefined,
    description: item.descripcion || descripcion,
    image: item.imagen || undefined,
    brand: item.marca ? { '@type': 'Brand', name: item.marca } : undefined,
    mpn: item.sku && MARCAS_CON_MPN.test(item.marca || '') ? item.sku : undefined,
    category: item.ruta.length ? item.ruta.map((s) => nombreCategoria(cat, s)).join(' > ') : undefined,
    offers:
      item.precio !== null
        ? {
            '@type': 'Offer',
            url: url(ruta),
            priceCurrency: pesos ? 'ARS' : cat.moneda,
            price: (pesos ? item.precioPesos : item.precio).toFixed(2),
            availability: disp.esquema,
            itemCondition: 'https://schema.org/NewCondition',
            seller: VENDEDOR,
          }
        : undefined,
  }
  const cuerpo = envolver(
    [
      m.html,
      `<h1>${esc(item.nombre)}</h1>`,
      item.imagen ? `<img src="${esc(item.imagen)}" alt="${esc(item.nombre)}" width="400" height="400" style="max-width:100%;height:auto">` : '',
      `<p>${[item.marca && `Marca: ${esc(item.marca)}`, item.sku && `Código: ${esc(item.sku)}`].filter(Boolean).join(' · ')}</p>`,
      `<p>${precio ? `Precio: <strong>${esc(precio)}</strong> con IVA` : 'Precio: consultar'}${pesos ? ` (en pesos: <strong>${esc(pesos)}</strong> con IVA, al cambio del día)` : ''}</p>`,
      item.descripcion ? `<p>${esc(item.descripcion)}</p>` : '',
      contacto(),
    ].join('')
  )
  return {
    estado: 200,
    titulo: tituloDe(nombreConCodigo(item.nombre, item.sku, item.marca)),
    descripcion,
    canonica: url(ruta),
    imagen: item.imagen,
    tipoOg: 'product',
    esquema: { '@context': 'https://schema.org', '@graph': [producto, m.esquema] },
    cuerpo,
    ruta,
  }
}

const TOPE_LISTA = 200

/** /productos y /productos/:categoria. `redirigir` para los links viejos de linea. */
export function paginaCategoria(cat, slug) {
  if (slug && !cat.conteo.has(slug)) {
    const destino = LINEAS_VIEJAS[slug]
    if (destino && cat.conteo.has(destino)) return { redirigir: enlaceCategoria(destino) }
    return categoriaVieja(cat, [slug])
  }
  const ruta = enlaceCategoria(slug)
  const nombre = slug ? nombreCategoria(cat, slug) : 'Productos'
  const cadena = slug ? rutaDeCategoria(cat.indice, slug) : []
  const m = migas(cat, cadena.slice(0, -1), slug ? { nombre, ruta } : null)
  const subcategorias = [...cat.indice.values()].filter((c) => (c.padre || null) === (slug || null) && cat.conteo.has(c.slug))
  const items = slug ? cat.items.filter((it) => it.ruta.includes(slug)) : []
  const lista = items.slice(0, TOPE_LISTA)
  const descripcion = slug
    ? `${cadena.map((s) => nombreCategoria(cat, s)).join(' › ')}: ${items.length} productos de la tienda de ${SITIO.nombre}. Envío a todo el país y asesoramiento técnico.`
    : `Catálogo de ${SITIO.nombre}: videovigilancia, control de accesos, alarmas, redes y energía. Envío a todo el país y asesoramiento técnico.`
  const cuerpo = envolver(
    [
      m.html,
      `<h1>${esc(nombre)}</h1>`,
      subcategorias.length
        ? `<ul>${subcategorias.map((c) => `<li><a href="${esc(enlaceCategoria(c.slug))}">${esc(c.nombre)}</a> (${cat.conteo.get(c.slug)})</li>`).join('')}</ul>`
        : '',
      lista.length
        ? `<ul>${lista
            .map((it) => {
              const precio = it.precio !== null ? ` — ${esc(formatoPrecio(it.precio, cat.moneda))} con IVA` : ''
              return `<li><a href="${esc(enlaceProducto(it.slug))}">${esc(it.nombre)}</a>${precio}</li>`
            })
            .join('')}</ul>`
        : '',
      contacto(),
    ].join('')
  )
  const grafo = [
    { '@type': 'CollectionPage', '@id': url(ruta), name: nombre, url: url(ruta), description: descripcion },
    ...(slug ? [m.esquema] : []),
  ]
  if (lista.length) {
    grafo.push({
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: lista.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: url(enlaceProducto(it.slug)), name: it.nombre })),
    })
  }
  return {
    estado: 200,
    titulo: tituloDe(nombre),
    descripcion,
    canonica: url(ruta),
    tipoOg: 'website',
    esquema: { '@context': 'https://schema.org', '@graph': grafo },
    cuerpo,
    ruta,
  }
}

/** sitemap.xml: home, institucionales, categorias con productos y fichas. */
export function sitemap(cat) {
  const dia = cat?.actualizado ? String(cat.actualizado).slice(0, 10) : null
  const lastmod = dia ? `<lastmod>${dia}</lastmod>` : ''
  const rutas = [
    '/',
    ...SITIO.institucionales,
    '/productos',
    ...(cat ? [...cat.conteo.keys()].map(enlaceCategoria) : []),
  ]
  const fichas = cat ? cat.items.map((it) => enlaceProducto(it.slug)) : []
  const entrada = (ruta, conFecha) => `<url><loc>${esc(url(ruta))}</loc>${conFecha ? lastmod : ''}</url>`
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rutas.map((r) => entrada(r, false)),
    ...fichas.map((r) => entrada(r, true)),
    '</urlset>',
  ].join('\n')
}

/* ------------------------------------------------------------ respuesta */

/** index.html de la SPA, pedido sin encabezados condicionales (nunca un 304 vacio). */
export async function indexHtml(context) {
  return context.env.ASSETS.fetch(new Request(new URL('/', context.request.url)))
}

/** Reescribe el index.html de la SPA con la pagina armada. */
export function aplicar(respuesta, pagina) {
  const contenido = (valor) => ({ element: (e) => e.setAttribute('content', valor) })
  const quitar = { element: (e) => e.remove() }
  let r = new HTMLRewriter()
    .on('title', { element: (e) => e.setInnerContent(pagina.titulo) })
    .on('meta[name="description"]', contenido(pagina.descripcion))
    .on('meta[property="og:title"]', contenido(pagina.titulo))
    .on('meta[property="og:description"]', contenido(pagina.descripcion))
    .on('meta[name="twitter:title"]', contenido(pagina.titulo))
    .on('meta[name="twitter:description"]', contenido(pagina.descripcion))
    .on('link[rel="canonical"]', quitar)
    .on('meta[property="og:url"]', quitar)
  if (pagina.robots) r = r.on('meta[name="robots"]', contenido(pagina.robots))
  if (pagina.tipoOg) r = r.on('meta[property="og:type"]', contenido(pagina.tipoOg))
  if (pagina.imagen) {
    r = r
      .on('meta[property="og:image"]', contenido(pagina.imagen))
      .on('meta[name="twitter:image"]', contenido(pagina.imagen))
      .on('meta[property="og:image:width"]', quitar)
      .on('meta[property="og:image:height"]', quitar)
      .on('meta[property="og:image:type"]', quitar)
      .on('meta[property="og:image:alt"]', contenido(pagina.titulo))
  }
  const cabeza = [
    pagina.canonica ? `<link rel="canonical" href="${esc(pagina.canonica)}" data-seo>` : '',
    pagina.canonica ? `<meta property="og:url" content="${esc(pagina.canonica)}" data-seo>` : '',
    pagina.esquema ? `<script type="application/ld+json" data-seo>${jsonLd(pagina.esquema)}</script>` : '',
  ].join('')
  r = r
    .on('head', { element: (e) => e.append(cabeza, { html: true }) })
    .on('#root', { element: (e) => e.setInnerContent(pagina.cuerpo, { html: true }) })
  const transformada = r.transform(respuesta)
  const headers = new Headers(transformada.headers)
  headers.delete('ETag')
  headers.set('Content-Type', 'text/html; charset=utf-8')
  headers.set('Cache-Control', 'public, max-age=300')
  return new Response(transformada.body, { status: pagina.estado, headers })
}

/* ------------------------------------------------- paginas sin catalogo */

/** Inicio e institucionales: titulo propio y texto en el HTML, sin ejecutar JavaScript. */
export function paginaFija({ ruta, titulo, descripcion, h1, parrafos, preguntas = [], enlaces = [] }) {
  const cuerpo = envolver(
    [
      `<h1>${esc(h1)}</h1>`,
      ...parrafos.map((t) => `<p>${esc(t)}</p>`),
      preguntas.length
        ? `<h2>Preguntas frecuentes</h2>${preguntas.map(({ p, r }) => `<h3>${esc(p)}</h3><p>${esc(r)}</p>`).join('')}`
        : '',
      enlaces.length ? `<ul>${enlaces.map(([href, texto]) => `<li><a href="${esc(href)}">${esc(texto)}</a></li>`).join('')}</ul>` : '',
      contacto(),
    ].join('')
  )
  const esquema = preguntas.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: preguntas.map(({ p, r }) => ({ '@type': 'Question', name: p, acceptedAnswer: { '@type': 'Answer', text: r } })),
      }
    : null
  return { estado: 200, titulo, descripcion, canonica: url(ruta), tipoOg: 'website', esquema, cuerpo, ruta }
}

/** Sin revalidar quedaria un index.html viejo apuntando a archivos que ya no existen. */
export async function servirFija(context, pagina) {
  const respuesta = aplicar(await indexHtml(context), pagina)
  respuesta.headers.set('Cache-Control', 'public, max-age=0, must-revalidate')
  return respuesta
}

/**
 * Handler comun: bot no autorizado -> 403; sin catalogo -> la SPA tal cual
 * (index.html con 200: con public/404.html, context.next() daria 404);
 * "/ruta/" -> 301 a "/ruta" (una sola URL por pagina).
 */
export async function servir(context, armar) {
  const rechazo = rechazoDeBot(context.request)
  if (rechazo) return rechazo
  const cat = await leerCatalogo(context.env)
  if (!cat) return indexHtml(context)
  const pedido = new URL(context.request.url)
  try {
    const pagina = armar(cat)
    if (pagina.redirigir) return Response.redirect(new URL(pagina.redirigir, pedido).toString(), 301)
    if (pagina.estado === 200 && pedido.pathname.length > 1 && pedido.pathname.endsWith('/')) {
      return Response.redirect(new URL(pedido.pathname.replace(/\/+$/, '') + pedido.search, pedido).toString(), 301)
    }
    return aplicar(await indexHtml(context), pagina)
  } catch (error) {
    console.error('[seo] No se pudo armar la pagina:', error?.message || error)
    return indexHtml(context)
  }
}
