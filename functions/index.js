/** GET / — el inicio con su texto y sus preguntas en el HTML (ver functions/_seo.js). */
import { PREGUNTAS } from '../src/datos/preguntas.js'
import { paginaFija, servirFija } from './_seo.js'

const PAGINA = {
  ruta: '/',
  titulo: 'REDVISION | Importamos tecnología, vendemos soluciones',
  descripcion:
    'Importamos tecnología, vendemos soluciones: videovigilancia, control de accesos, detección de intrusión, redes y energía. Precios a la vista, envíos a todo el país y asesoramiento técnico.',
  h1: 'REDVISION: importamos tecnología, vendemos soluciones',
  parrafos: [
    'Importadores de seguridad electrónica: videovigilancia, control de accesos, detección de intrusión, redes y energía.',
    'Venta mayorista y minorista para instaladores, integradores y revendedores, con envíos a todo el país y retiro en Virrey Cevallos 784, Monserrat, CABA.',
  ],
  preguntas: PREGUNTAS,
  enlaces: [
    ['/productos', 'Ver todos los productos'],
    ['/empresa', 'La empresa'],
    ['/contacto', 'Contacto'],
  ],
}

export const onRequestGet = (context) => servirFija(context, paginaFija(PAGINA))
