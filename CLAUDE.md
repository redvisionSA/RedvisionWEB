# REDVISION Web — memoria del proyecto

Tienda en línea de REDVISION (seguridad electrónica, Argentina) con lo institucional en pestañas
propias. Rama `ecommerce` (12/11/2026): el inicio es la tienda; el robot, el video y el vidrio se
conservan. Ver sección "Tienda".

- Repo: `github.com/redvisionSA/RedvisionWEB`, rama `main`. Último commit al exportar: `46f73b7`.
- Producción: https://redvision.com.ar y `www` = **Cloudflare Pages, proyecto `redvision-web`**
  (cuenta tecnol.redvision, desde el 16/10). **Subida directa, sin Git conectado: un push a `main` NO
  publica.** Se publica con:
  `npm run build && npx wrangler pages deploy dist --project-name redvision-web --branch main`
  (desde la raíz del repo: sube `dist/` y compila `functions/`; pide `wrangler login` la primera vez).
  Variables del proyecto (Settings → Variables and secrets): `RESEND_API_KEY` y las opcionales de
  `.env.example`. Vercel (`redvision-maqueta.vercel.app`) sigue publicando cada push a `main`, pero ya
  no tiene el dominio.
- Stack: Vite 5 + React 18 + Tailwind 3 + React Three Fiber (`three` 0.169). ESM (`"type": "module"`).
- Comandos: `npm run dev` (5173), `npm run build`, `npm run probar` (pruebas de `api/pedido.js`). Las funciones de `api/` **no corren en `npm run dev`**:
  probarlas con `npx wrangler pages dev dist` (el mismo runtime de producción). En Pages las expone
  `functions/` (`functions/_vercel.js` adapta la firma `(req, res)` de `api/`; la lógica vive una sola vez
  en `api/` y las variables llegan por `req.env`).

## Leer primero
`README.md` es la documentación técnica detallada (material Liquid Glass, copy y registro; el robot 3D
que describe ya no existe, ver «El Lente 3D»). **Está desactualizado en lo siguiente; lo que
dice este archivo manda:**

| README dice | Realidad hoy |
|---|---|
| §8 `IntroCinematica` con zoom del robot | **Eliminada.** Ahora `PantallaCarga.jsx` (loader con carrusel de mensajes) tapa la página hasta que video + robot + fuentes están listos (`App.jsx`: `listo`, techo de 7 s, piso de 380 ms). Video y robot cargan en paralelo desde el primer render. No hay `sessionStorage` ni snapshot. |
| §1/§2 el rojo tiñe cada tesela | Rojo = **acento puntual** (CTA, estado activo, una palabra por titular). Bloom, canto lenticular, eyebrows y números son **grafito** (`--rv-ink`, `--glass-bloom`, `--glass-prisma-b`). Pedido de dirección: "demasiado rojo". |
| §3 velo al 78 %, vidrio casi opaco | Clear mode: `--scrim` 0.4, `--glass-bg` 0.34, blur 38 px (el video se ve a través del vidrio). El texto se sostiene con halo blanco (`.text-onglass`, `.rv-muted`), no con sombra oscura. |
| §4 comparador Full-color sobre SVG | `TileFullColor`: **divisor deslizante** (no lente circular; se probó y se descartó por mal mapeo) sobre la foto real `public/full-color-real.webp` (Caminito, La Boca). Capa base con filtro IR verdoso + scanlines + viñeta + grano + OSD "REC · CAM 04 · IR". Si falta la foto cae al SVG `EscenaNocturna`. Ocupa su propia fila de 12 columnas. |
| §12 arrastre del robot con el dedo | **No hay arrastre**: el lienzo usa `touch-action: pan-y` para no secuestrar el scroll. En táctil manda el **giroscopio** (auto en Android; iOS pide permiso con un botón). |
| §15 "conectar formulario" pendiente | Hecho: `api/contacto.js` (ver Infra). |
| Paleta estricta blanco/negro/rojo | Sigue vigente, con **dos excepciones deliberadas**: el dorado del sello HIK Tech Ambassador (`.hik-embajador`, sobre placa negra propia) y el verde del filtro IR del comparador de visión nocturna a color. La insignia `.rv-fullcolor-badge` ya no cita ningún wordmark (28/11): blanco con texto rojo. |

## Infra y despliegue
- **Cloudflare Pages** (`redvision-web`): dominios `redvision.com.ar`, `www.redvision.com.ar` y
  `redvision-web.pages.dev`. Antes del 16/10 el dominio apuntaba a Vercel; ese proyecto quedó solo con
  su URL `.vercel.app`.
- **Cloudflare** (zona `redvision.com.ar`, DNS completo). **No tocar**: MX `mail.redvision.com.ar`, TXT (SPF hostmar, brevo-code,
  google-site-verification, DMARC, DKIM brevo/mail), ni los subdominios del servidor en la nube
  (`ftp`, `mail`, `autoconfig`, `autodiscover`, `tech`, `lista-*` y sus `www.*`, todos → `66.97.35.140`).
- **Correo de pedidos** (`api/pedido.js`; el formulario de contacto se eliminó el 13/11): envía por **Resend** a
  `ecommerce2.redvision@gmail.com` con `reply_to` = cliente y honeypot `_hp`. Requiere en el proyecto de Pages
  `RESEND_API_KEY` (obligatoria), `RESEND_FROM` y `CONTACTO_EMAIL_DESTINO` (opcionales); ver `.env.example`.
  **Estado de la key al exportar: desconocido** (estaba pendiente de crear la cuenta). Sin key el
  formulario muestra un error controlado, nunca un falso "enviado". Sin `RESEND_FROM` sale desde
  `onboarding@resend.dev`; para producción hay que verificar el dominio en Resend (cuidado: agregar
  registros DNS de Resend en Cloudflare **no** debe pisar el SPF existente: se fusiona en un solo TXT).
- `src/datos/empresa.js` es la fuente única de teléfono, WhatsApp, correo, dirección, horarios y redes
  (`redes.tienda` apunta a `/productos`; Mercado Shops cerró. El teléfono público es el 11 5990-9384: el de gremio no va en la web). El JSON-LD de `index.html` es manual.
- Contacto: el teléfono se muestra como botón WhatsApp (`wa.me`) y el correo como botón que abre el
  compositor de Gmail con el destinatario cargado.

## Qué NO se puede romper (interactivo)
- **El Lente 3D** (27/11, reemplaza al robot de Dahua; `LenteRedvision.jsx`): el isotipo de REDVISION hecho
  instrumento óptico (v2, 27/11: rombo de aluminio mecanizado con chaflanes pulidos y un canal con la
  línea roja, **cerrado como el logo oficial** (decisión del usuario, 27/11: nada de esquinas abiertas ni piezas sueltas);
  barril escalonado con moleteado, anillo rojo, tornillos y el lema en relieve; vidrio doble con
  recubrimiento iridiscente; diafragma de 8 hojas; brillo blanco). `public/redvision-lente.glb`
  (97 KB, Draco; reflejos de un estudio procedural de `Lightformer`, sin descargas) lo genera `blender/lente_redvision.py` (reproducible; contrato de nodos y ángulos del
  diafragma en su encabezado; `blender/renders/` para presentaciones). Interacción: el `OJO` sigue cursor o
  giroscopio (`useControlesLente`), el diafragma respira en reposo, se abre con el CTA «Ver todos los
  productos» (`atento`), toque o clic = «captura» (cierra y destella), al hacer scroll baja la mirada, un reflejo recorre el aluminio cada 7 s. Render bajo demanda, quieto con
  `prefers-reduced-motion`; si falla el GLB, `LenteProxy`. Nada de Dahua en la pieza: la marca es REDVISION.
- **Liquid Glass**: tokens en `src/index.css` (`:root` / `html.dark`), primitiva `GlassPanel` con
  `data-vidrio` por `IntersectionObserver` (el `backdrop-filter` solo vive cerca del viewport: perf).
  Respeta `prefers-reduced-transparency` / `-motion`.
- Video de fondo + modo vigilancia (lente, solo con cursor), dock magnificado del `Navbar`, selector de
  catálogo, contadores, cinta de reseñas, mapa con activación por clic, tema (siempre arranca en clear).
- Reglas táctiles: nunca `touch-action: none` sobre bloques grandes; objetivos ≥ 44 px; inputs a 16 px.
- Rendimiento: `three` (~900 KB) solo lo pide la página de inicio (chunk diferido). `vite.config.js`
  separa React en su propio chunk: si React cae dentro de `three`, toda página baja WebGL. El GLB y
  Draco se precargan desde `index.html` **solo** si la ruta es `/`. **No agregar WebGL a otras páginas**.

## Qué NO se puede romper (institucional)
- Registro profesional, tratamiento impersonal o de usted; sin voseo ni coloquialismos.
- **Multimarca sin marca de referencia (decisión del dueño, 28/11)**: REDVISION ya no muestra convenio
  ni vínculo especial con Dahua (sigue siendo distribuidor autorizado, pero el sitio no le da visibilidad
  propia). **Dahua es una marca más del catálogo** (productos, filtro de marca, cinta de marcas). Lo que
  sí se destaca: REDVISION es **Hik Tech Ambassador** de Hikvision (una de las cuatro empresas de
  Argentina con esa distinción), con el sello dorado `SelloAmbassador.jsx`. Ningún copy presenta a una
  marca como plataforma principal o de referencia, ni usa nombres comerciales de un fabricante como si
  fueran tecnologías del sitio (en lo institucional: «visión nocturna a color», «analítica de video»,
  «video HD por coaxil», nunca Full-Color, WizSense, HDCVI, DSS…). Las facetas técnicas del catálogo
  (`specs.js`) sí reconocen esos nombres porque describen productos.
  **Logo vectorial** (28/11): el sello es `public/marcas/hik-tech-ambassador-{oro,negro}.svg`, todo en trazos (sin texto, así el navegador no desalinea letras y formas); lo genera `scripts/logo_ambassador.py` con fontTools desde Montserrat 600/700 (OFL, `fonts.gstatic.com`) y `public/marcas/hikvision.svg`. **Dos versiones de la placa** (28/11): tema claro = placa dorada con letras negras y pastilla HIK
  plateada; tema oscuro = placa negra, «Ambassador» dorado, «TECH» plateado (`tono="oro"|"negro"` las
  fuerza). La segunda «a» es un objetivo con su palo recto a la derecha, del alto exacto del anillo.
  Alto mínimo 40 px (`compacto`; «TECH» ≥ 13 px): nunca achicarlo por debajo.
- **No inventar cifras** (stock, precios, métricas); las reseñas de Google van textuales
  (`public/resenas.json`).
- Orden del negocio: 1 comercialización (mayorista y minorista), 2 asesoramiento técnico, 3 formación para
  instaladores. **Los proyectos ya no son de REDVISION** (ver «IARED»).
- Paleta y jerarquía del rojo (ver tabla de arriba).

## Lenguaje visual de avisos: «OSD / visor» (Aspecto 6, 17/11)
Lo que la tienda dice se lee como el texto que una cámara sobreimprime en su imagen. **Es propio de
REDVISION: la tienda de Control Red habla otro idioma («tablero de instalador») y el ERP otro («planilla de
trabajo»). Los dos lenguajes de las tiendas ya no se comparten: al portar código de CR, además de pasar los
textos a usted, traducir la pieza** (`Señal` → `Disponibilidad`/`rv-lectura`, `Placa` → `Aviso`, tecla → botón).
- **Lectura** (`rv-lectura`, `GlifoOsd` en `piezas.jsx`): rectángulo de 2 px sin relleno, IBM Plex Mono 500 en
  mayúsculas; el glifo dice el estado por la forma. Punto REC (`rv-rec`) solo para lo que apura.
- **Botones** (`.rv-btn-primary`, `.rv-btn-glass`): rectángulo de 4 px en minúscula; principal = el único rojo;
  secundario = contorno en tinta que se invierte. Foco = esquinas de visor; mandando = línea de barrido. Nunca
  píldora, resplandor ni `scale`.
- **Aviso** (`Aviso tono=dato|ok|atencion|error`, `AvisoError`): placa gris con cuatro esquinas de visor y una
  lectura arriba («PEDIDO · NO ENVIADO»); error = esquinas y REC en rojo, `role="alert"`.
- **Lectura sobreimpresa** (`tienda/LecturaAgregado.jsx`): confirmación de agregado, vidrio ahumado arriba a la
  derecha, 3,5 s. **Superficies planas** (`.rv-solido`: radio 6 px, borde 1 px, sin sombra difusa ni subida).
- Tokens `--osd-*` y `--rv-rec` en `index.css` (`:root` y `html.dark`). La barra (dock de vidrio), el hero y la
  zona IARED no usan estas piezas.

## Tienda (rama `ecommerce`, 12/11/2026)
Decisiones del usuario: **catálogo desde el ERP en solo lectura**; **carrito a pedido** (sin cobro en
línea en la fase 1: el pedido llega por correo y se confirma por WhatsApp); **precio público visible**
(lista **GREMIO** de RV; decisión del 12/11). Mayorista y distribuidor, con inicio de sesión y Mercado Pago, fases
siguientes.

- **Precio visible SIN IVA «+ IVA» (17/11, pedido del usuario: que el número visible sea el más bajo).**
  En todo lugar con precio (tarjetas, ficha y barra fija, buscador, carrito y drawer con sugeridos,
  carruseles, favoritos, combos) el número es `precioSinIva` (= `netPrice` del ERP, en `products[]`,
  `combos[]` y `me/prices`) y al lado, en la misma línea, la lectura OSD «+ IVA» (`.rv-iva`). **Un solo
  componente: `Precio` de `piezas.jsx`** (`producto` o `valor`+`sinIva`; tamaños xs/sm/md/lg; centavos
  chicos arriba). **Lo cobrado es con IVA** (`price`): `api/pedido.js` vuelve a leer el ERP y cobra con
  IVA (el correo suma una línea informativa sin IVA); el JSON-LD y la meta de la ficha publican el precio
  con IVA. **El front nunca calcula IVA** (alícuotas de 10,5 % y 21 %): ni divide por 1,21 ni aplica
  alícuotas. Carrito: cada línea sin IVA «+ IVA» y `ResumenIva` con subtotal sin IVA, IVA (= suma con
  IVA − suma sin IVA, en centavos) y **Total con IVA**. Filtro y orden por precio usan el mismo número
  que se ve (`precioVisible` de `formato.js`). WhatsApp: «$ X + IVA». **Respaldo honesto:** si falta
  `netPrice` (ERP viejo, caché) el producto muestra su precio con IVA y la lectura «IVA incluido», y el
  resumen del carrito solo el total con IVA. `demo.js` simula `netPrice` (21 % y 10,5 %; la caja estanca
  `demo-18` sin él, para probar el respaldo).
- **En dólares + IVA (02/12/2026, decisión del dueño: todo lo que no es MercadoLibre se vende en U$D + IVA
  al cambio del día).** El ERP manda `usdSell` y `priceUsd`/`netPriceUsd` (catálogo, combos y
  `me/prices`; `docs/CATALOGO_API.md` «Moneda»). La moneda se decide **por catálogo** (`monedaDe`, igual
  en `catalogo.js` y `api/pedido.js`) y queda en `catalogo.datos.moneda`; `precio`/`precioSinIva` se
  llenan con los campos de esa moneda, así que todo lo de arriba (sin IVA «+ IVA», `ResumenIva`,
  respaldo «IVA incluido») sigue igual, en «U$D 1.234,56». **`formatoPrecio(valor, moneda)` y
  `partesPrecio(valor, moneda)` siempre con la moneda del catálogo**; `Precio` y `ResumenIva` la toman
  solos. Ficha y carrito suman «En pesos, al cambio del día (hoy U$D 1 = $ X)» con `usdSell`; el correo
  del pedido, en U$D con esa línea. La lista de un cliente con sesión se lee en la misma moneda (nunca
  se mezclan). **Un ERP sin esos campos deja todo en pesos, como antes.** `demo.js` no trae dólares
  (prueba el respaldo).

- Rutas (`react-router-dom` 6, `BrowserRouter`; `vercel.json` reescribe todo lo que no es `api/` ni
  archivo a `index.html`): `/` tienda + resumen institucional · `/productos` y `/productos/:categoria`
  (filtros en la URL: `q`, `marca`, `stock`, `orden`) · `/producto/:slug` · `/carrito` (checkout) ·
  `/favoritos` · `/cuenta` (ingreso: hoy explica que el login llega con las listas mayorista y
  distribuidor) · `/empresa` (con el mapa en `#ubicacion`) · `/iared` (`/proyectos` redirige ahí) · `/tecnologia` ·
  `/capacitaciones` · 404. **`/contacto` y su formulario se eliminaron (13/11)**: la ruta redirige a
  `/empresa#ubicacion`; las consultas van por WhatsApp con mensaje armado (`CONSULTAS` en
  `src/tienda/whatsapp.js`: asesor, mayorista, capacitación; los proyectos van por `src/datos/iared.js`). Cada página es `React.lazy`.
- **Combos de MercadoLibre** (17/11, contrato v2, aditivo): el catálogo trae `combos[]` (los aprobó una persona en el ERP, «Ofertas en la web»; precio = suma de sus productos a Gremio con IVA, calculado por el ERP). `catalogo.js` los suma como productos con `combo.componentes` (carrito, favoritos, búsqueda, categoría); la ficha lista lo que incluye; `api/pedido.js` los busca en `combos` y el correo detalla el combo. Sin enlace a ML.
- Datos: `src/tienda/catalogo.js` lee `VITE_CATALOGO_URL` (contrato en `docs/CATALOGO_API.md`). Sin
  esa variable: en dev, `src/tienda/demo.js` con la franja "Datos de demostración"; en producción, el
  endpoint del ERP `https://api-erp.redvision.com.ar/storefront/catalog` (público, no es un secreto;
  `api/pedido.js` usa el mismo por defecto). Si el ERP no responde, la tienda dice "catálogo en
  actualización". **Nunca se inventan productos, precios ni stock.**
- Estado: `src/tienda/TiendaContext.jsx` (carrito de `{id, cantidad}`, favoritos y vistos en
  `localStorage`). El navegador nunca manda precios: `api/pedido.js` los vuelve a leer del ERP, valida,
  arma el correo a ventas (Resend, mismas variables que contacto + `CATALOGO_URL`,
  `PEDIDOS_EMAIL_DESTINO`) y devuelve el número `RV-W-AAMMDD-XXXXX`. Si falla, el carrito ofrece mandar
  el pedido por WhatsApp con el detalle.
- **Búsqueda y filtros** (`src/tienda/motor.js`, `specs.js`): búsqueda tolerante (tildes, plural,
  sinónimos del rubro como bala=bullet o 4mp=4 MP, errores de tipeo con "resultados para…"), ranking
  código > nombre > marca/categoría > descripción; facetas disyuntivas con conteos (marca, tecnología,
  resolución, tipo de equipo, canales, lente, alcance IR, instalación, capacidad, puertos, categoría),
  precio con histograma y rango doble, solo con stock, chips activos, atajos, orden (relevancia,
  precio, resolución, entrega inmediata, nombre), vista grilla/lista. Todo en la URL. Las specs salen
  de `specs` del ERP y, si faltan, del texto del producto.
- **Solidez en la tienda:** en `/productos`, `/producto`, `/carrito` y `/favoritos` el `<html>` lleva
  `data-zona="tienda"` (velo del video casi opaco) y las superficies son `.rv-solido` / `.rv-sutil`
  (blanco pleno, borde 1 px, sin `backdrop-filter`). Tarjetas de producto, departamentos y beneficios
  del inicio también son sólidos. El vidrio queda para lo institucional (hero, barra, pestañas).
- Sello **«HIK Tech Ambassador»** dorado (`SelloAmbassador.jsx`, props `compacto` y `className`; estilos
  `.hik-embajador` en `index.css`; desde el 28/11 reemplaza al de «Distribuidor oficial Dahua»): barra
  (vía `PreHeader` de `Navbar.jsx`, se conserva el nombre), hero, menú móvil, pie, fichas y portada de
  Hikvision (`identidad.embajador` en `marcas.js`) y su tarjeta en la cinta de marcas.
- **Logos (17/11):** marcas en `public/marcas/` como SVG oficiales sanitizados (sin scripts, metadatos,
  ids ni fondo; viewBox al dibujo con 3 % de aire parejo): Dahua (nunca `dahua-logo.png`, borroso en 2x),
  Hikvision, Imou (vector negro con el naranja #F08C00 del logo oficial), TP-Link y Tenda. **EZVIZ sin
  logo** (`logo: null`, va el nombre): el vigente es otro y solo tenemos el viejo. `LogoMarca` mide con
  `medidaLogo` (`marcas.js`, peso visual parejo por `proporcion`), alt = nombre oficial; sin pastilla, en
  dark va sobre placa blanca (`.rv-logo-marca`). Logo propio vectorial: `redvision-logo.svg` (claro) y
  `redvision-logo-oscuro.svg` (el mismo con negros a blanco, rojo y gris intactos). `favicon.svg` = rombo
  (en dark el aro pasa a blanco), `favicon.png` y `apple-touch-icon.png` renderizados de él;
  `og-image.jpg` 1200x630 con URL absoluta. `redvision-logo.png` queda para el JSON-LD.
- **Barra en una sola fila (13/11):** logo · «Productos» (clic al catálogo, flecha o cursor: líneas y
  marcas) · «Empresa ▾» (Empresa, Proyectos, Tecnología, Capacitación) · buscador · sello HIK Tech Ambassador (xl) ·
  ingresar · favoritos · tema · carrito. En teléfono: logo · lupa (despliega el buscador) · carrito ·
  menú. Hero y páginas arrancan a ~104–124 px.
- **Inicio sin saturar (13/11):** hero con «Ver todos los productos», banda roja, **un solo carrusel
  automático** (`CarruselProductos`: avanza solo, se pausa al usarlo, quieto con reduced-motion) con
  **lo más buscado y cotizado de la semana** y **cinta automática de marcas** (`CarruselMarcas`).
  Sin departamentos ni otros rieles en el inicio: la variedad está en `/productos`.
- **Popularidad** (`src/tienda/popularidad.js`, `functions/api/evento.js`, `functions/api/populares.js`):
  el navegador avisa búsqueda elegida (1), agregado al carrito (3) y pedido (5); se cuenta una vez por
  visitante, producto y gesto por día con un hash de IP+día+sal (no se guarda la IP), últimos 7 días,
  respuesta cacheada 10 min. Base **D1** con binding `DB` (esquema `docs/popularidad.sql`) y sal
  `POPULARIDAD_SAL`. Sin la base o con menos de 4 productos rankeados, el carrusel muestra
  «Productos destacados» (el título no promete lo que no hay).
- **Buscador:** sugerencias mientras se escribe (espera 180 ms), por palabras parciales, sinónimos y
  errores de tipeo, y **por código parcial escrito como sea** («DH-IPC-HFW», «dh ipc hfw», «ipchfw»):
  se compara la consulta compactada contra el código compactado.
- **Disponibilidad visible (14/11, pedido del usuario; forma nueva el 17/11, Aspecto 6):** lectura OSD con
  glifo y texto (`Disponibilidad` en `piezas.jsx`), nunca solo color: ■ Disponible, ● REC Últimas unidades
  (parpadea tres veces y queda fijo), □ Consultar (un asesor confirma disponibilidad y plazo), ✕ Sin stock.
  En oscuro el rojo de texto pasa a `rv-red-glow` por contraste.
- **Stock con sesión (14/11):** `CuentaContext` pide `GET me/stock` al ERP para cualquier canal (al entrar y
  al volver a la pestaña si pasó un minuto) y `TiendaContext` lo superpone (`conStockDeSesion`): «3 en
  stock», «Última en stock», «+10 en stock» (el ERP topea en 10: la cantidad real nunca llega).
- **Stock, reglas del usuario (23/12):**
  - **Sin sesión no se dice nada del stock**: solo «Ingrese para ver stock» (`InvitacionStock`). Se decide en
    un solo lugar, `ocultarStock` (`catalogo.js`, lo llama `TiendaContext`): `disponibilidad` pasa a «oculta» y con
    eso no hay rótulo, cinta, avisos, filtro «Solo con stock» ni orden por entrega (un link que los trae se
    ignora). El tramo del ERP queda en `tramo` solo para no sugerir lo discontinuado (`sePuedeSugerir`).
  - **Con sesión**: cantidad del ERP («3 en stock», «+10 en stock»); sin unidades y **no** discontinuado
    (`a_pedido`) = «Consultar», se puede agregar; discontinuado sin unidades (`sin_stock`) = «Sin stock», foto
    oscurecida con **cinta roja diagonal** (`CapaSinStock`; en miniaturas de 48 px, solo oscurecida), no se agrega.
  - El HTML para buscadores (`functions/_seo.js`) no escribe el stock; el JSON-LD sí lleva `availability`, porque
    Google lo pide junto al precio.
- **Pastilla de marca de tamaño fijo** en las tarjetas (`LogoMarca uniforme`: 96×28, logo contenido).
- **Marcas** (`src/tienda/marcas.js`, `LogoMarca` en `piezas.jsx`): Dahua, Hikvision, Imou, EZVIZ, TP-Link
  y Tenda con logo oficial (`public/marcas/`, archivos de la empresa, siempre sobre blanco) y color tomado
  del archivo: Dahua **azul secundario `#326795`** (el rojo queda para Hikvision `#D71820` y los botones),
  Imou `#F08C00`, EZVIZ `#989A9C`, TP-Link `#4ACBD6`, Tenda `#E8511B`. Franja en tarjetas, ficha, filtro,
  portada de marca y cinta del inicio. Sin archivo, nombre en texto. Genéricas: nunca se nombran.
- **Similares y compatibles** (`src/tienda/similares.js`, ficha de producto): reglas fijas sobre las specs.
  Similares = misma línea, mismo tipo de equipo, nunca menos resolución/canales/capacidad ni otro sistema
  (IP vs HDCVI). Compatibles = cámara IP → NVR, switch PoE, disco; HDCVI → XVR, fuente, disco; grabador →
  disco y cámaras de su tecnología; switch → cable y cámaras IP. Si el producto no tiene entrega
  inmediata, primero «Alternativas con stock». La equivalencia de Hikvision de Kike (rama
  `crmovil/2026-11-05-equivalencias`, sin mergear) va a llegar por el ERP y tiene prioridad.
- **Categorías del ERP** (17/11): la tienda se navega por el árbol `categories` del catálogo
  (`src/tienda/categorias.js`): `/productos/<slug>` incluye a sus descendientes; menú «Productos ▾»
  (categorías con sus hijas y marcas, superficie sólida), hoja del teléfono, panel y chips del catálogo,
  migas y pie. **Orden y alias en un solo archivo: `src/datos/categorias.js`** (`PRIORIDAD`, el resto
  alfabético, `AL_FINAL` y «…-outlet» al final; sin productos no se muestra; `LINEAS_VIEJAS` redirige
  `/productos/<linea>`, `?linea=`, `?categoria=` y `?cat=`). La faceta plana «Categoría» se quitó.
- **Experiencia de compra (18/12, rama `claude/compra-rv`):** agregar desde la tarjeta no abre el cajón (alcanzan
  `LecturaAgregado` y la barra); con el producto en el carrito el botón pasa a **cantidad en la tarjeta**
  (`CantidadTarjeta`: − N +, mismo alto que «Agregar»; en 1 el menos quita). **Barra fija del carrito** en
  teléfono y tablet (`BarraCarrito.jsx`, `useBarraCarrito()`: inicio, `/productos*` y `/favoritos`, con algo en el
  carrito; unidades y total sin IVA «+ IVA», abre el cajón); WhatsApp y el aviso de prueba suben con ella y reserva
  su alto al pie. Catálogo: **cada filtro es una entrada del historial** (`setParams` sin `replace`; sin cambios no
  apila), esqueletos `TarjetaEsqueleto` con la estructura y los altos de la tarjeta (sin CLS), error con «Reintentar»
  y WhatsApp, hoja de filtros en **portal** (dentro de `<main>` quedaba debajo de la barra), con Escape, foco y fondo
  quieto. Cierre del pedido en una pantalla con los datos de la cuenta precargados (nombre, correo, documento como
  CUIT). Microanimaciones `rv-subir`/`rv-aparecer`/`rv-entrar` (180–250 ms, transform/opacity) y `rv-esqueleto`, al
  final de `index.css`; la regla global de `prefers-reduced-motion` las deja quietas. **Contraste medido** (script con
  canvas → luminancia, claro y oscuro, 1366 y 375 px): todo ≥ 6:1 salvo el blanco sobre el rojo de marca (5,22:1,
  botones principales y contadores); conteos de filtros y pasos del pedido pasaron de 45–60 % a 65–70 % de tinta.
  Ojo al medir: congelar transiciones antes (los `transition-colors` dan lecturas falsas a mitad de camino).
- Las seis líneas de `Servicios.jsx` siguen como copy institucional y criterio interno (similares,
  compatibles, venta cruzada; `src/tienda/lineas.js`), ya no como menú de la tienda.
- Las teselas institucionales se reutilizan sin cambiar su copy (`src/paginas/Institucionales.jsx`).
  `BentoCanvas.jsx` se eliminó; `TileRespaldo` pasó a `Servicios.jsx`.
- Psicología de compra, siempre con datos reales: reseñas de Google en el hero, "Últimas unidades"
  solo si el ERP lo dice, vistos recientemente, favoritos, carrito persistente ("Su carrito lo
  espera"), venta cruzada técnica ("Complete la instalación", `COMPLEMENTOS`), barra fija de compra en
  teléfono, WhatsApp flotante con el producto en el mensaje.

### IARED: los proyectos son de IARED (17/11)
REDVISION **no ofrece proyectos** (relevamiento, ingeniería, integración, instalación, puesta en marcha,
capacitación en obra, «llave en mano»). Los realiza **IARED** (marca propia, con su manual). La tienda solo le da visibilidad y deriva: bloque destacado en el inicio
(`BloqueIared`, antes de lo institucional), página `/iared` (`/proyectos` redirige ahí) y «Proyectos · IARED»
en «Empresa ▾» y en el pie. Se quitaron la tesela del departamento de proyectos (`TileProyectos`), la página
`Proyectos`, el mensaje `proyecto` de WhatsApp y las menciones en meta, OG y JSON-LD. La **capacitación para
instaladores** sigue siendo de REDVISION (`/capacitaciones`).
- Archivos: `src/datos/iared.js` (único lugar con sus datos), `src/components/Iared.jsx` (marca, botón,
  bloque), `src/paginas/Iared.jsx`.
- **Marca (manual de IARED v1.0, 17/11)**: logo oficial **con eslogan** en `public/iared/` (copiado byte a
  byte del manual tras revisar que no tiene scripts, `on*` ni referencias externas): a color sobre claro,
  negativo sobre Noche; 210–260 px de ancho (mínimo 160), 180 px en teléfonos, con resguardo de 2X debajo y a
  la derecha. Eslogan aprobado: «Inteligencia Aplicada a la Red» (`IARED.eslogan`). Colores del manual en el
  CSS de `.iared-zona` (Esmeralda, Verde IA, Verde Red, Lima, Tinta, Noche, Niebla, Menta; degradado
  esmeralda→lima a 120°, el claro sobre oscuro). Títulos y botones en **Sora** 600/700, que se pide a Google
  Fonts solo cuando aparece IARED (`useFuenteIared`); el cuerpo sigue con la fuente de la tienda.
  **Dentro de `.iared-zona` no va el rojo de REDVISION ni vidrio detrás del logo** (el manual lo prohíbe como color de apoyo de IARED); texto blanco
  solo sobre Esmeralda, Tinta o Noche.
- **A conversar (arquitectura de marca)**: el manual presenta a IARED como «división de inteligencia artificial
  de Control Red y Red Vision» y propone la firma «Una división de Control Red y Red Vision». La tienda no la
  muestra (nombraría a la otra empresa) y ya no dice «empresa independiente»: no afirma ninguna de las dos.
  Decidirlo con el CEO.
- **Contacto**: el manual no trae datos reales (la tarjeta de ejemplo usa «nombre@iared.com» y «+00 000…»).
  `url`, `whatsapp` y `email` siguen en `null`; mientras tanto, el botón abre el WhatsApp de REDVISION con
  «Hola REDVISION, quiero que IARED me contacte por un proyecto.» y la página lo avisa (`AvisoRespaldo`). Al
  completar un campo, el botón cambia solo (prioridad: sitio → WhatsApp → correo). **No inventar** dominio,
  cifras, clientes ni plazos de IARED.
  Superficie sólida propia (`.iared-panel`): blanco en modo claro, Noche en oscuro, con el radio de la tienda.
- Límite entre empresas: en `iared.js` no va nada de REDVISION ni de Control Red.

### Cuentas de clientes (13/11)
Solo clientes de los puntos de venta (Gremio, Mayorista, Distribuidor) dados de alta por el vendedor
en el ERP; no hay registro abierto. API: módulo `customer_portal` del ERP (CONTRACTS.md del backend),
base `VITE_CUENTAS_URL` (por defecto `https://api-erp.redvision.com.ar/shop/redvision`). Si el ERP
la apaga (`SHOP_ACCOUNTS_ENABLED=false` → 404) la web muestra «El acceso de clientes todavía no está
habilitado».
- Rutas (`src/paginas/Cuenta.jsx`, `noindex`, zona tienda): `/cuenta` (datos, cambiar contraseña,
  cerrar sesión) · `/cuenta/ingresar?volver=` · `/cuenta/activar?token=` (enlace de la invitación) ·
  `/cuenta/activar-codigo` (código `XXXX-XXXX` del vendedor) · `/cuenta/olvide` (contraseña y usuario:
  siempre el mismo mensaje) · `/cuenta/restablecer?token=`. Los errores muestran el `message` del ERP.
- Sesión (`src/cuenta/sesion.js`): accessToken solo en memoria; refreshToken rotativo + datos de la
  cuenta en `localStorage` (`rv-cuenta-v1`), sin cookies. **La renovación corre bajo Web Locks entre
  pestañas** y lee el refreshToken vigente justo antes de usarlo: reusar uno viejo cierra todas las
  sesiones de la cuenta en el ERP. Salir o entrar en otra pestaña se refleja por el evento `storage`.
- **Registro propio (14/11)**: `/cuenta/registrarse` en dos pasos (correo → `auth/register/start`, 202
  siempre; código de 6 números + CUIT/DNI + nombre + contraseña → `auth/register/complete` → sesión).
  Documento de un cliente con otro correo → cuenta `link: PENDING` (Gremio) hasta que el vendedor la
  aprueba en el ERP; Mi cuenta lo avisa. `username` puede ser null (entra con el correo).
- **Precios del canal (14/11)**: con sesión Mayorista o Distribuidor, `CuentaContext` lee `GET me/prices`
  y `TiendaContext` los superpone por `id` al catálogo (`conPreciosDeCanal` en `catalogo.js`): tarjetas,
  ficha, buscador, filtros, carrito y WhatsApp usan ese precio (con su `netPrice`; si su lista no lo
  trae, con IVA incluido, nunca el sin IVA de Gremio); sin precio en su lista, «Consultar
  precio»; junto al precio, «Precio Mayorista». Gremio no superpone (el público ya es Gremio). El JSON-LD
  no publica el precio del canal. `api/pedido.js` recibe el token en `Authorization` y lee del ERP
  `me` y `me/prices` (`CUENTAS_URL`, por defecto el de producción): el correo a ventas lleva el mismo
  precio y la cuenta del cliente; si el ERP no confirma la sesión, usa los públicos y lo avisa.
- **Usuario de la tienda y cuenta de prueba (18/12, contrato del ERP):** el login acepta además el **usuario de la
  tienda** (`ferreteria-lopez`, minúsculas, dígitos, punto y guion; el ERP normaliza mayúsculas): campo «Usuario»,
  ayuda «Su usuario, CUIT/DNI o correo». La cuenta suma `loginName` (string|null) y `test` (boolean); los dos pueden
  faltar (ERP viejo). Mi cuenta muestra `loginName` («Usuario») y el documento aparte, y recuerda cambiar la
  contraseña que entregó el vendedor. La sesión se identifica por `loginName || username || email`. **Cuenta de
  prueba** (`test === true`): aviso fijo en todo el sitio (`src/cuenta/AvisoPrueba.jsx`, «Cuenta de prueba: los
  pedidos no llegan a Ventas»), el carrito manda `prueba: true` y la confirmación dice «Pedido de prueba», sin
  WhatsApp a Ventas (ni en el respaldo por error). `api/pedido.js`: con `prueba: true` **o** `GET me` con
  `test: true` no hay correo a ventas ni al cliente; solo a `PEDIDOS_PRUEBA_EMAIL_DESTINO` si existe (asunto
  `[PRUEBA] …`), si no nada; responde `{ ok, prueba: true, numero: 'PRUEBA-…', moneda, total }` y no necesita
  `RESEND_API_KEY`. Pruebas con fetch simulado: **`npm run probar`** (`scripts/probar-pedido.mjs`, `node --test`).
- Barra: `BotonCuenta` en `Navbar.jsx` ocupa el lugar del ícono de persona del nav de una fila (con
  sesión muestra el nombre desde `xl` y un punto rojo debajo); en la hoja del menú es la primera entrada.
- Probar en local: ERP con `SHOP_ACCOUNTS_ENABLED=true SHOP_MAIL_MODE=log SHOP_RV_URL=http://localhost:5180`
  sobre una base descartable (nunca `rvcr_dev`), `.env.local` con `VITE_CUENTAS_URL` y Vite en 5180;
  los enlaces de los correos salen en el log del ERP. **Borrar `.env.local` antes de compilar para
  publicar** (Vite lo incrusta en el build).

### Pendientes de la tienda
1. ~~Endpoint del ERP~~: en producción desde el 13/11 (`https://api-erp.redvision.com.ar/storefront/catalog`,
   precio = lista Gremio de RV con IVA; RV todavía sin stock: todo «a pedido»).
2. `RESEND_API_KEY` en las variables del proyecto `redvision-web` de Cloudflare Pages y prueba real de
   `/api/pedido` (sin la key responden un error controlado y el carrito ofrece WhatsApp).
3b. ~~D1 para «lo más buscado»~~ **Hecho 13/11:** base D1 `redvision-web` (id `98d1c3d8-fd9a-4dcc-9ad5-87dcc7e433b4`)
   con `docs/popularidad.sql`, vinculada a producción como `DB` y con el secreto `POPULARIDAD_SAL`, por la API
   de Pages (sin `wrangler.toml`, que pasaría a mandar sobre la configuración del panel).
4. SEO por producto: prerender o SSR y `sitemap.xml` (hoy es SPA; título, descripción, canónica y
   JSON-LD `Product` se ponen en el navegador).
5. Fases 2–4 del contrato: pedido → presupuesto en el ERP, Mercado Pago, precios por perfil.

## SEO y bots (18/12/2026, `functions/_seo.js`)

- La tienda es SPA: `functions/producto/[slug].js`, `functions/productos/` y `functions/sitemap.xml.js` leen el catálogo público del ERP (memorizado 5 min por instancia) y reescriben el `index.html` con HTMLRewriter: título, descripción, canónica propia, OG con la foto, JSON-LD `Product`/`Offer`/`BreadcrumbList`/`ItemList` y un contenido mínimo en `#root` que React reemplaza. Inexistente: 404 real; línea vieja: 301. Sin catálogo: la SPA tal cual (nunca un 5xx).
- **El JSON-LD de producto lo pone solo el servidor** (`Producto.jsx` ya no agrega el suyo). `index.html` no tiene canónica fija: la ponen las Functions y `usePagina`.
- **404 reales y web vieja** (18/12): `npm run build` genera `dist/404.html` (`scripts/pagina-404.mjs`, noindex), así que toda ruta desconocida da 404 en vez de la home con 200. **Pantalla nueva de la SPA = línea nueva en `public/_redirects`** (`/ruta / 200`; con destino `/index.html` Pages responde 308). URLs de WooCommerce (decisión 18/12: **todo lo viejo redirige**): `/categoria-producto/…` y `/productos/<inexistente>` 301 a la categoría nueva o al catálogo; `/producto/<viejo>/` y `/product/…` 301 a la ficha por el SKU que tenía (`functions/_tabla-vieja.js`), por prefijo único o por parecido claro (umbral 0,85 y ventaja 0,2), y si no a `/productos?q=<palabras>`; nunca se elige entre dos casi iguales. MPN = SKU solo en Dahua y Hikvision. **Precio para Google en pesos** (decisión 18/12): la ficha muestra al lado del de dólares el final con IVA en pesos al cambio del día que calcula el ERP (`price`, `precioPesos`) y el JSON-LD lleva ese mismo con `priceCurrency: ARS` (Merchant Center pide pesos y que coincida con lo visible); nunca el precio de ML. `/registro`, `/mi-cuenta`, `/tienda`… en `_redirects`. `/ruta/` → 301 a `/ruta` en fichas y categorías.
- **Bots (decisión de la empresa):** entran Google, Bing, OAI-SearchBot y PerplexityBot (y las vistas previas de links); ningún otro. `public/robots.txt` lo declara y `rechazoDeBot` responde 403 en fichas, categorías y sitemap. Solo nombres exactos de crawlers: una palabra suelta («claude», «fetch») bloquea navegadores reales.
- Pruebas: `npm run probar` (incluye `scripts/probar-seo.mjs`); la reescritura se prueba con `npx wrangler pages dev dist`.

## Gotchas de herramientas
- El navegador integrado (`mcp__Claude_Browser__*`) a veces devuelve screenshots en blanco tras hacer
  scroll; el DOM está bien (verificar con estilos computados / `javascript_tool`). Funciona mejor en
  pestaña nueva y con espera larga.
- Para tocar Vercel/Cloudflare con sesión real se usa Claude in Chrome (`mcp__claude-in-chrome__*`); hay
  dos Chrome conectados y hay que elegir uno (Browser 1 tenía las sesiones).
- Claude no puede guardar en disco una imagen pegada en el chat: los assets los coloca el usuario en
  `public/` (así se hizo con `full-color-real.webp`).
- Git en Windows avisa LF→CRLF; es inocuo.
