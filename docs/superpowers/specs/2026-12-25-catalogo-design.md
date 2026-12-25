# Catálogo público de Cretona Labs

> **25/12/2026:** la parte visual de este documento quedó reemplazada. La web pública es neutra (blanco, gris y negro),
> los productos van en cualquier color de filamento y no hay reglas de fondos ni formas de la marca. Lo vigente está en
> `CLAUDE.md`, en "Diseño de la web pública". Accesos, datos, permisos y panel siguen como dice acá.

Fecha: 25/12/2026. Estado: para revisar.

## Qué queremos lograr

Que cualquiera pueda ver las piezas de Cretona Labs, enamorarse de una y escribir por WhatsApp para pedirla. Todo se
imprime a pedido, así que no hay stock, carrito ni pago.

Sale bien si:

- Una persona llega a un producto, elige una combinación de colores y abre WhatsApp con el mensaje ya escrito.
- Tonchi carga un producto nuevo solo, desde el STL hasta publicarlo, sin tocar código.
- La página de producto se siente única: la pieza en 3D acompaña el scroll de punta a punta.
- El balance y el cotizador siguen funcionando igual, y sus datos siguen siendo privados.

## Decisiones tomadas

| Tema | Decisión |
| --- | --- |
| Origen del 3D | Del STL que se imprime. El panel publica una versión simplificada; el original no se sube |
| Colores | Combinaciones armadas en el panel. Los cuatro de la marca: hueso, berenjena, petróleo y coral |
| Precio | Opcional, uno por producto. Vacío dice "Consultanos el precio" |
| Página de producto | La misma secuencia de escenas para todos |
| Estados | Borrador o publicado. Todo lo publicado se puede pedir |
| Home | Sencilla: banner principal, grilla, cómo se pide y banner secundario |
| Técnica del 3D | Three.js directo, con el scroll nativo del navegador. Sin librerías nuevas |

## Direcciones

| Dirección | Acceso | Contenido |
| --- | --- | --- |
| `/` | Público | Home |
| `/productos/[slug]` | Público | Producto |
| `/login` | Público, sin indexar | Entrar. Lleva a `/admin` |
| `/admin` | Con sesión | Balance |
| `/admin/cotizador` | Con sesión | Cotizador |
| `/admin/catalogo` | Admin | Lista de productos |
| `/admin/catalogo/productos/[id]` | Admin | Ficha. `nuevo` crea uno |
| `/admin/catalogo/banners` | Admin | Los dos banners |
| `/admin/catalogo/ajustes` | Admin | WhatsApp, Instagram y demora |
| `/admin/vista/[id]` | Admin | Vista previa, sin la cabecera del panel |

- `/cotizador` redirige a `/admin/cotizador`.
- `proxy.ts` corre solo en `/admin` y `/login`. Las páginas públicas no leen cookies, así se pueden servir ya armadas.
- El sitio público no tiene ningún link al login.
- `/admin` y `/login` llevan `noindex`. El sitio público se indexa y tiene `sitemap.xml` y `robots.txt`.

## Home

1. **Header.** Logo, Productos y WhatsApp, en texto y sin íconos. Queda fijo arriba.
2. **Banner principal.** Ocupa la pantalla: título en Montserrat, segundo renglón en DM Serif, un botón y la imagen.
3. **Grilla de productos.** Cada tarjeta es la foto de la pieza sobre un color pleno, el nombre y el precio. Con el
   mouse encima, la pieza pasa a su siguiente combinación. Sin productos publicados muestra "Estamos imprimiendo las
   primeras piezas" y el link a WhatsApp.
4. **Cómo se pide.** Tres pasos: elegís, nos escribís, lo imprimimos. Texto fijo en el código.
5. **Banner secundario.** La historia de la marca. Mismos campos que el principal.
6. **Footer.** Logo grande, WhatsApp e Instagram. Lo que no esté cargado en Ajustes no aparece.

Un banner sin imagen muestra un placeholder con un recurso de la marca (ondas o damero), nunca un cuadro gris.

## Página de producto

La pieza vive en un canvas fijo y cada escena es una sección de HTML común que pasa por al lado. Los textos están en la
página aunque el 3D no cargue.

| # | Escena | Qué hace la pieza | Texto |
| --- | --- | --- | --- |
| 1 | Portada | Entra girando | Nombre, frase corta y precio |
| 2 | Se imprime | Crece capa por capa con el scroll | Editable |
| 3 | De cerca | La cámara se acerca hasta que se ven las capas | Editable |
| 4 | Las partes | Se separan a lo alto y se vuelven a juntar. Solo si hay más de una | Editable |
| 5 | Medidas | De frente, con las líneas de alto y ancho | Editable, más las medidas en cm |
| 6 | Colores | Cambia de combinación en vivo. Se puede girar con el dedo o el mouse | Editable, más la lista de combinaciones |
| 7 | Cierre | Queda quieta | Precio, "Se imprime a pedido", demora, botón de WhatsApp y hasta tres piezas más |

- **Guion:** las escenas son una lista de datos en el código y una función pura que, según el avance del scroll, dice
  dónde van la cámara, el giro, el corte y la separación. Si más adelante se quiere elegir escenas por producto, se
  cambia de dónde sale la lista.
- **Textos vacíos:** cada escena tiene un texto por defecto con la voz de la marca.
- **Fondos:** los calcula una función a partir de los colores de la combinación elegida, con estas reglas:
  - El fondo nunca es del color de la parte más grande. Puede coincidir con el de una parte chica.
  - Petróleo y berenjena nunca se tocan: ni la pieza con el fondo, ni dos escenas seguidas.
  - Si hay un fondo que contrasta con todas las partes, va en Portada y en Colores.
  - El texto va en berenjena sobre hueso y coral, y en hueso sobre berenjena y petróleo.

  Con cualquier combinación permitida quedan al menos dos fondos para alternar.
- **WhatsApp:** abre `wa.me` con "¡Hola! Quiero la Lámpara Hongo en coral con pie hueso." y el link a la página. Con
  más de una combinación, usa la elegida. El link del header lleva el mismo mensaje, así se puede pedir desde cualquier
  escena.
- **Al compartir:** cada producto tiene su imagen de vista previa, con la pieza sobre un color pleno.

## Movimiento

- **De la grilla al producto:** la foto viaja hasta la portada y el 3D la reemplaza en el mismo lugar, como ya hace la
  lámpara. Funciona al tocar un link. Con "atrás" del navegador la página cambia sin animar: es un límite de React.
- **Entre escenas:** el fondo nuevo entra con un corte en forma de borde de hoja.
- **Textos y secciones:** entran con el scroll, con animaciones de CSS.
- **El scroll es el del navegador.** No se frena, no se acelera y no se secuestra.
- **Con animaciones reducidas:** no hay canvas atado al scroll. Cada escena muestra la foto fija de la combinación
  elegida, con todo el contenido.

## Panel

El menú suma **Catálogo** al lado de Balance y Cotizador, con el mismo estilo. Solo lo ve una cuenta admin.

**Lista de productos.** Foto, nombre, precio y estado. Se ordena con botones de subir y bajar, que andan con teclado.

**Ficha.** Datos a un lado y la pieza en 3D al otro, siempre a la vista.

- Nombre, frase corta, precio y los cinco textos editables.
- Partes: nombre, STL, giro en pasos de 90° y altura en mm. Por defecto se apilan en orden y centradas.
- Combinaciones: nombre y un color por parte. No deja juntar petróleo y berenjena.
- Guardar, publicar o pasar a borrador, vista previa y borrar. Guardar un producto publicado lo actualiza en el
  momento. La vista previa muestra lo último guardado. Borrar pide confirmación y se lleva también los archivos.

**Subida de un STL**, toda en el navegador y en un worker, para que el panel no se congele:

1. Lee el STL, une los vértices repetidos y lo pasa de Z a Y como vertical.
2. Lo simplifica hasta el presupuesto y muestra el resultado.
3. Al guardar, saca una foto por combinación y calcula la superficie de cada parte y las medidas del producto armado.
4. El servidor da un permiso de subida para cada archivo y el navegador los sube directo a Supabase, porque Vercel no
   acepta pedidos de más de 4,5 MB.
5. Guarda los datos. Recién ahí el producto apunta a los archivos nuevos y se borran los viejos.

**Banners.** Título, segundo renglón, texto, botón, enlace, imagen y su descripción. La imagen se achica a 2400 px y se
pasa a WebP antes de subir.

**Ajustes.** WhatsApp, Instagram y demora. Al lado del número hay un link para probarlo. No se puede vaciar mientras haya
productos publicados.

El precio se escribe a mano. No se conecta con el cotizador.

## Datos

Una migración nueva. `movimientos`, `costos` y `balance` no cambian.

| Tabla | Campos |
| --- | --- |
| `productos` | `id`, `slug` único, `nombre`, `frase`, `precio`, `texto_impresion`, `texto_cerca`, `texto_partes`, `texto_medidas`, `texto_colores`, `ancho_mm`, `alto_mm`, `profundo_mm`, `orden`, `publicado`, `publicado_en`, `creado_en`, `actualizado_en` |
| `partes` | `id`, `producto_id`, `orden`, `nombre`, `modelo`, `giro_x`, `giro_y`, `giro_z` (0 a 3 cuartos de vuelta), `altura_mm`, `superficie_mm2` |
| `combinaciones` | `id`, `producto_id`, `orden`, `nombre`, `colores` (uno por parte), `foto` |
| `banners` | `lugar` (`principal` o `secundario`), `titulo`, `acento`, `texto`, `boton`, `enlace`, `imagen`, `imagen_alt` |
| `ajustes` | Una sola fila: `whatsapp`, `instagram`, `demora` |

- El producto se guarda con una función de Postgres, `guardar_producto`, que escribe las tres tablas juntas o ninguna.
  Corre con los permisos de quien la llama.
- La función comprueba que cada combinación tenga un color por parte, sin petróleo y berenjena juntos, y que no se publique sin nombre, partes,
  combinaciones ni medidas. También que haya un número de WhatsApp en Ajustes.
- El `slug` sale del nombre. Se puede recalcular mientras el producto no se haya publicado nunca (`publicado_en`
  vacío); después queda fijo, para no romper links compartidos.
- `enlace` acepta solo direcciones internas (`/…`, no `//…`) o `https://`.
- `whatsapp` guarda solo dígitos, con código de país.
- La migración deja cargados los textos de arranque de los banners. Los productos arrancan vacíos.

**Archivos.** Un bucket público, `catalogo`, que acepta solo GLB y WebP de hasta 5 MB. Los nombres son al azar y no se
reutilizan, así se pueden guardar en caché para siempre.

## Permisos

- **Público:** lee productos publicados con sus partes y combinaciones, los banners y los ajustes. Nada más.
- **Admin:** lee y escribe todo el catálogo. Es la cuenta con `rol: admin` en `app_metadata`, que el usuario no puede
  cambiarse solo. Lo comprueban las políticas de la base y del bucket, además de cada acción del servidor.
- **Con sesión pero sin ser admin:** usa su balance y su cotizador, como hoy, y del catálogo ve lo mismo que el público.
  `/admin/catalogo` le responde 404.

Dos límites que hay que conocer:

- Todo modelo publicado se puede descargar desde el navegador. La versión simplificada lo complica, no lo impide.
- Los archivos de un borrador tienen una dirección imposible de adivinar, pero quien la tenga los puede abrir.

## Caché

- Las lecturas públicas usan `use cache` con la etiqueta `catalogo` y un cliente de Supabase sin cookies. Cada guardado
  del panel la renueva con `updateTag`.
- `generateStaticParams` devuelve los productos publicados. Next falla al compilar si la lista está vacía, así que en ese
  caso devuelve un slug de relleno que responde 404.

## Cómo se organiza el código

| Archivo | Qué hace |
| --- | --- |
| `app/(catalogo)/` | Home y producto, con su header y footer |
| `app/admin/(panel)/` | Lo que hoy está en `app/(app)/`, más el catálogo |
| `app/admin/vista/[id]/` | Vista previa: usa los mismos componentes que la página pública |
| `lib/catalogo/datos.ts` | Lecturas públicas con caché y lecturas del panel |
| `lib/catalogo/guion.ts` | Escenas y estado de la pieza según el avance. Función pura |
| `lib/catalogo/fondos.ts` | Color de fondo según la pieza y la escena. Función pura |
| `lib/catalogo/whatsapp.ts` | Mensaje y link. Función pura |
| `lib/catalogo/slug.ts` | Del nombre a la dirección. Función pura |
| `lib/tres/impresion.ts` | Luces y capas de impresión. Sale de `lib/escena.ts`, que pasa a usarlo |
| `lib/tres/producto.ts` | Escena del producto: carga las partes, aplica estado y colores, saca fotos |
| `lib/tres/stl.ts` | Del STL al GLB simplificado, en un worker |

## Rendimiento

- **Presupuesto por producto:** 60.000 triángulos y 1,5 MB, sumando las partes. Las capas de impresión las dibuja el
  shader, así que simplificar no las borra.
- La home no carga Three.js.
- La foto se ve con la página y el 3D llega después. Dibuja solo cuando algo cambia, y baja la resolución si el equipo no
  da abasto.
- Meta en un celular de gama media: lo principal a la vista en menos de 2,5 segundos y nada que salte mientras carga.

## Si algo falla

| Qué pasa | Qué ve la persona |
| --- | --- |
| No hay WebGL o no llega un modelo | La foto fija de cada combinación, y puede pedir igual |
| STL roto, vacío o de más de 100 MB | Qué pasó y cómo resolverlo. No se sube nada |
| No se llega al presupuesto sin deformar la pieza | Un aviso con el peso final. Decide Tonchi |
| Se corta una subida | Avisa y conserva lo escrito. El producto sigue como estaba |
| Se borra un producto publicado | Su dirección responde 404, con link al catálogo |
| La base no responde | Se sigue sirviendo lo guardado en caché. Si no hay, una pantalla de error con opción de reintentar |

## Pruebas

- **Unitarias:** guion, fondos (todas las combinaciones de colores contra la regla de marca), mensaje de WhatsApp, slug y
  medidas a partir de un STL chico.
- **En navegador (Chrome y iPhone):** recorrer la home y un producto, elegir una combinación y comprobar el link de
  WhatsApp; crear un producto desde un STL y publicarlo; sin WebGL; con animaciones reducidas; sin desbordes entre 320 y
  1440 px; accesibilidad con axe; consola sin errores.
- **Seguridad:** sin sesión no se ven borradores ni se escribe nada; una cuenta sin rol admin no edita el catálogo ni
  sube archivos; nadie puede darse el rol; un enlace `javascript:` se rechaza.
- **Las que ya existen** se adaptan a `/admin` y tienen que seguir pasando todas.

`db:start` hoy apaga el Storage local: hay que volver a prenderlo. Un script carga la lámpara y el florero como productos
de ejemplo, solo en la base local.

## Etapas

1. **Accesos y datos.** Mudanza a `/admin`, migración, permisos y productos de ejemplo.
2. **Sitio público.** Home, página de producto y movimiento.
3. **Panel.** Productos con subida de STL, banners y ajustes.

La primera tarea es una prueba descartable de la subida con un STL real de Tonchi: es la parte con más dudas. De ahí salen
confirmados o corregidos el presupuesto de 60.000 triángulos y el tope de 100 MB.

Para el diseño y el frontend se usan las skills `frontend-design` y `design-taste-frontend` (la "taste" instalada). Para
la base, `supabase` y `supabase-postgres-best-practices`.

## Antes de publicar

- **Vercel:** el proyecto está en el plan Hobby, que es solo para uso personal o no comercial. Corresponde el Pro, de
  US$20 por mes, u otro hosting. Se decide antes de publicar, no frena el desarrollo.
- **Supabase:** el plan gratis pausa el proyecto tras una semana sin actividad y da 5 GB de descarga por mes, más 5 GB
  desde caché. Con 1,5 MB por producto, los primeros 5 GB alcanzan para más de 3.000 visitas a páginas de producto.
- **Orden:** migración, rol admin en la cuenta de Tonchi (después tiene que salir y volver a entrar) y recién ahí la app.
- La lámpara y el florero no van a producción hasta que exista un STL para imprimirlos.

## Queda afuera

Carrito, pago, stock, categorías, buscador, talles, reseñas, estadísticas, editor de escenas, fotos reales en la página
de producto y conexión con el cotizador.
