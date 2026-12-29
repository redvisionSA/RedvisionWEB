/** GET /contacto — titulo propio y datos de contacto en el HTML (ver functions/_seo.js). */
import { EMPRESA } from '../src/datos/empresa.js'
import { paginaFija, servirFija } from './_seo.js'

const PAGINA = {
  ruta: '/contacto',
  titulo: 'Contacto | REDVISION',
  descripcion:
    'Contacto de REDVISION: WhatsApp 11 5990-9384, ventas@redvision.com.ar y local en Virrey Cevallos 784, Monserrat, CABA. Lunes a viernes de 9 a 18 y sábados de 9 a 13.',
  h1: 'Contacto',
  parrafos: [
    `${EMPRESA.direccion.completa}. Lunes a viernes de 9 a 18 y sábados de 9 a 13.`,
    'Escríbanos por WhatsApp o por correo: un asesor confirma precio, disponibilidad y envío a todo el país.',
  ],
  enlaces: [['/productos', 'Ver todos los productos']],
}

export const onRequestGet = (context) => servirFija(context, paginaFija(PAGINA))
