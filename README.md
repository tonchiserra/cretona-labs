# Cretona Labs

App de gestión: balance del proyecto y cotizador de piezas. Next.js, Supabase y Vercel.

## Correrla en tu máquina

Necesitás un motor de Docker prendido (`colima start`).

```sh
pnpm install
pnpm db:start     # levanta Supabase local
pnpm db:usuario   # crea el usuario de prueba y te muestra la contraseña
cp .env.example .env.local   # y completá los dos valores que muestra `pnpm exec supabase status`
pnpm dev
```

| Comando | Para qué |
| --- | --- |
| `pnpm test` | Prueba las cuentas del cotizador y el formato de plata |
| `pnpm test:app` | Recorre la app en Chrome y en Safari (WebKit), en compu y celu |
| `pnpm test:seguridad` | Intenta ver, editar y borrar datos ajenos, falsificar la sesión y demás |
| `pnpm typecheck` / `pnpm lint` | Tipos y estilo |
| `pnpm db:reset` | Borra la base local **con todo lo que hayas cargado** y la arma de cero |
| `pnpm db:tipos` | Regenera `lib/supabase/tipos.ts` después de una migración |
| `pnpm db:stop` | Apaga Supabase local |

Las pruebas de la app y de seguridad usan cuentas descartables: no tocan tus datos. La primera vez hay que
bajar Safari con `pnpm exec playwright install webkit`.

## Las piezas en 3D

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
compra de la impresora ya cargada.
