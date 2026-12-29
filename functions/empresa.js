/** GET /empresa — titulo propio y texto en el HTML (ver functions/_seo.js). */
import { paginaFija, servirFija } from './_seo.js'

const PAGINA = {
  ruta: '/empresa',
  titulo: 'La empresa | REDVISION',
  descripcion:
    'REDVISION: importamos tecnología, vendemos soluciones. Empresa importadora con amplia trayectoria en el mercado argentino. Venta mayorista y minorista, y una atención al cliente que es nuestro mayor diferencial.',
  h1: 'La empresa: tecnología sin límites',
  parrafos: [
    'Importamos tecnología, vendemos soluciones: con amplia trayectoria en el mercado argentino, armamos la solución que cada cliente necesita. Nuestro mayor diferencial: la atención al cliente.',
    'Venta mayorista y minorista de videovigilancia, control de accesos, detección de intrusión, redes y energía, con asesoramiento técnico y formación para instaladores.',
  ],
  enlaces: [
    ['/productos', 'Ver todos los productos'],
    ['/contacto', 'Contacto'],
  ],
}

export const onRequestGet = (context) => servirFija(context, paginaFija(PAGINA))
