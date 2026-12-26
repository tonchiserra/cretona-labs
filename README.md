# Cretona Labs

El catálogo público de Cretona Labs y, detrás de un login, el panel con el balance, el cotizador y la carga de
productos. Next.js, Supabase y Vercel.

- **Público:** la home y una página por producto. Se pide por WhatsApp, no hay carrito.
- **Panel (`/admin`):** Balance y Cotizador los ve cualquier cuenta. Catálogo, solo las que tienen el rol `admin`.

## Correrla en tu máquina

```sh
pnpm install
cp .env.example .env.local   # y completá los dos valores: el archivo dice de dónde salen
pnpm dev
```

No hay una base local: tu máquina usa **la misma base que la web publicada**. Lo que cargues o borres es de verdad.

| Comando | Para qué |
| --- | --- |
| `pnpm test` | Prueba las cuentas: cotizador, plata, colores, modelos 3D |
| `pnpm test:app` | Recorre la app en Chrome y en Safari (WebKit), en compu y celu |
| `pnpm test:seguridad` | Intenta ver, editar y borrar datos ajenos, falsificar la sesión y demás |
| `pnpm typecheck` / `pnpm lint` | Tipos y estilo |
| `pnpm db:tipos` | Regenera `lib/supabase/tipos.ts` después de una migración |
| `pnpm db:ejemplos` | Carga siete productos de ejemplo. Con `borrar` al final, los saca |

Las pruebas de la app y de seguridad crean cuentas descartables y las borran al terminar: no tocan tus datos.
Necesitan la CLI de Supabase conectada (`pnpm exec supabase login`). La primera vez hay que bajar Safari con
`pnpm exec playwright install webkit`.

## La portada

- La escena de la portada son 36 cuadros (30 en vertical) que están en `public/portada`: la misma escena a distintas
  horas. `components/catalogo/Dia.tsx` los pasa con el scroll. Si en el panel cargás una imagen para el banner
  principal, va esa imagen quieta en lugar de la escena.
- Las piezas de ejemplo están modeladas en `scripts/piezas.mjs`.

## Los colores y las fotos reales

- Los colores posibles están en `lib/catalogo/colores.ts`: son los 30 lisos de PLA Basic de Bambu Lab. Cuáles hay se
  marca en el panel, en Catálogo → Ajustes; los demás salen en la web como agotados.
- Las combinaciones de cada producto son las fotos de la home. Si usan un color agotado, no salen.
- Las fotos sacadas por vos se suben en la ficha del producto, en "Fotos reales". Sin fotos, esa sección no aparece.

## Las piezas en 3D del balance y el cotizador

- `lib/formas.ts` tiene las siluetas del florero y la lámpara. De ahí salen el 3D y la versión plana.
- `lib/escena.ts` arma la escena con Three.js. Se carga aparte y dibuja solo cuando algo cambia.
- Mientras carga se ve una foto de la misma pieza (`components/Foto.tsx`), que también queda si el equipo no
  soporta WebGL. Si cambiás la forma, el color o la luz, sacá las fotos de nuevo: `pnpm fotos`, con `pnpm dev` prendido.
- Los colores del florero están en `lib/colores.ts`.

## Cómo se calcula el precio

Está en `lib/cotizador.ts`:

1. **Filamento:** gramos × precio del kilo.
2. **Máquina y luz:** horas × (consumo × precio del kWh + precio de la impresora ÷ vida útil).
3. **Fallas:** un porcentaje de los dos anteriores.
4. **Tu tiempo** y **packaging**.
5. **Ganancia:** porcentaje sobre el costo.
6. **Comisión:** sobre el precio final. El total se redondea a los $100 de arriba.

No contempla impuestos.

## Producción

- **App:** https://cretona-labs.vercel.app (Vercel, funciones en São Paulo)
- **Base:** proyecto `cretona-labs` en Supabase, São Paulo

Para publicar un cambio:

```sh
pnpm exec supabase db push --remote --dry-run   # solo si hay migraciones nuevas: mirá qué va a aplicar
pnpm exec supabase db push --remote
vercel deploy --prod
```

Las cuentas se crean desde el panel de Supabase, porque el registro está cerrado. Cada cuenta nueva arranca con la
compra de la impresora ya cargada. Para que una pueda editar el catálogo, corré esto en el editor SQL, y después
salí y volvé a entrar:

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"rol": "admin"}'
where email = 'el-mail-de-la-cuenta';
```

Para sacárselo, lo mismo al revés. Deja de poder editar en el acto, aunque tenga la sesión abierta:

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data - 'rol'
where email = 'el-mail-de-la-cuenta';
```

El login tiene un límite que no está en el código sino en el firewall de Vercel, en la regla "Frenar intentos de
login": 10 intentos cada 5 minutos por conexión. Supabase cuenta los intentos de todas las visitas juntas, así que
sin esa regla cualquiera podría gastarlos y dejarte afuera del panel. Se ve con `vercel firewall rules list`.
