/**
 * /w/<red>: un enlace por red social o QR; todos abren el mismo WhatsApp, con el mensaje escrito.
 * Cuenta desde el navegador (evento `link_red`): los robots y las vistas previas de enlaces no corren
 * JavaScript, así que no suman. Los destinos son fijos: no es una redirección abierta.
 */
import EMPRESA from '../../src/datos/empresa.js'

const REDES = {
  instagram: 'los encontré en Instagram',
  facebook: 'los encontré en Facebook',
  tiktok: 'los encontré en TikTok',
  youtube: 'los encontré en YouTube',
  linkedin: 'los encontré en LinkedIn',
  maps: 'los encontré en Google Maps',
  local: 'les escribo desde el QR del local',
}

/* Para meter en un <script> sin que un valor pueda cerrarlo. */
const json = (valor) => JSON.stringify(valor).replace(/</g, '\\u003c')

export function pagina(red, origen, analytics = EMPRESA.analytics) {
  const numero = EMPRESA.telefono.tel.replace(/\D/g, '')
  const destino = `https://wa.me/${numero}?text=${encodeURIComponent(`Hola ${EMPRESA.nombre}, ${REDES[red]}`)}`
  const contar = analytics
    ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${analytics}"></script>
<script>
window.dataLayer = window.dataLayer || []
function gtag(){dataLayer.push(arguments)}
gtag('js', new Date())
gtag('set', { page_location: ${json(`${origen}/w/${red}?utm_source=${red}&utm_medium=social`)} })
gtag('config', ${json(analytics)}, { send_page_view: false })
gtag('event', 'link_red', { red: ${json(red)}, marca: ${json(EMPRESA.nombre)}, event_callback: ir })
setTimeout(ir, 1500)
</script>`
    : '<script>ir()</script>'
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>WhatsApp de ${EMPRESA.nombre}</title>
<script>var fue;function ir(){if(fue)return;fue=true;location.replace(${json(destino)})}</script>
${contar}
</head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:3rem 1rem">
<p><a href="${destino}">Abrir el WhatsApp de ${EMPRESA.nombre}</a></p>
</body>
</html>`
}

export function onRequestGet({ params, request }) {
  const red = String(params.red).toLowerCase()
  if (!Object.hasOwn(REDES, red)) return new Response('No encontrado', { status: 404 })
  return new Response(pagina(red, new URL(request.url).origin), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  })
}
