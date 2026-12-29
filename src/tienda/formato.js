const ARS_ENTERO = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const ARS_CENTAVOS = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/* Dolares: siempre a centavos, con el simbolo del rubro ("U$D 1.234,56") */
const USD_CENTAVOS = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const SIMBOLO_USD = 'U$D\u00a0'

/**
 * Precio para mostrar. El calculo real lo hace siempre el servidor.
 *
 * `moneda` es la del catalogo (`catalogo.datos.moneda`): 'USD' desde el 02/12
 * (todo lo que no es MercadoLibre se vende en dolares + IVA al cambio del dia)
 * o 'ARS' si el ERP todavia no manda los precios en dolares (como antes).
 */
export function formatoPrecio(valor, moneda = 'ARS') {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return null
  if (moneda === 'USD') return `${SIMBOLO_USD}${USD_CENTAVOS.format(valor)}`
  return Number.isInteger(valor) ? ARS_ENTERO.format(valor) : ARS_CENTAVOS.format(valor)
}

/** Texto plano para buscar: sin mayusculas ni tildes. */
export function normalizarTexto(texto = '') {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

export function slugify(texto = '') {
  return normalizarTexto(texto)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Precio que se muestra y con el que se filtra y ordena: el sin IVA que manda
 * el ERP (`netPrice`) y, si no vino, el final con IVA (respaldo honesto). El
 * navegador nunca calcula IVA: las alicuotas varian (10,5 % y 21 %).
 */
export function precioVisible(producto) {
  return producto?.precioSinIva ?? producto?.precio ?? null
}

/** Importe a centavos enteros, para sumar sin errores de coma flotante. */
export const aCentavos = (valor) => Math.round(valor * 100)

/**
 * Precio partido para mostrar los centavos chicos y arriba ($ 81.405⁷⁹):
 * { texto, entero, centavos }. `texto` es el precio completo, para lectores
 * de pantalla. null sin valor.
 */
export function partesPrecio(valor, moneda = 'ARS') {
  const texto = formatoPrecio(valor, moneda)
  if (!texto) return null
  const usd = moneda === 'USD'
  if (!usd && Number.isInteger(valor)) return { texto, entero: texto, centavos: null }
  const partes = (usd ? USD_CENTAVOS : ARS_CENTAVOS).formatToParts(valor)
  const i = partes.findIndex((x) => x.type === 'decimal')
  if (i < 0) return { texto, entero: texto, centavos: null }
  return {
    texto,
    entero: `${usd ? SIMBOLO_USD : ''}${partes.slice(0, i).map((x) => x.value).join('')}`,
    centavos: partes.slice(i + 1).map((x) => x.value).join(''),
  }
}

const MARCAS_CON_CODIGO = /^(dahua|hikvision)$/i

/** Nombre de la ficha con el codigo de modelo del fabricante al final (titulos para buscadores). */
export function nombreConCodigo(nombre, sku, marca) {
  if (!sku || !MARCAS_CON_CODIGO.test(marca || '') || slugify(nombre).includes(slugify(sku))) return nombre
  return `${nombre} ${sku}`
}
