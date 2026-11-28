/**
 * Sello «HIK Tech Ambassador» de Hikvision.
 * -----------------------------------------------------------------------
 * REDVISION es una de las cuatro empresas de Argentina con la distinción Hik
 * Tech Ambassador de Hikvision. El sello es un logo vectorial puro (todo en
 * trazos, sin texto): public/marcas/hik-tech-ambassador-oro.svg y -negro.svg.
 * Al ser un solo dibujo, el navegador no puede desalinear letras y formas
 * según en qué fracción de píxel caiga (28/11).
 *
 *   oro    placa dorada, letras negras, pastilla HIK plateada (tema claro)
 *   negro  placa negra, letras doradas (tema oscuro)
 *
 * Los SVG los genera scripts/logo_ambassador.py desde Montserrat (OFL) y el
 * wordmark oficial de Hikvision: «HIK» con sus letras, la segunda «a» de
 * Ambassador como objetivo, con el alto exacto de la tinta de la «o».
 * tono="oro" | "negro" fuerza una versión; por defecto sigue al tema.
 */
export default function SelloAmbassador({ empresa = 'REDVISION', className = '', compacto = false, tono = 'auto' }) {
  const titulo = `${empresa} es Hik Tech Ambassador oficial de Hikvision: una de las cuatro empresas de Argentina con esta distinción`
  const clases = ['hik-embajador', compacto && 'hik-embajador--compacto', tono !== 'auto' && `hik-embajador--${tono}`, className]
  return (
    <span className={clases.filter(Boolean).join(' ')} title={titulo} role="img" aria-label={titulo}>
      <img className="hik-embajador__oro" src="/marcas/hik-tech-ambassador-oro.svg" alt="" width="297" height="108" decoding="async" />
      <img className="hik-embajador__negro" src="/marcas/hik-tech-ambassador-negro.svg" alt="" width="297" height="108" decoding="async" />
    </span>
  )
}
