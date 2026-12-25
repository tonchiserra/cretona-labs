# Cretona Labs — app de gestión

## Quién soy
Tonchi (Gonzalo Serra), Front-end Developer y Shopify dev en Totoras, Santa Fe, Argentina. Escribime y comentá el código pensando en que hablo español rioplatense (voseo). No arranques tareas que no te pedí y decime con honestidad si una idea no es buena.

## Qué es Cretona Labs
Emprendimiento personal (no tiene nada que ver con mi trabajo en Innovate Group) de impresión 3D: objetos de casa y deco y pequeños gadgets, estilo "dopamine decor" retro de los 60/70/80, con curvas y color. Todavía no está definida la línea de productos; primero quiero validar calidad, viabilidad y rentabilidad.

- Impresora: Bambu Lab A1 (sin AMS), comprada el 14/12/2026 por $851.900 ARS. Volumen de impresión 256 x 256 x 256 mm.
- Filamento: arranco con PLA mate 1,75 mm.
- Moneda: pesos argentinos (ARS).

## Qué tiene que hacer la app
1. **Balance del proyecto:** registrar ingresos y egresos de plata del emprendimiento y mostrar el saldo. Primer movimiento: egreso de $851.900 ARS por la impresora (14/12/2026).
2. **Cotizador:** calcular el precio de una pieza a partir de los gramos de filamento usados y el tiempo de impresión (costo del filamento por kg, horas de máquina, y lo que haga falta para llegar a un precio de venta).

## Diseño de la web pública
- La web es neutra: blanco y gris de estudio (#ededeb), con una sola tipografía (Host Grotesk). El color lo ponen los productos, que pueden ser de cualquier color de filamento.
- Los colores de la marca van solo en detalles, cada uno con un trabajo fijo: berenjena es la tinta (textos, logo, botones) y el fondo del footer; petróleo, los botones de WhatsApp y nada más; coral, lo que está activo (línea de impresión, medidas, subrayados) y el símbolo del logo sobre oscuro. No van como fondo de secciones ni limitan los colores de los productos.
- Los elementos gráficos de la marca (borde de hoja, damero, ondas) NO se usan en la web pública. Quedan para redes, packaging y el panel de `/admin`.
- La vara es una tienda profesional: grilla prolija, tipografía sobria, fotos grandes y una idea fuerte por página (en la home, el día que pasa con el scroll; en el producto, la pieza en 3D).

## Marca (redes, packaging y panel de admin)
- Colores: blanco roto #F3ECDD (fondo), berenjena #2A1640 (texto y fondos oscuros), petróleo #1F5F63 (color fuerte: vidrieras, botones y títulos), coral #F2735E (acento). El violeta ya no se usa. Petróleo y berenjena nunca van uno sobre el otro, y el coral no va de texto sobre hueso ni petróleo.
- Tipografías: Montserrat Extra Bold (principal, títulos, tracking ajustado), DM Serif Display Italic (secundaria), DM Sans (texto).
- Tono: informal, con voseo, cálido y con algo de humor. Nada formal.
- Logo: el isotipo y al lado "Cretona / Labs" en dos renglones, en DM Sans ExtraBold y un solo color. Hay una versión en línea para lugares bajitos. Archivos en `marca/logo/`.
- Isotipo: una hoja de cretona dentada con forma de C, maciza y de un solo color. El de dos colores lleva el borde coral, sin surco en el medio.
- Elementos gráficos: borde de hoja (los dientes del isotipo), damero y ondas.
- Manual de marca: https://claude.ai/artifact/5GnbEvzZ5hYjm1Qs9bsTsA
