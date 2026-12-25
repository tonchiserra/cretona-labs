# Catálogo, etapa 1: accesos y datos. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separar la app en un sitio público en `/` y un panel privado en `/admin`, con la base, los permisos y los productos de ejemplo del catálogo funcionando.

**Architecture:** El panel actual se muda entero a `app/admin/(panel)/` y `proxy.ts` pasa a correr solo en `/admin` y `/login`. Los productos viven en cinco tablas nuevas de Supabase con RLS: el público lee lo publicado y solo una cuenta con `rol: admin` en `app_metadata` escribe. Las páginas públicas leen con un cliente sin cookies adentro de `use cache`.

**Tech Stack:** Next.js 16.5.2 (Cache Components), React 19.3.1, Supabase (Postgres 17, Auth, Storage), Three.js 0.187, Playwright, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-25-catalogo-design.md`

## Global Constraints

- Rama `catalogo`. **No se publica nada en esta etapa:** ni `supabase db push`, ni `--remote`, ni `vercel deploy`.
- Los datos reales de Tonchi están en producción. Las pruebas corren solo contra el Supabase local y con cuentas descartables.
- No usar `pnpm db:reset`: borra lo que haya en la base local. Las migraciones se aplican con `supabase migration up`.
- `movimientos`, `costos` y `balance` no cambian.
- Sin dependencias nuevas.
- Antes de escribir código de Next, leer la guía que corresponda en `node_modules/next/dist/docs/` (lo pide `AGENTS.md`).
- Estilo: tabs, sin punto y coma, comillas dobles, funciones flecha, `let` por defecto. Nombres y comentarios en español, con voseo, y los comentarios explican por qué.
- Textos de la interfaz: informales, con voseo, cortos.
- Colores de marca, con estos nombres exactos: `hueso`, `berenjena`, `petroleo`, `coral`. Petróleo y berenjena nunca van juntos en una pieza.
- Cada commit termina con `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Lo que ya se comprobó

- **STL:** con los lectores que trae Three.js, un STL de 95 MB y 2 millones de triángulos baja a 60.000 en cerca de un segundo (medido en Node, en la Mac de Tonchi), pesa ~1 MB y se desvía 0,13 mm como máximo. El presupuesto de la spec se mantiene y la prueba descartable no hace falta. Falta probar un STL propio de Tonchi: va en la etapa 3.
- **Migración:** el SQL de la tarea 2 corrió completo en un Postgres 16 descartable, con las reglas y los permisos probados.
- **Modelos:** el código de la tarea 3 pasa sus pruebas y los modelos de la tarea 4 salen con las normales hacia afuera.

## Archivos

| Archivo | Tarea | Qué hace |
| --- | --- | --- |
| `app/admin/(panel)/` | 1 | Lo que hoy es `app/(app)/`, mudado con `git mv` |
| `app/(catalogo)/page.tsx` | 1 y 5 | Home pública, mínima. La etapa 2 le da el diseño |
| `proxy.ts`, `lib/supabase/sesion.ts` | 1 y 6 | Quién entra a qué |
| `supabase/migrations/*_catalogo.sql` | 2 | Tablas, permisos, función de guardado y bucket |
| `pruebas/seguridad-catalogo.spec.ts` | 2 y 6 | Permisos del catálogo |
| `lib/tres/glb.ts` | 3 | Escribe un modelo GLB |
| `scripts/ejemplos.mjs` | 4 | Carga los productos de ejemplo en la base local |
| `lib/supabase/publico.ts` | 5 | Cliente sin sesión |
| `lib/catalogo/archivos.ts`, `lib/catalogo/datos.ts` | 5 y 6 | Direcciones de archivos y lecturas del catálogo |
| `lib/supabase/rol.ts` | 6 | Dice si una sesión es admin |
| `app/admin/(panel)/catalogo/` | 6 | Lista de productos, de solo lectura |

---

### Task 1: Mudar el panel a `/admin`

**Files:**
- Move: `app/(app)/` → `app/admin/(panel)/`
- Create: `app/(catalogo)/page.tsx`
- Modify: `proxy.ts`, `next.config.ts`, `lib/supabase/sesion.ts`, `app/login/acciones.ts`, `components/Navegacion.tsx`, `components/BotonSalir.tsx`, `components/Cotizador.tsx`, `components/FormMovimiento.tsx`
- Test: `pruebas/*.ts`

**Interfaces:**
- Consumes: nada.
- Produces: las acciones del panel en `@/app/admin/(panel)/acciones`; `/admin` y `/admin/cotizador` detrás del login; `/` público.

- [ ] **Step 1: Prender la base local y confirmar que hoy pasa todo**

```bash
colima start
pnpm db:start
pnpm test && pnpm test:app && pnpm test:seguridad
```

Expected: todo en verde. Si algo falla acá, pará y avisá: no es de este plan.

- [ ] **Step 2: Pasar las pruebas a las direcciones nuevas**

```bash
perl -pi -e 's#"/"#"/admin"#g; s#"/cotizador#"/admin/cotizador#g; s#"//cotizador"#"//admin/cotizador"#g; s#"/%63otizador"#"/%61dmin/cotizador"#g; s#\$\{baseURL\}/`#\${baseURL}/admin`#g' pruebas/*.ts
git diff --stat pruebas
```

Expected: cambian `balance`, `base`, `cotizador`, `pantallas` y `seguridad`.

Agregá al final del `describe("sin sesión")` de `pruebas/pantallas.spec.ts`:

```ts
	test("la home es pública y no deja cookies", async ({ page, context }) => {
		let respuesta = await page.goto("/")
		expect(respuesta!.status()).toBe(200)
		expect(new URL(page.url()).pathname).toBe("/")
		await expect(page.getByRole("img", { name: "Cretona Labs" })).toBeVisible()
		expect(await context.cookies()).toEqual([])
	})

	test("la dirección vieja del cotizador sigue llevando ahí", async ({ request, baseURL }) => {
		let respuesta = await request.get(`${baseURL}/cotizador`, { maxRedirects: 0 })
		expect(respuesta.status()).toBe(307)
		expect(respuesta.headers().location).toContain("/admin/cotizador")
	})
```

- [ ] **Step 3: Correrlas y ver que fallan**

Run: `pnpm exec playwright test --project=chrome pruebas/pantallas.spec.ts`
Expected: FAIL. `/admin` no existe y `/` manda al login.

- [ ] **Step 4: Mudar los archivos**

```bash
mkdir -p app/admin "app/(catalogo)"
git mv "app/(app)" "app/admin/(panel)"
perl -pi -e 's#\@/app/\(app\)/acciones#\@/app/admin/(panel)/acciones#g' components/*.tsx
grep -rn "(app)" app components lib && echo "QUEDÓ ALGO" || echo "limpio"
```

Expected: `limpio`.

- [ ] **Step 5: Crear la home pública mínima**

`app/(catalogo)/page.tsx`:

```tsx
import Logo from "@/components/Logo"

const HomePage = () => (
	<main>
		<h1><Logo /></h1>
	</main>
)

export default HomePage
```

- [ ] **Step 6: Actualizar las direcciones**

`proxy.ts`, el `config`:

```ts
// Solo donde hace falta sesión: las páginas públicas no leen cookies y se sirven ya armadas.
export const config = {
	matcher: ["/admin/:path*", "/login"]
}
```

`lib/supabase/sesion.ts`: debajo de `const LOGIN = "/login"` agregá `const PANEL = "/admin"`, y la línea del redirect queda:

```ts
	let destino = NextResponse.redirect(new URL(enLogin ? PANEL : LOGIN, request.url))
```

`app/login/acciones.ts`:

```ts
	if (!error) redirect("/admin")
```

`components/Navegacion.tsx`, la lista:

```ts
const SECCIONES = [
	{ href: "/admin", nombre: "Balance", direccion: "a-la-izquierda" },
	{ href: "/admin/cotizador", nombre: "Cotizador", direccion: "a-la-derecha" }
]
```

`next.config.ts`, adentro de `nextConfig`:

```ts
	// Por si quedó guardada en favoritos.
	redirects: async () => [{ source: "/cotizador", destination: "/admin/cotizador", permanent: false }],
```

- [ ] **Step 7: Correr todo**

```bash
pnpm typecheck && pnpm lint && pnpm test:app && pnpm test:seguridad
```

Expected: PASS. La prueba "las páginas privadas mandan al login" cubre también `/%61dmin/cotizador`: Next compara el `matcher` con la dirección ya decodificada.

- [ ] **Step 8: Commit**

```bash
git add -A app components lib pruebas proxy.ts next.config.ts
git commit -m "El panel se muda a /admin y la home queda pública

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 2: Base de datos del catálogo

**Files:**
- Create: `supabase/migrations/<fecha>_catalogo.sql` (el nombre lo pone la CLI), `pruebas/seguridad-catalogo.spec.ts`
- Modify: `package.json`, `pruebas/base.ts`, `scripts/usuario-local.mjs`, `lib/supabase/tipos.ts` (generado)

**Interfaces:**
- Consumes: `pedir`, `test`, `expect` de `pruebas/base.ts`.
- Produces:
  - RPC `guardar_producto(datos jsonb) returns text`. Devuelve el slug. Errores propios en `message`: `falta_id`, `un_color_por_parte`, `faltan_partes`, `faltan_combinaciones`, `falta_whatsapp`.
  - Bucket público `catalogo`. Rutas `productos/<uuid>/<uuid>.glb`, `productos/<uuid>/<uuid>.webp` y `banners/<uuid>.webp`.
  - `crearCuenta({ rol }?: { rol?: string }): Promise<Cuenta>` y la opción de Playwright `rol`, que se usa con `test.use({ rol: "admin" })`.

- [ ] **Step 1: Permitir cuentas con rol en las pruebas**

En `pruebas/base.ts`, `crearCuenta` queda:

```ts
export const crearCuenta = async ({ rol }: { rol?: string } = {}): Promise<Cuenta> => {
	let email = `prueba-${randomUUID()}@cretona.test`
	let password = randomUUID()
	let { datos: usuario } = await admin("/users", "POST", { email, password, email_confirm: true, app_metadata: rol ? { rol } : {} })
	let { datos: sesion } = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email, password } })
	return { id: usuario.id, email, password, token: sesion.access_token, refresh: sesion.refresh_token }
}
```

En el `base.extend` del mismo archivo, sumá `rol: string | undefined` a los tipos de worker (el segundo parámetro de tipo, al lado de `cuenta: Cuenta`) y cambiá el arranque de los fixtures:

```ts
	// Con test.use({ rol: "admin" }) la cuenta de esa prueba puede editar el catálogo.
	rol: [undefined, { scope: "worker", option: true }],

	cuenta: [async ({ rol }, usar) => {
		let cuenta = await crearCuenta({ rol })
		await usar(cuenta)
		await borrarCuenta(cuenta)
	}, { scope: "worker" }],
```

- [ ] **Step 2: Escribir las pruebas de permisos**

`pruebas/seguridad-catalogo.spec.ts`:

```ts
import { randomUUID } from "node:crypto"
import { API, CLAVE_PUBLICA, borrarCuenta, crearCuenta, expect, pedir, test, type Cuenta } from "./base"

const armarProducto = (cambios: object = {}) => {
	let id = randomUUID()
	let archivo = (extension: string) => `productos/${id}/${randomUUID()}.${extension}`
	return {
		id,
		slug: `prueba-${id}`,
		nombre: "Pieza de prueba",
		publicado: false,
		ancho_mm: 100,
		alto_mm: 200,
		profundo_mm: 100,
		partes: [{ nombre: "Cuerpo", modelo: archivo("glb"), superficie_mm2: 1000 }],
		combinaciones: [{ nombre: "Coral", colores: ["coral"], foto: archivo("webp") }],
		...cambios
	}
}

const guardar = (datos: object, token?: string) => pedir("/rest/v1/rpc/guardar_producto", { token, metodo: "POST", cuerpo: { datos } })

const subir = (ruta: string, { token, tipo = "image/webp", pisar = false }: { token?: string, tipo?: string, pisar?: boolean }) => (
	fetch(`${API}/storage/v1/object/catalogo/${ruta}`, {
		method: "POST",
		headers: {
			apikey: CLAVE_PUBLICA,
			"Content-Type": tipo,
			"x-upsert": String(pisar),
			...(token && { Authorization: `Bearer ${token}` })
		},
		body: new Uint8Array([1, 2, 3])
	})
)

let duenia: Cuenta
let publicado = armarProducto({ publicado: true })
let borrador = armarProducto()

// Qué se intenta tocar en cada tabla. Siempre filas de estas pruebas o las únicas que hay.
const TABLAS = {
	productos: { filtro: `id=eq.${publicado.id}`, cambio: { nombre: "Hackeado" } },
	partes: { filtro: `producto_id=eq.${publicado.id}`, cambio: { nombre: "Hackeado" } },
	combinaciones: { filtro: `producto_id=eq.${publicado.id}`, cambio: { nombre: "Hackeado" } },
	banners: { filtro: "lugar=eq.principal", cambio: { titulo: "Hackeado" } },
	ajustes: { filtro: "id=is.true", cambio: { demora: "Hackeado" } }
}

const nadaHackeado = async () => {
	for (let [tabla, { filtro }] of Object.entries(TABLAS)) {
		let { datos } = await pedir(`/rest/v1/${tabla}?${filtro}`, { token: duenia.token })
		expect(datos, tabla).toHaveLength(1)
		expect(JSON.stringify(datos), tabla).not.toContain("Hackeado")
	}
}

test.beforeAll(async () => {
	duenia = await crearCuenta({ rol: "admin" })
	let { datos: [ajustes] } = await pedir("/rest/v1/ajustes?select=whatsapp", { token: duenia.token })
	if (!ajustes.whatsapp) await pedir("/rest/v1/ajustes?id=is.true", { token: duenia.token, metodo: "PATCH", cuerpo: { whatsapp: "5490000000000" } })
	for (let producto of [publicado, borrador]) expect((await guardar(producto, duenia.token)).status).toBe(200)
})

test.afterAll(async () => {
	await pedir(`/rest/v1/productos?id=in.(${publicado.id},${borrador.id})`, { token: duenia.token, metodo: "DELETE" })
	await borrarCuenta(duenia)
})

test("ni el público ni otra cuenta ven los borradores", async ({ cuenta }) => {
	let ambos = `in.(${publicado.id},${borrador.id})`
	for (let token of [undefined, cuenta.token]) {
		expect((await pedir(`/rest/v1/productos?select=id&id=${ambos}`, { token })).datos).toEqual([{ id: publicado.id }])
		for (let tabla of ["partes", "combinaciones"]) {
			let { datos } = await pedir(`/rest/v1/${tabla}?select=producto_id&producto_id=${ambos}`, { token })
			expect(datos, tabla).toEqual([{ producto_id: publicado.id }])
		}
	}
	let { datos } = await pedir(`/rest/v1/productos?select=id&id=${ambos}`, { token: duenia.token })
	expect(datos).toHaveLength(2)
})

test("sin sesión no se escribe nada del catálogo", async () => {
	for (let [tabla, { filtro, cambio }] of Object.entries(TABLAS)) {
		for (let metodo of ["POST", "PATCH", "DELETE"]) {
			let { status } = await pedir(`/rest/v1/${tabla}?${filtro}`, { metodo, cuerpo: cambio })
			expect(status, `${metodo} ${tabla}`).toBeGreaterThanOrEqual(400)
		}
	}
	expect((await guardar(armarProducto())).status).toBeGreaterThanOrEqual(400)
	await nadaHackeado()
})

test("una cuenta sin rol admin no edita el catálogo", async ({ cuenta: { token } }) => {
	for (let [tabla, { filtro, cambio }] of Object.entries(TABLAS)) {
		for (let metodo of ["POST", "PATCH", "DELETE"]) {
			let { status, datos } = await pedir(`/rest/v1/${tabla}?${filtro}`, { token, metodo, cuerpo: cambio })
			// Un update o delete que el RLS filtra no da error: no encuentra filas.
			expect(status >= 400 || datos?.length === 0, `${metodo} ${tabla}: ${status}`).toBe(true)
		}
	}
	expect((await guardar({ ...publicado, nombre: "Hackeado" }, token)).status).toBeGreaterThanOrEqual(400)
	expect((await guardar(armarProducto(), token)).status).toBeGreaterThanOrEqual(400)
	await nadaHackeado()
})

test("nadie se puede dar el rol admin", async () => {
	let colada = await crearCuenta()
	await pedir("/auth/v1/user", { token: colada.token, metodo: "PUT", cuerpo: { data: { rol: "admin" }, app_metadata: { rol: "admin" } } })
	let { datos: sesion } = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: colada.refresh } })
	let claims = JSON.parse(Buffer.from(sesion.access_token.split(".")[1], "base64url").toString())
	expect(claims.app_metadata.rol).toBeUndefined()
	expect((await guardar(armarProducto(), sesion.access_token)).status).toBeGreaterThanOrEqual(400)
	await borrarCuenta(colada)
})

test("solo el admin sube y borra archivos, y nunca se pisan", async ({ cuenta }) => {
	let ruta = `productos/${publicado.id}/${randomUUID()}.webp`
	for (let token of [undefined, cuenta.token]) expect((await subir(ruta, { token })).status).toBeGreaterThanOrEqual(400)
	expect((await subir(ruta, { token: duenia.token, tipo: "text/html" })).status).toBeGreaterThanOrEqual(400)

	expect((await subir(ruta, { token: duenia.token })).status).toBe(200)
	expect((await subir(ruta, { token: duenia.token, pisar: true })).status).toBeGreaterThanOrEqual(400)

	let archivo = `${API}/storage/v1/object/public/catalogo/${ruta}`
	expect((await fetch(archivo)).status).toBe(200)
	let borrar = (token: string) => pedir("/storage/v1/object/catalogo", { token, metodo: "DELETE", cuerpo: { prefixes: [ruta] } })
	await borrar(cuenta.token)
	expect((await fetch(`${archivo}?sigue`)).status).toBe(200)
	expect((await borrar(duenia.token)).datos).toHaveLength(1)
})

test("el público no puede listar los archivos", async ({ cuenta }) => {
	let ruta = `productos/${borrador.id}/${randomUUID()}.webp`
	expect((await subir(ruta, { token: duenia.token })).status).toBe(200)
	for (let token of [undefined, cuenta.token]) {
		let { datos } = await pedir("/storage/v1/object/list/catalogo", { token, metodo: "POST", cuerpo: { prefix: `productos/${borrador.id}` } })
		expect(JSON.stringify(datos)).not.toContain(".webp")
	}
	await pedir("/storage/v1/object/catalogo", { token: duenia.token, metodo: "DELETE", cuerpo: { prefixes: [ruta] } })
})

test("un banner no acepta enlaces peligrosos", async () => {
	for (let enlace of ["javascript:alert(1)", "//malo.example", "/\\malo.example", "http://malo.example", "data:text/html,x"]) {
		let { status } = await pedir("/rest/v1/banners?lugar=eq.principal", { token: duenia.token, metodo: "PATCH", cuerpo: { enlace } })
		expect(status, enlace).toBe(400)
	}
})

test("un producto se guarda entero o no se guarda", async () => {
	let malos = {
		un_color_por_parte: { combinaciones: [{ ...publicado.combinaciones[0], colores: ["coral", "hueso"] }] },
		faltan_partes: { partes: [], combinaciones: [] },
		faltan_combinaciones: { combinaciones: [] },
		combinaciones_colores_compatibles: {
			partes: [publicado.partes[0], publicado.partes[0]],
			combinaciones: [{ ...publicado.combinaciones[0], colores: ["petroleo", "berenjena"] }]
		},
		partes_modelo_valido: { partes: [{ ...publicado.partes[0], modelo: "https://malo.example/x.glb" }] }
	}
	for (let [motivo, cambio] of Object.entries(malos)) {
		let { status, datos } = await guardar({ ...publicado, nombre: "A medias", ...cambio }, duenia.token)
		expect(status, motivo).toBe(400)
		expect(datos.message).toContain(motivo)
	}
	let { datos: [fila] } = await pedir(`/rest/v1/productos?id=eq.${publicado.id}&select=nombre,partes(nombre),combinaciones(nombre)`, { token: duenia.token })
	expect(fila).toEqual({ nombre: "Pieza de prueba", partes: [{ nombre: "Cuerpo" }], combinaciones: [{ nombre: "Coral" }] })
})

test("la dirección se puede cambiar hasta publicar, y después queda fija", async () => {
	let pieza = armarProducto()
	let otra = `otra-${pieza.id}`
	expect((await guardar(pieza, duenia.token)).datos).toBe(pieza.slug)
	expect((await guardar({ ...pieza, slug: otra, publicado: true }, duenia.token)).datos).toBe(otra)
	expect((await guardar({ ...pieza, publicado: false }, duenia.token)).datos).toBe(otra)

	let repetida = armarProducto({ slug: otra })
	expect((await guardar(repetida, duenia.token)).datos).toBe(`${otra}-2`)
	await pedir(`/rest/v1/productos?id=in.(${pieza.id},${repetida.id})`, { token: duenia.token, metodo: "DELETE" })
})
```

- [ ] **Step 3: Correrlas y ver que fallan**

Run: `pnpm exec playwright test --project=seguridad pruebas/seguridad-catalogo.spec.ts`
Expected: FAIL en `beforeAll`: las tablas no existen.

- [ ] **Step 4: Prender el Storage local**

En `package.json`, sacá `storage-api` de la lista de `db:start`:

```json
		"db:start": "supabase start -x realtime,imgproxy,studio,postgres-meta,edge-runtime,logflare,vector,supavisor,mailpit",
```

```bash
pnpm db:stop && pnpm db:start
```

Expected: arranca con Storage. `db:stop` conserva los datos. Tiene que estar prendido antes de migrar, porque la migración crea el bucket.

- [ ] **Step 5: Crear la migración**

```bash
pnpm exec supabase migration new catalogo
```

Expected: crea `supabase/migrations/<fecha>_catalogo.sql`, vacío. Ponele este contenido:

```sql
-- El catálogo público. Balance y costos no se tocan.

-- Quién puede editarlo. El rol va en app_metadata, que cada uno puede ver pero no cambiarse.
create function private.es_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
	select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'rol' = 'admin', false)
$$;

revoke execute on function private.es_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.es_admin() to authenticated;

create table public.productos (
	id uuid primary key default gen_random_uuid(),
	slug text not null unique,
	nombre text not null,
	frase text not null default '',
	-- Null es "Consultanos el precio".
	precio numeric(12, 2),
	-- Un texto por escena. Vacío usa el que trae el código.
	texto_impresion text not null default '',
	texto_cerca text not null default '',
	texto_partes text not null default '',
	texto_medidas text not null default '',
	texto_colores text not null default '',
	-- De la pieza armada. Las calcula el panel a partir del STL.
	ancho_mm numeric(6, 1),
	alto_mm numeric(6, 1),
	profundo_mm numeric(6, 1),
	orden integer not null default 0,
	publicado boolean not null default false,
	-- La primera vez que se publicó. Desde ahí el slug no cambia más, para no romper links compartidos.
	publicado_en timestamptz,
	creado_en timestamptz not null default now(),
	actualizado_en timestamptz not null default now(),
	constraint productos_slug_valido check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
	constraint productos_nombre_largo check (char_length(btrim(nombre)) between 1 and 60),
	constraint productos_frase_larga check (char_length(frase) <= 120),
	constraint productos_textos_largos check (
		greatest(
			char_length(texto_impresion), char_length(texto_cerca), char_length(texto_partes),
			char_length(texto_medidas), char_length(texto_colores)
		) <= 280
	),
	constraint productos_precio_positivo check (precio > 0),
	constraint productos_medidas_positivas check (ancho_mm > 0 and alto_mm > 0 and profundo_mm > 0),
	constraint productos_publicado_completo check (
		not publicado
		or (publicado_en is not null and ancho_mm is not null and alto_mm is not null and profundo_mm is not null)
	)
);

-- Cada parte es un STL simplificado, de un solo color. De abajo para arriba.
create table public.partes (
	id uuid primary key default gen_random_uuid(),
	producto_id uuid not null references public.productos (id) on delete cascade,
	orden smallint not null,
	nombre text not null,
	modelo text not null,
	-- Cuartos de vuelta.
	giro_x smallint not null default 0,
	giro_y smallint not null default 0,
	giro_z smallint not null default 0,
	altura_mm numeric(6, 1) not null default 0,
	superficie_mm2 numeric(12, 1) not null,
	constraint partes_orden_unico unique (producto_id, orden),
	constraint partes_nombre_largo check (char_length(btrim(nombre)) between 1 and 40),
	constraint partes_modelo_valido check (modelo ~ '^productos/[0-9a-f-]{36}/[0-9a-f-]{36}\.glb$'),
	constraint partes_giros_validos check (giro_x between 0 and 3 and giro_y between 0 and 3 and giro_z between 0 and 3),
	constraint partes_superficie_positiva check (superficie_mm2 > 0)
);

-- Los colores van en el mismo orden que las partes.
create table public.combinaciones (
	id uuid primary key default gen_random_uuid(),
	producto_id uuid not null references public.productos (id) on delete cascade,
	orden smallint not null,
	nombre text not null,
	colores text[] not null,
	foto text not null,
	constraint combinaciones_orden_unico unique (producto_id, orden),
	constraint combinaciones_nombre_largo check (char_length(btrim(nombre)) between 1 and 60),
	constraint combinaciones_foto_valida check (foto ~ '^productos/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
	constraint combinaciones_colores_de_marca check (
		cardinality(colores) > 0 and colores <@ array['hueso', 'berenjena', 'petroleo', 'coral']
	),
	-- Regla del manual: petróleo y berenjena nunca van uno sobre el otro.
	constraint combinaciones_colores_compatibles check (not colores @> array['petroleo', 'berenjena'])
);

create table public.banners (
	lugar text primary key,
	titulo text not null,
	-- El segundo renglón, en DM Serif.
	acento text not null default '',
	texto text not null default '',
	boton text not null default '',
	enlace text not null default '',
	-- Vacía muestra un placeholder de la marca.
	imagen text not null default '',
	imagen_alt text not null default '',
	constraint banners_lugar_valido check (lugar in ('principal', 'secundario')),
	constraint banners_titulo_largo check (char_length(btrim(titulo)) between 1 and 60),
	constraint banners_acento_largo check (char_length(acento) <= 60),
	constraint banners_texto_largo check (char_length(texto) <= 280),
	constraint banners_boton_largo check (char_length(boton) <= 30),
	-- Una dirección de esta web o https. Nunca "//otro-sitio" ni "javascript:".
	constraint banners_enlace_valido check (enlace = '' or enlace ~ '^(/([^/\\\s]\S*)?|https://\S+)$'),
	constraint banners_boton_con_enlace check ((boton = '') = (enlace = '')),
	constraint banners_imagen_valida check (imagen = '' or imagen ~ '^banners/[0-9a-f-]{36}\.webp$'),
	constraint banners_imagen_alt_larga check (char_length(imagen_alt) <= 160)
);

-- Una sola fila.
create table public.ajustes (
	id boolean primary key default true,
	-- Con código de país y sin signos, como lo pide wa.me.
	whatsapp text not null default '',
	instagram text not null default '',
	demora text not null default '',
	constraint ajustes_fila_unica check (id),
	constraint ajustes_whatsapp_valido check (whatsapp ~ '^([0-9]{10,15})?$'),
	constraint ajustes_instagram_valido check (instagram ~ '^([A-Za-z0-9._]{1,30})?$'),
	constraint ajustes_demora_larga check (char_length(demora) <= 80)
);

alter table public.productos enable row level security;
alter table public.partes enable row level security;
alter table public.combinaciones enable row level security;
alter table public.banners enable row level security;
alter table public.ajustes enable row level security;

-- Público: solo lo publicado.
create policy "el público ve lo publicado" on public.productos
	for select to anon
	using (publicado);

create policy "el público ve las partes de lo publicado" on public.partes
	for select to anon
	using (exists (select 1 from public.productos p where p.id = producto_id and p.publicado));

create policy "el público ve las combinaciones de lo publicado" on public.combinaciones
	for select to anon
	using (exists (select 1 from public.productos p where p.id = producto_id and p.publicado));

create policy "todos ven los banners" on public.banners
	for select to anon, authenticated
	using (true);

create policy "todos ven los ajustes" on public.ajustes
	for select to anon, authenticated
	using (true);

-- Con sesión: lo mismo que el público, salvo que seas admin.
create policy "con sesión se ve lo publicado y el admin ve todo" on public.productos
	for select to authenticated
	using (publicado or (select private.es_admin()));

create policy "con sesión se ven las partes de lo visible" on public.partes
	for select to authenticated
	using (
		(select private.es_admin())
		or exists (select 1 from public.productos p where p.id = producto_id and p.publicado)
	);

create policy "con sesión se ven las combinaciones de lo visible" on public.combinaciones
	for select to authenticated
	using (
		(select private.es_admin())
		or exists (select 1 from public.productos p where p.id = producto_id and p.publicado)
	);

create policy "el admin crea productos" on public.productos
	for insert to authenticated
	with check ((select private.es_admin()));

create policy "el admin corrige productos" on public.productos
	for update to authenticated
	using ((select private.es_admin()))
	with check ((select private.es_admin()));

create policy "el admin borra productos" on public.productos
	for delete to authenticated
	using ((select private.es_admin()));

create policy "el admin crea partes" on public.partes
	for insert to authenticated
	with check ((select private.es_admin()));

create policy "el admin borra partes" on public.partes
	for delete to authenticated
	using ((select private.es_admin()));

create policy "el admin crea combinaciones" on public.combinaciones
	for insert to authenticated
	with check ((select private.es_admin()));

create policy "el admin borra combinaciones" on public.combinaciones
	for delete to authenticated
	using ((select private.es_admin()));

create policy "el admin corrige los banners" on public.banners
	for update to authenticated
	using ((select private.es_admin()))
	with check ((select private.es_admin()));

create policy "el admin corrige los ajustes" on public.ajustes
	for update to authenticated
	using ((select private.es_admin()))
	with check ((select private.es_admin()));

-- Permisos explícitos, como en la migración anterior.
revoke all on public.productos, public.partes, public.combinaciones, public.banners, public.ajustes from anon, authenticated;
grant select on public.productos, public.partes, public.combinaciones, public.banners, public.ajustes to anon, authenticated;
grant insert, update, delete on public.productos to authenticated;
grant insert, delete on public.partes, public.combinaciones to authenticated;
grant update on public.banners, public.ajustes to authenticated;

-- Guarda un producto con sus partes y combinaciones: todo o nada. Devuelve el slug que quedó.
-- Corre con los permisos de quien la llama, así que las políticas de arriba siguen mandando.
create function public.guardar_producto(datos jsonb)
returns text
language plpgsql
set search_path = ''
as $$
declare
	el_id uuid := (datos ->> 'id')::uuid;
	las_partes jsonb := coalesce(datos -> 'partes', '[]');
	las_combinaciones jsonb := coalesce(datos -> 'combinaciones', '[]');
	a_publicar boolean := coalesce((datos ->> 'publicado')::boolean, false);
	anterior public.productos;
	el_slug text := datos ->> 'slug';
	intento integer := 1;
begin
	if el_id is null then
		raise exception 'falta_id';
	end if;

	select * into anterior from public.productos p where p.id = el_id for update;

	if anterior.publicado_en is not null then
		el_slug := anterior.slug;
	else
		while exists (select 1 from public.productos p where p.slug = el_slug and p.id <> el_id) loop
			intento := intento + 1;
			el_slug := (datos ->> 'slug') || '-' || intento;
		end loop;
	end if;

	if exists (
		select 1 from jsonb_array_elements(las_combinaciones) c
		where jsonb_array_length(c -> 'colores') is distinct from jsonb_array_length(las_partes)
	) then
		raise exception 'un_color_por_parte';
	end if;

	if a_publicar then
		if jsonb_array_length(las_partes) = 0 then
			raise exception 'faltan_partes';
		end if;
		if jsonb_array_length(las_combinaciones) = 0 then
			raise exception 'faltan_combinaciones';
		end if;
		if not exists (select 1 from public.ajustes a where a.whatsapp <> '') then
			raise exception 'falta_whatsapp';
		end if;
	end if;

	insert into public.productos as p (
		id, slug, nombre, frase, precio,
		texto_impresion, texto_cerca, texto_partes, texto_medidas, texto_colores,
		ancho_mm, alto_mm, profundo_mm, orden, publicado, publicado_en
	)
	values (
		el_id, el_slug, datos ->> 'nombre', coalesce(datos ->> 'frase', ''), (datos ->> 'precio')::numeric,
		coalesce(datos ->> 'texto_impresion', ''), coalesce(datos ->> 'texto_cerca', ''),
		coalesce(datos ->> 'texto_partes', ''), coalesce(datos ->> 'texto_medidas', ''),
		coalesce(datos ->> 'texto_colores', ''),
		(datos ->> 'ancho_mm')::numeric, (datos ->> 'alto_mm')::numeric, (datos ->> 'profundo_mm')::numeric,
		-- Los nuevos van al final.
		(select coalesce(max(o.orden) + 1, 0) from public.productos o),
		a_publicar,
		case when a_publicar then coalesce(anterior.publicado_en, now()) else anterior.publicado_en end
	)
	on conflict (id) do update set
		slug = excluded.slug,
		nombre = excluded.nombre,
		frase = excluded.frase,
		precio = excluded.precio,
		texto_impresion = excluded.texto_impresion,
		texto_cerca = excluded.texto_cerca,
		texto_partes = excluded.texto_partes,
		texto_medidas = excluded.texto_medidas,
		texto_colores = excluded.texto_colores,
		ancho_mm = excluded.ancho_mm,
		alto_mm = excluded.alto_mm,
		profundo_mm = excluded.profundo_mm,
		publicado = excluded.publicado,
		publicado_en = excluded.publicado_en,
		actualizado_en = now();

	delete from public.partes where producto_id = el_id;
	insert into public.partes (producto_id, orden, nombre, modelo, giro_x, giro_y, giro_z, altura_mm, superficie_mm2)
	select
		el_id, f.lugar - 1, f.parte ->> 'nombre', f.parte ->> 'modelo',
		coalesce((f.parte ->> 'giro_x')::smallint, 0), coalesce((f.parte ->> 'giro_y')::smallint, 0),
		coalesce((f.parte ->> 'giro_z')::smallint, 0), coalesce((f.parte ->> 'altura_mm')::numeric, 0),
		(f.parte ->> 'superficie_mm2')::numeric
	from jsonb_array_elements(las_partes) with ordinality as f (parte, lugar);

	delete from public.combinaciones where producto_id = el_id;
	insert into public.combinaciones (producto_id, orden, nombre, colores, foto)
	select
		el_id, f.lugar - 1, f.combinacion ->> 'nombre',
		array(select jsonb_array_elements_text(f.combinacion -> 'colores')), f.combinacion ->> 'foto'
	from jsonb_array_elements(las_combinaciones) with ordinality as f (combinacion, lugar);

	return el_slug;
end;
$$;

revoke execute on function public.guardar_producto(jsonb) from public, anon;
grant execute on function public.guardar_producto(jsonb) to authenticated;

-- Modelos y fotos. Es público: lo que se ve en la web se puede bajar. Los nombres no se reutilizan,
-- por eso no hay permiso para pisar un archivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', true, 5242880, array['model/gltf-binary', 'image/webp']);

create policy "el admin ve los archivos del catálogo" on storage.objects
	for select to authenticated
	using (bucket_id = 'catalogo' and (select private.es_admin()));

create policy "el admin sube archivos del catálogo" on storage.objects
	for insert to authenticated
	with check (bucket_id = 'catalogo' and (select private.es_admin()));

create policy "el admin borra archivos del catálogo" on storage.objects
	for delete to authenticated
	using (bucket_id = 'catalogo' and (select private.es_admin()));

insert into public.ajustes default values;

insert into public.banners (lugar, titulo, acento, texto, boton, enlace) values
	('principal', 'Decoración con', 'dopamina', 'Cosas lindas para la casa, impresas en 3D, con curvas y mucho color.', 'Ver las piezas', '/#piezas'),
	('secundario', 'Todo sale de', 'una planta', 'La cretona es una planta de hojas con el centro oscuro y el borde dentado de otro color. De ahí salen el nombre y el símbolo.', '', '');
```

- [ ] **Step 6: Aplicarla sin borrar la base**

```bash
pnpm exec supabase migration up
pnpm exec supabase db advisors
pnpm db:tipos
git diff --stat lib/supabase/tipos.ts
```

Expected: se aplica una sola migración, los advisors no marcan errores de seguridad en las tablas nuevas y `tipos.ts` suma las cinco tablas y `guardar_producto`.

- [ ] **Step 7: Correr las pruebas de permisos**

Run: `pnpm test:seguridad`
Expected: PASS, las nuevas y las de antes.

- [ ] **Step 8: Darle el rol al usuario local**

En `scripts/usuario-local.mjs`, reemplazá desde `let respuesta = await fetch(` hasta el final del archivo por:

```js
const pedir = async (ruta, metodo = "GET", cuerpo) => {
	let respuesta = await fetch(`${url.origin}/auth/v1/admin${ruta}`, {
		method: metodo,
		headers: { apikey: estado.SECRET_KEY, "Content-Type": "application/json" },
		body: cuerpo && JSON.stringify(cuerpo)
	})
	return { ok: respuesta.ok, datos: await respuesta.json() }
}

// El rol permite editar el catálogo.
const ROL = { app_metadata: { rol: "admin" } }

let { ok, datos } = await pedir("/users", "POST", { email: EMAIL, password: PASSWORD, email_confirm: true, ...ROL })

if (!ok) {
	if (datos.error_code !== "email_exists") throw new Error(datos.msg)
	// Ya estaba, quizás de antes de que existiera el catálogo.
	let { datos: { users } } = await pedir("/users?per_page=1000")
	let { ok: listo, datos: error } = await pedir(`/users/${users.find(({ email }) => email === EMAIL).id}`, "PUT", ROL)
	if (!listo) throw new Error(error.msg)
}

console.log(`Listo. Entrá con ${EMAIL} y la contraseña ${PASSWORD}`)
```

Run: `pnpm db:usuario && pnpm db:usuario`
Expected: las dos veces dice "Listo", sin errores.

- [ ] **Step 9: Commit**

```bash
pnpm typecheck && pnpm lint
git add supabase/migrations package.json pruebas scripts/usuario-local.mjs lib/supabase/tipos.ts
git commit -m "Base del catálogo: productos, banners, ajustes y permisos

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 3: Escribir modelos GLB

**Files:**
- Create: `lib/tres/glb.ts`
- Modify: `package.json`
- Test: `lib/tres/glb.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `type Malla = { posiciones: Float32Array, normales: Float32Array, indice: Uint32Array }` y `escribirGlb(malla: Malla): Uint8Array<ArrayBuffer>`. Medidas en milímetros, con Y para arriba.

- [ ] **Step 1: Hacer que `pnpm test` entre a las subcarpetas**

En `package.json`:

```json
		"test": "node --test \"lib/**/*.test.ts\"",
```

- [ ] **Step 2: Escribir la prueba**

`lib/tres/glb.test.ts`:

```ts
import assert from "node:assert/strict"
import { test } from "node:test"
import type { Mesh } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { escribirGlb } from "./glb.ts"

const TRIANGULO = {
	posiciones: new Float32Array([0, 0, 0, 100, 0, 0, 0, 240, 0]),
	normales: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
	indice: new Uint32Array([0, 1, 2])
}

const abrir = async (archivo: Uint8Array<ArrayBuffer>) => {
	let { scene } = await new GLTFLoader().parseAsync(archivo.buffer, "")
	return (scene.children[0] as Mesh).geometry
}

test("lo que escribe se puede abrir con el lector de Three.js", async () => {
	let geometria = await abrir(escribirGlb(TRIANGULO))
	assert.deepEqual([...geometria.getAttribute("position").array], [...TRIANGULO.posiciones])
	assert.deepEqual([...geometria.getAttribute("normal").array], [...TRIANGULO.normales])
	assert.deepEqual([...geometria.getIndex()!.array], [0, 1, 2])
})

test("con pocos vértices usa índices cortos y con muchos, largos", async () => {
	let cuantos = 70_000
	let grande = {
		posiciones: new Float32Array(cuantos * 3),
		normales: new Float32Array(cuantos * 3),
		indice: new Uint32Array([0, 1, cuantos - 1])
	}
	assert.ok((await abrir(escribirGlb(TRIANGULO))).getIndex()!.array instanceof Uint16Array)
	let indice = (await abrir(escribirGlb(grande))).getIndex()!.array
	assert.ok(indice instanceof Uint32Array)
	assert.equal(indice[2], cuantos - 1)
})

test("el largo declarado es el del archivo", () => {
	let archivo = escribirGlb(TRIANGULO)
	assert.equal(new DataView(archivo.buffer).getUint32(8, true), archivo.length)
	assert.equal(archivo.length % 4, 0)
})
```

- [ ] **Step 3: Correrla y ver que falla**

Run: `pnpm test`
Expected: FAIL con `Cannot find module` de `glb.ts`. Las de `lib/lib.test.ts` siguen pasando.

- [ ] **Step 4: Implementar**

`lib/tres/glb.ts`:

```ts
// Escribe una malla como GLB. Lo usan el panel, al subir un STL, y scripts/ejemplos.mjs.
// Las medidas van en milímetros y con Y para arriba, no en metros como sugiere el formato.
export type Malla = {
	posiciones: Float32Array
	normales: Float32Array
	indice: Uint32Array
}

const FLOAT = 5126
const USHORT = 5123
const UINT = 5125
const PARA_VERTICES = 34962
const PARA_INDICES = 34963

// Cada bloque del archivo tiene que medir un múltiplo de 4.
const completar = (bytes: number): number => Math.ceil(bytes / 4) * 4

const limites = (posiciones: Float32Array) => {
	let min = [Infinity, Infinity, Infinity]
	let max = [-Infinity, -Infinity, -Infinity]
	posiciones.forEach((valor, i) => {
		min[i % 3] = Math.min(min[i % 3], valor)
		max[i % 3] = Math.max(max[i % 3], valor)
	})
	return { min, max }
}

export const escribirGlb = ({ posiciones, normales, indice }: Malla): Uint8Array<ArrayBuffer> => {
	let vertices = posiciones.length / 3
	// Con menos de 65.536 vértices, los índices entran en la mitad del lugar.
	let corto = vertices < 65536
	let indices = corto ? new Uint16Array(indice) : indice
	let desdeNormales = posiciones.byteLength
	let desdeIndices = desdeNormales + normales.byteLength
	let largoBin = completar(desdeIndices + indices.byteLength)

	let json = new TextEncoder().encode(JSON.stringify({
		asset: { version: "2.0", generator: "Cretona Labs" },
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [{ mesh: 0 }],
		meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
		buffers: [{ byteLength: largoBin }],
		bufferViews: [
			{ buffer: 0, byteOffset: 0, byteLength: posiciones.byteLength, target: PARA_VERTICES },
			{ buffer: 0, byteOffset: desdeNormales, byteLength: normales.byteLength, target: PARA_VERTICES },
			{ buffer: 0, byteOffset: desdeIndices, byteLength: indices.byteLength, target: PARA_INDICES }
		],
		accessors: [
			{ bufferView: 0, componentType: FLOAT, count: vertices, type: "VEC3", ...limites(posiciones) },
			{ bufferView: 1, componentType: FLOAT, count: vertices, type: "VEC3" },
			{ bufferView: 2, componentType: corto ? USHORT : UINT, count: indices.length, type: "SCALAR" }
		]
	}))

	let largoJson = completar(json.length)
	let archivo = new Uint8Array(12 + 8 + largoJson + 8 + largoBin)
	let vista = new DataView(archivo.buffer)
	let texto = (donde: number, valor: string) => archivo.set(new TextEncoder().encode(valor), donde)

	texto(0, "glTF")
	vista.setUint32(4, 2, true)
	vista.setUint32(8, archivo.length, true)

	vista.setUint32(12, largoJson, true)
	texto(16, "JSON")
	// El JSON se completa con espacios y los datos, con ceros.
	archivo.fill(32, 20, 20 + largoJson)
	archivo.set(json, 20)

	let bin = 20 + largoJson
	vista.setUint32(bin, largoBin, true)
	texto(bin + 4, "BIN")
	;[posiciones, normales, indices].reduce((donde, datos) => {
		archivo.set(new Uint8Array(datos.buffer, datos.byteOffset, datos.byteLength), donde)
		return donde + datos.byteLength
	}, bin + 8)

	return archivo
}
```

- [ ] **Step 5: Correr y commitear**

```bash
pnpm test && pnpm typecheck && pnpm lint
git add lib/tres package.json
git commit -m "Escritor de modelos GLB

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

Expected: PASS.

---

### Task 4: Productos de ejemplo en la base local

**Files:**
- Create: `scripts/ejemplos.mjs`
- Modify: `package.json`, `playwright.config.ts`

**Interfaces:**
- Consumes: `escribirGlb` (tarea 3), RPC `guardar_producto` y bucket `catalogo` (tarea 2), el usuario local con rol (tarea 2).
- Produces: `pnpm db:ejemplos`. Deja publicados **Lámpara Hongo** (`lampara-hongo`, dos partes, $45.000) y **Florero Onda** (`florero-onda`, una parte, sin precio), y en borrador **Organizador Panal** (`organizador-panal`, sin modelo).

- [ ] **Step 1: Escribir el script**

`scripts/ejemplos.mjs`:

```js
// Carga productos de ejemplo en el Supabase local, para tener con qué construir y probar el catálogo.
// Se puede correr las veces que quieras. Se niega a tocar cualquier proyecto que no esté en esta máquina.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { LatheGeometry, Vector2 } from "three"
import { BORDE_DE_PANTALLA, FLORERO, LAMPARA } from "../lib/formas.ts"
import { escribirGlb } from "../lib/tres/glb.ts"

// Una unidad del dibujo son 0,8 mm: así las dos entran en la impresora.
const ESCALA = 0.8
const PISO = 312
const VUELTAS = 96

let estado = JSON.parse(execFileSync("pnpm", ["exec", "supabase", "status", "--output", "json"], { encoding: "utf8" }))
let { origin, hostname } = new URL(estado.API_URL)

if (!["127.0.0.1", "localhost"].includes(hostname)) {
	throw new Error(`Esto es solo para el Supabase local, y ${hostname} no lo es.`)
}

let token = ""

const pedir = async (ruta, metodo, cuerpo, tipo = "application/json") => {
	let respuesta = await fetch(`${origin}${ruta}`, {
		method: metodo,
		headers: { apikey: estado.PUBLISHABLE_KEY, "Content-Type": tipo, ...(token && { Authorization: `Bearer ${token}` }) },
		body: tipo === "application/json" ? JSON.stringify(cuerpo) : cuerpo
	})
	let texto = await respuesta.text()
	if (!respuesta.ok) throw new Error(`${metodo} ${ruta}: ${texto}`)
	return texto ? JSON.parse(texto) : null
}

const aMilimetros = y => (PISO - y) * ESCALA

// Gira el perfil y le marca los pliegues. Queda apoyada en el piso y centrada.
const tornear = (perfil, { pliegues, hondo }) => {
	let base = aMilimetros(perfil[0].y)
	let puntos = perfil.filter((_, i) => i % 3 === 0 || i === perfil.length - 1).map(({ radio, y }) => new Vector2(radio * ESCALA, aMilimetros(y) - base))
	let geometria = new LatheGeometry(puntos, VUELTAS)
	let posicion = geometria.getAttribute("position")
	for (let i = 0; i < posicion.count; i++) {
		let onda = 1 + hondo * Math.cos(pliegues * Math.atan2(posicion.getX(i), posicion.getZ(i)))
		posicion.setXYZ(i, posicion.getX(i) * onda, posicion.getY(i), posicion.getZ(i) * onda)
	}
	geometria.computeVertexNormals()
	return { posiciones: posicion.array, normales: geometria.getAttribute("normal").array, indice: new Uint32Array(geometria.getIndex().array) }
}

const superficie = ({ posiciones: p, indice }) => {
	let total = 0
	for (let i = 0; i < indice.length; i += 3) {
		let [a, b, c] = [indice[i] * 3, indice[i + 1] * 3, indice[i + 2] * 3]
		let u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
		let v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
		total += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2
	}
	return Number(total.toFixed(1))
}

const medir = partes => {
	let min = [Infinity, Infinity, Infinity]
	let max = [-Infinity, -Infinity, -Infinity]
	partes.forEach(({ malla, altura }) => malla.posiciones.forEach((valor, i) => {
		let real = i % 3 === 1 ? valor + altura : valor
		min[i % 3] = Math.min(min[i % 3], real)
		max[i % 3] = Math.max(max[i % 3], real)
	}))
	let [ancho_mm, alto_mm, profundo_mm] = max.map((valor, i) => Number((valor - min[i]).toFixed(1)))
	return { ancho_mm, alto_mm, profundo_mm }
}

// Siempre los mismos, así correrlo de nuevo actualiza en vez de duplicar.
const uuid = numero => `aaaaaaaa-0000-4000-8000-${String(numero).padStart(12, "0")}`

const subir = async (ruta, contenido, tipo) => {
	// El catálogo no deja pisar archivos: se borra y se sube de nuevo.
	await pedir("/storage/v1/object/catalogo", "DELETE", { prefixes: [ruta] })
	await pedir(`/storage/v1/object/catalogo/${ruta}`, "POST", contenido, tipo)
	return ruta
}

const cargar = async ({ numero, partes = [], combinaciones = [], foto, ...datos }) => {
	let id = uuid(numero)
	let archivo = (n, extension) => `productos/${id}/${uuid(numero * 100 + n)}.${extension}`

	let filas = []
	for (let [i, { nombre, malla, altura }] of partes.entries()) {
		let modelo = await subir(archivo(i + 1, "glb"), escribirGlb(malla), "model/gltf-binary")
		filas.push({ nombre, modelo, altura_mm: altura, superficie_mm2: superficie(malla) })
	}
	// Una foto provisoria para todas las combinaciones: la etapa 2 saca las de verdad desde el 3D.
	let imagen = foto && await subir(archivo(99, "webp"), readFileSync(foto), "image/webp")

	await pedir("/rest/v1/rpc/guardar_producto", "POST", {
		datos: {
			id,
			...datos,
			...(partes.length > 0 && medir(partes)),
			partes: filas,
			combinaciones: combinaciones.map(([nombre, ...colores]) => ({ nombre, colores, foto: imagen }))
		}
	})
	console.log(`${datos.nombre}: ${datos.publicado ? "publicado" : "borrador"}`)
}

// Entra como el usuario local, así pasa por los mismos permisos que el panel.
let sesion = await pedir("/auth/v1/token?grant_type=password", "POST", { email: "tonchi@cretona.test", password: "cretona-local" })
token = sesion.access_token

// Un número que no existe: sin WhatsApp no se puede publicar.
let [ajustes] = await pedir("/rest/v1/ajustes?select=whatsapp", "GET")
if (!ajustes.whatsapp) await pedir("/rest/v1/ajustes?id=is.true", "PATCH", { whatsapp: "5490000000000" })

let pie = tornear(LAMPARA.perfil.filter(({ y }) => y >= BORDE_DE_PANTALLA), { pliegues: 0, hondo: 0 })
let pantalla = tornear(LAMPARA.perfil.filter(({ y }) => y <= BORDE_DE_PANTALLA), { pliegues: 32, hondo: 0.012 })
let florero = tornear(FLORERO.perfil, { pliegues: 16, hondo: 0.022 })

await cargar({
	numero: 1,
	slug: "lampara-hongo",
	nombre: "Lámpara Hongo",
	frase: "Prendida, te cambia el living.",
	precio: 45000,
	publicado: true,
	partes: [
		{ nombre: "Pie", malla: pie, altura: 0 },
		{ nombre: "Pantalla", malla: pantalla, altura: aMilimetros(BORDE_DE_PANTALLA) }
	],
	combinaciones: [
		["Coral con pie hueso", "hueso", "coral"],
		["Petróleo con pie coral", "coral", "petroleo"],
		["Berenjena con pie hueso", "hueso", "berenjena"]
	],
	foto: "public/piezas/lampara-impresa.webp"
})

await cargar({
	numero: 2,
	slug: "florero-onda",
	nombre: "Florero Onda",
	frase: "Con flores queda bárbaro. Sin flores, también.",
	precio: null,
	publicado: true,
	partes: [{ nombre: "Florero", malla: florero, altura: 0 }],
	combinaciones: [["Petróleo", "petroleo"], ["Coral", "coral"], ["Hueso", "hueso"]],
	foto: "public/piezas/florero-sin-imprimir.webp"
})

await cargar({
	numero: 3,
	slug: "organizador-panal",
	nombre: "Organizador Panal",
	frase: "Para lápices, llaves y tornillos sin dueño.",
	precio: null,
	publicado: false
})
```

`pedir` con `GET` no puede llevar cuerpo: `JSON.stringify(undefined)` da `undefined`, así que `fetch` lo acepta.

- [ ] **Step 2: Agregar el comando**

En `package.json`, debajo de `db:usuario`, y `db:reset` pasa a dejar todo listo:

```json
		"db:reset": "supabase db reset && pnpm db:ejemplos",
		"db:usuario": "node scripts/usuario-local.mjs",
		"db:ejemplos": "node scripts/usuario-local.mjs && node scripts/ejemplos.mjs",
```

- [ ] **Step 3: Correrlo dos veces y mirar el resultado**

```bash
pnpm db:ejemplos && pnpm db:ejemplos
pnpm exec supabase db query "select slug, publicado, ancho_mm, alto_mm, (select count(*) from partes where producto_id = p.id) partes, (select count(*) from combinaciones where producto_id = p.id) combinaciones from productos p order by orden"
```

Expected: tres filas y ninguna repetida. `lampara-hongo` publicada, 178.2 × 238.4, 2 partes y 3 combinaciones. `florero-onda` publicado, 150.4 × 243.2, 1 y 3. `organizador-panal` en borrador, sin medidas, 0 y 0.

- [ ] **Step 4: Cargarlos antes de las pruebas**

En `playwright.config.ts`, porque la home se arma al compilar y lee la base en ese momento:

```ts
		command: `pnpm db:ejemplos && pnpm build && pnpm start --port ${PUERTO}`,
```

- [ ] **Step 5: Commit**

```bash
pnpm lint
git add scripts/ejemplos.mjs package.json playwright.config.ts
git commit -m "Productos de ejemplo para la base local

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 5: Lecturas públicas y home con productos

**Files:**
- Create: `lib/supabase/publico.ts`, `lib/catalogo/archivos.ts`, `lib/catalogo/datos.ts`, `app/(catalogo)/page.module.css`
- Modify: `app/(catalogo)/page.tsx`
- Test: `pruebas/catalogo.spec.ts`

**Interfaces:**
- Consumes: los productos de ejemplo (tarea 4), `pesos` de `lib/numeros.ts`.
- Produces:
  - `crearClientePublico()`: cliente de Supabase sin sesión, usable adentro de `use cache`.
  - `urlDeArchivo(ruta: string): string`
  - `TAG_CATALOGO = "catalogo"`. El panel la renueva con `updateTag(TAG_CATALOGO)` en la etapa 3.
  - `type ProductoEnGrilla = { id: string, slug: string, nombre: string, frase: string, precio: number | null, foto: string }`
  - `traerPublicados(): Promise<ProductoEnGrilla[]>`

- [ ] **Step 1: Escribir la prueba**

`pruebas/catalogo.spec.ts`:

```ts
import { expect, test } from "./base"

test.use({ storageState: { cookies: [], origins: [] } })

test("la home muestra lo publicado y nada de los borradores", async ({ page }) => {
	await page.goto("/")
	let piezas = page.getByRole("listitem")
	await expect(piezas.filter({ hasText: "Lámpara Hongo" })).toContainText("$45.000")
	await expect(piezas.filter({ hasText: "Florero Onda" })).toContainText("Consultanos el precio")
	await expect(page.getByText("Organizador Panal")).toHaveCount(0)
	expect(await page.content()).not.toContain("organizador-panal")
})

test("las fotos de los productos cargan", async ({ page }) => {
	await page.goto("/")
	await page.waitForLoadState("networkidle")
	let anchos = await page.getByRole("listitem").getByRole("img").evaluateAll(fotos => fotos.map(foto => (foto as HTMLImageElement).naturalWidth))
	expect(anchos).toHaveLength(2)
	for (let ancho of anchos) expect(ancho).toBeGreaterThan(0)
})
```

- [ ] **Step 2: Correrla y ver que falla**

Run: `pnpm exec playwright test --project=chrome pruebas/catalogo.spec.ts`
Expected: FAIL. No hay ningún `listitem`.

- [ ] **Step 3: Cliente público y direcciones de archivos**

`lib/supabase/publico.ts`:

```ts
import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { Database } from "./tipos"

// Sin sesión ni cookies: ve lo mismo que cualquiera. Por eso se puede usar adentro de "use cache".
export const crearClientePublico = () => createClient<Database>(
	process.env.NEXT_PUBLIC_SUPABASE_URL!,
	process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
	{ auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
)
```

`lib/catalogo/archivos.ts`:

```ts
// En la base se guarda la ruta adentro del bucket. La dirección completa se arma acá.
export const urlDeArchivo = (ruta: string): string => (
	`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/catalogo/${ruta}`
)
```

- [ ] **Step 4: Lectura con caché**

`lib/catalogo/datos.ts`:

```ts
import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { crearClientePublico } from "../supabase/publico"
import { urlDeArchivo } from "./archivos"

export const TAG_CATALOGO = "catalogo"

export type ProductoEnGrilla = {
	id: string
	slug: string
	nombre: string
	frase: string
	// Null es "Consultanos el precio".
	precio: number | null
	foto: string
}

// Queda en caché hasta que el panel guarde algo. Si la base no contesta, se sigue sirviendo lo anterior.
export const traerPublicados = async (): Promise<ProductoEnGrilla[]> => {
	"use cache"
	cacheTag(TAG_CATALOGO)
	cacheLife("days")

	let { data, error } = await crearClientePublico()
		.from("productos")
		.select("id, slug, nombre, frase, precio, combinaciones(foto)")
		.eq("publicado", true)
		.order("orden")
		.order("orden", { referencedTable: "combinaciones" })
		.limit(1, { referencedTable: "combinaciones" })
	if (error) throw new Error("No pude traer los productos", { cause: error })

	// Lo publicado siempre tiene al menos una combinación: lo exige guardar_producto.
	return data.map(({ combinaciones: [{ foto }], ...producto }) => ({ ...producto, foto: urlDeArchivo(foto) }))
}
```

- [ ] **Step 5: Mostrarlos en la home**

`app/(catalogo)/page.tsx`:

```tsx
import Image from "next/image"
import Logo from "@/components/Logo"
import { traerPublicados } from "@/lib/catalogo/datos"
import { pesos } from "@/lib/numeros"
import styles from "./page.module.css"

// Provisoria: muestra que los datos llegan. El diseño de la home es la etapa 2.
const HomePage = async () => {
	let productos = await traerPublicados()

	return (
		<main className={styles.main}>
			<h1><Logo className={styles.logo} /></h1>
			{productos.length > 0 ? (
				<ul id="piezas" className={styles.grilla}>
					{productos.map(({ id, nombre, precio, foto }) => (
						<li key={id}>
							{/* Sin optimizar: la foto ya se guarda en su tamaño final. */}
							<Image src={foto} alt={nombre} width={305} height={480} unoptimized />
							<h2>{nombre}</h2>
							<p>{precio === null ? "Consultanos el precio" : pesos(precio)}</p>
						</li>
					))}
				</ul>
			) : (
				<p>Estamos imprimiendo las primeras piezas.</p>
			)}
		</main>
	)
}

export default HomePage
```

`app/(catalogo)/page.module.css`:

```css
.main {
	max-width: 74rem;
	margin-inline: auto;
	padding: var(--margen);
}

.logo {
	width: 152px;
	height: auto;
}

.grilla {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
	gap: 2rem;
	padding-top: 2rem;
}

.grilla img {
	width: 100%;
	height: auto;
}
```

- [ ] **Step 6: Comprobar que se sirve ya armada**

Run: `pnpm build`
Expected: en la tabla de rutas, `/` figura como estática (`○`) y las de `/admin` no.

- [ ] **Step 7: Correr todo y commitear**

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm test:app
git add "app/(catalogo)" lib/catalogo lib/supabase/publico.ts pruebas/catalogo.spec.ts
git commit -m "La home lee los productos publicados

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

Expected: PASS en Chrome y iPhone.

---

### Task 6: Sección Catálogo, solo para el admin

**Files:**
- Create: `lib/supabase/rol.ts`, `app/admin/(panel)/catalogo/page.tsx`, `app/admin/(panel)/catalogo/page.module.css`
- Modify: `lib/datos.ts`, `lib/supabase/sesion.ts`, `lib/catalogo/datos.ts`, `components/Navegacion.tsx`, `components/Cabecera.tsx`, `components/Cabecera.module.css`
- Test: `pruebas/panel.spec.ts`, `pruebas/seguridad-catalogo.spec.ts`

**Interfaces:**
- Consumes: `test.use({ rol: "admin" })` (tarea 2), `urlDeArchivo` (tarea 5).
- Produces:
  - `esAdmin(claims: { app_metadata?: Record<string, unknown> }): boolean`
  - `exigirSesion(): Promise<{ supabase, userId: string, admin: boolean }>` y `exigirAdmin()`, que devuelve lo mismo o responde 404. Todo lo que edite el catálogo en la etapa 3 pasa por `exigirAdmin`.
  - `traerProductosDelPanel(): Promise<ProductoDelPanel[]>`
  - `<Enlace href>`: un link del menú del panel.

- [ ] **Step 1: Escribir las pruebas**

`pruebas/panel.spec.ts`:

```ts
import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "./base"

test.use({ rol: "admin" })

test("el admin llega al catálogo desde el menú y ve también los borradores", async ({ page }) => {
	await page.goto("/admin")
	await page.getByRole("link", { name: "Catálogo" }).click()
	await page.waitForURL("/admin/catalogo")
	await expect(page.getByRole("link", { name: "Catálogo" })).toHaveAttribute("aria-current", "page")
	await expect(page.getByRole("link", { name: "Balance" })).not.toHaveAttribute("aria-current")
	await expect(page.getByRole("listitem").filter({ hasText: "Lámpara Hongo" })).toContainText("Publicado")
	await expect(page.getByRole("listitem").filter({ hasText: "Organizador Panal" })).toContainText("Borrador")
})

test("el menú con tres secciones entra en cualquier ancho", async ({ page }) => {
	for (let width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 800 })
		await page.goto("/admin/catalogo")
		await expect(page.getByRole("link", { name: "Catálogo" })).toBeVisible()
		let sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
		expect(sobra, `a ${width} px`).toBeLessThanOrEqual(0)
	}
})

test("el catálogo del panel es accesible", async ({ page }) => {
	await page.goto("/admin/catalogo")
	await expect(page.getByRole("listitem").first()).toBeVisible()
	await page.waitForTimeout(800)
	let { violations } = await new AxeBuilder({ page }).analyze()
	expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([])
})
```

Agregá al final de `pruebas/seguridad-catalogo.spec.ts`:

```ts
test("sin rol admin, el catálogo del panel no existe", async ({ page }) => {
	let respuesta = await page.goto("/admin/catalogo")
	expect(respuesta!.status()).toBe(404)
	expect(await page.content()).not.toContain("Organizador Panal")

	// Escrita de otra forma puede esquivar el proxy, pero no la lectura de datos.
	await page.goto("/admin/%63atalogo")
	await page.waitForLoadState("networkidle")
	expect(await page.content()).not.toContain("Organizador Panal")

	await page.goto("/admin")
	await expect(page.getByText("−$851.900").first()).toBeVisible()
	await expect(page.getByRole("link", { name: "Catálogo" })).toHaveCount(0)
})

test("sin sesión, el catálogo del panel manda al login", async ({ request, baseURL }) => {
	let respuesta = await request.get(`${baseURL}/admin/catalogo`, { maxRedirects: 0, headers: { cookie: "" } })
	expect(respuesta.status()).toBe(307)
	expect(respuesta.headers().location).toContain("/login")
})
```

- [ ] **Step 2: Correrlas y ver que fallan**

Run: `pnpm exec playwright test --project=chrome pruebas/panel.spec.ts`
Expected: FAIL. No existe el link "Catálogo".

- [ ] **Step 3: Saber quién es admin**

`lib/supabase/rol.ts`:

```ts
// El rol va en app_metadata: cada uno lo puede leer en su sesión, pero no cambiárselo. Es el mismo dato que
// miran las políticas de la base, que son las que mandan.
export const esAdmin = ({ app_metadata }: { app_metadata?: Record<string, unknown> }): boolean => app_metadata?.rol === "admin"
```

`lib/datos.ts`: cambiá el import de `next/navigation`, sumá el de `esAdmin` y reemplazá `exigirSesion`:

```ts
import { notFound, redirect } from "next/navigation"
import { esAdmin } from "./supabase/rol"
```

```ts
// Verifica la sesión y devuelve el cliente. Todo lo que lee o escribe datos pasa por acá.
export const exigirSesion = async () => {
	let supabase = await crearCliente()
	let { data } = await supabase.auth.getClaims()
	if (!data?.claims) redirect("/login")
	return { supabase, userId: data.claims.sub, admin: esAdmin(data.claims) }
}

// Lo mismo, para lo que toca el catálogo.
export const exigirAdmin = async () => {
	let sesion = await exigirSesion()
	if (!sesion.admin) notFound()
	return sesion
}
```

- [ ] **Step 4: Cerrar la puerta en el proxy**

Así la respuesta es un 404 de verdad: cuando la página ya empezó a mandarse, `notFound()` no puede cambiar el código. En `lib/supabase/sesion.ts`, sumá `import { esAdmin } from "./rol"`, dejá las constantes así:

```ts
const LOGIN = "/login"
const PANEL = "/admin"
const SOLO_ADMIN = ["/admin/catalogo", "/admin/vista"]
// Ninguna página vive acá: Next contesta con su 404.
const NO_EXISTE = "/no-existe"
const HEADERS_DE_CACHE = ["cache-control", "expires", "pragma"]

// Si la sesión se renovó en este pedido, las cookies nuevas tienen que viajar igual.
const conLaSesion = (destino: NextResponse, respuesta: NextResponse) => {
	respuesta.cookies.getAll().forEach(galleta => destino.cookies.set(galleta))
	HEADERS_DE_CACHE.forEach(clave => {
		let valor = respuesta.headers.get(clave)
		if (valor) destino.headers.set(clave, valor)
	})
	return destino
}
```

y reemplazá todo lo que sigue a `let { data } = await supabase.auth.getClaims()` por:

```ts
	let ruta = request.nextUrl.pathname
	let enLogin = ruta === LOGIN
	let ir = (a: string) => new URL(a, request.url)

	if (data?.claims && !esAdmin(data.claims) && SOLO_ADMIN.some(base => ruta === base || ruta.startsWith(`${base}/`))) {
		return conLaSesion(NextResponse.rewrite(ir(NO_EXISTE)), respuesta)
	}

	if (Boolean(data?.claims) !== enLogin) return respuesta

	// Sin sesión va al login; con sesión, el login no tiene sentido.
	return conLaSesion(NextResponse.redirect(ir(enLogin ? PANEL : LOGIN)), respuesta)
}
```

- [ ] **Step 5: Lectura para el panel**

Al final de `lib/catalogo/datos.ts`, con `import { exigirAdmin } from "../datos"` arriba:

```ts
export type ProductoDelPanel = {
	id: string
	nombre: string
	precio: number | null
	publicado: boolean
	// Un borrador puede no tener ninguna todavía.
	foto: string | null
}

// Sin caché: acá siempre se ve lo último guardado, borradores incluidos.
export const traerProductosDelPanel = async (): Promise<ProductoDelPanel[]> => {
	let { supabase } = await exigirAdmin()
	let { data, error } = await supabase
		.from("productos")
		.select("id, nombre, precio, publicado, combinaciones(foto)")
		.order("orden")
		.order("orden", { referencedTable: "combinaciones" })
		.limit(1, { referencedTable: "combinaciones" })
	if (error) throw new Error("No pude traer los productos", { cause: error })
	return data.map(({ combinaciones, ...producto }) => ({
		...producto,
		foto: combinaciones.length > 0 ? urlDeArchivo(combinaciones[0].foto) : null
	}))
}
```

- [ ] **Step 6: La página**

`app/admin/(panel)/catalogo/page.tsx`:

```tsx
import type { Metadata } from "next"
import Image from "next/image"
import { Suspense } from "react"
import Pagina from "@/components/Pagina"
import { traerProductosDelPanel } from "@/lib/catalogo/datos"
import { pesos } from "@/lib/numeros"
import styles from "./page.module.css"

export const metadata: Metadata = { title: "Catálogo" }

const Lista = async () => {
	let productos = await traerProductosDelPanel()
	if (productos.length === 0) return <p>Todavía no cargaste ningún producto.</p>

	return (
		<ul className={styles.lista}>
			{productos.map(({ id, nombre, precio, publicado, foto }) => (
				<li key={id} className={styles.fila}>
					<div className={styles.foto}>
						{foto && <Image src={foto} alt="" width={61} height={96} unoptimized />}
					</div>
					<div className={styles.textos}>
						<strong>{nombre}</strong>
						<span>{precio === null ? "Sin precio" : pesos(precio)}</span>
					</div>
					<span className={styles.estado}>{publicado ? "Publicado" : "Borrador"}</span>
				</li>
			))}
		</ul>
	)
}

const CatalogoPage = () => (
	<Pagina>
		<main className={styles.main}>
			<h1 className={styles.titulo}>Catálogo</h1>
			<Suspense fallback={<p>Buscando los productos…</p>}>
				<Lista />
			</Suspense>
		</main>
	</Pagina>
)

export default CatalogoPage
```

`app/admin/(panel)/catalogo/page.module.css`:

```css
.main {
	display: grid;
	gap: 1.25rem;
	padding-top: clamp(1rem, 3vw, 2rem);
}

.titulo {
	font-family: var(--fuente-titulo), sans-serif;
	font-size: clamp(2rem, 4.5vw, 3rem);
	font-weight: 800;
	letter-spacing: -0.055em;
	line-height: 1;
}

.lista {
	display: grid;
	gap: 0.5rem;
}

.fila {
	display: flex;
	align-items: center;
	gap: 1rem;
	min-height: 76px;
	padding: 0.6rem 1.25rem 0.6rem 0.6rem;
	border-radius: var(--radio);
	background: var(--crema);
}

.foto {
	display: grid;
	flex: none;
	place-items: center;
	width: 56px;
	height: 64px;
}

.foto img {
	width: auto;
	height: 100%;
	object-fit: contain;
}

.textos {
	display: grid;
	flex: 1;
	min-width: 0;
	line-height: 1.3;
	overflow-wrap: anywhere;
}

.estado {
	flex: none;
	font-weight: 600;
}
```

- [ ] **Step 7: El menú**

`components/Navegacion.tsx`, entero:

```tsx
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ViewTransition, type ReactNode } from "react"
import styles from "./Cabecera.module.css"

// De izquierda a derecha, como se ven: la página que entra viene del lado de su link.
const ORDEN = ["/admin", "/admin/cotizador", "/admin/catalogo"]

// La última que coincide, porque "/admin" es el comienzo de todas.
const lugarDe = (ruta: string): number => ORDEN.findLastIndex(href => ruta === href || ruta.startsWith(`${href}/`))

export const Enlace = ({ href, children }: { href: string, children: ReactNode }) => {
	let actual = lugarDe(usePathname())
	let propio = ORDEN.indexOf(href)

	return (
		<Link
			href={href}
			className={styles.enlace}
			transitionTypes={[propio < actual ? "a-la-izquierda" : "a-la-derecha"]}
			aria-current={propio === actual ? "page" : undefined}
		>
			{children}
			{propio === actual && (
				<ViewTransition name="subrayado" share="subrayado" default="none">
					<span className={styles.subrayado} />
				</ViewTransition>
			)}
		</Link>
	)
}

const Navegacion = ({ children }: { children?: ReactNode }) => (
	<nav className={styles.nav} aria-label="Secciones">
		<Enlace href="/admin">Balance</Enlace>
		<Enlace href="/admin/cotizador">Cotizador</Enlace>
		{children}
	</nav>
)

export default Navegacion
```

`components/Cabecera.tsx`, entero:

```tsx
import { Suspense } from "react"
import { exigirSesion } from "@/lib/datos"
import styles from "./Cabecera.module.css"
import Logo from "./Logo"
import Navegacion, { Enlace } from "./Navegacion"

const EnlaceAlCatalogo = async () => {
	let { admin } = await exigirSesion()
	return admin ? <Enlace href="/admin/catalogo">Catálogo</Enlace> : null
}

const Cabecera = () => (
	// El nombre va acá y no en el CSS Module, que se lo cambiaría y la animación no lo encontraría.
	<header className={styles.cabecera} style={{ viewTransitionName: "cabecera" }}>
		<Logo className={styles.logo} />
		<Navegacion>
			{/* Guarda el lugar mientras se sabe quién entró, para que el menú no salte. */}
			<Suspense fallback={<span className={`${styles.enlace} ${styles.reservado}`} aria-hidden="true">Catálogo</span>}>
				<EnlaceAlCatalogo />
			</Suspense>
		</Navegacion>
	</header>
)

export default Cabecera
```

En `components/Cabecera.module.css`, `.cabecera` cambia `gap: 1rem;` por:

```css
	/* En el celu, con tres secciones, el menú baja a su propio renglón. */
	flex-wrap: wrap;
	gap: 0 1rem;
```

y después de `.enlace` va:

```css
.reservado {
	visibility: hidden;
}
```

- [ ] **Step 8: Correr todo**

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm test:app && pnpm test:seguridad
```

Expected: PASS.

- [ ] **Step 9: Mirarlo**

Con `pnpm dev`, entrá a `http://localhost:3000/login` con el usuario local. Revisá a 390 px y a 1440 px que el menú no salte al cargar, que el subrayado se deslice entre las tres secciones y que Balance y Cotizador se vean igual que antes.

- [ ] **Step 10: Commit**

```bash
git add -A app/admin components lib pruebas
git commit -m "Sección Catálogo en el panel, solo para el admin

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 7: README y cierre de la etapa

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: instrucciones para levantar el proyecto y para publicarlo más adelante.

- [ ] **Step 1: Actualizar el README**

La primera línea de descripción:

```md
Catálogo público y app de gestión: balance del proyecto y cotizador de piezas. Next.js, Supabase y Vercel.

- `/` es público: el catálogo.
- `/admin` pide sesión: balance, cotizador y, si la cuenta es admin, el catálogo.
```

En "Correrla en tu máquina", cambiá la línea de `pnpm db:usuario`:

```sh
pnpm db:ejemplos  # crea el usuario de prueba, te muestra la contraseña y carga productos de ejemplo
```

En la tabla de comandos, la fila de `db:reset` y una nueva:

```md
| `pnpm db:reset` | Borra la base local **con todo lo que hayas cargado** y la arma de cero, con los ejemplos |
| `pnpm db:ejemplos` | Vuelve a cargar los productos de ejemplo, sin tocar lo demás |
```

Antes de "Producción":

````md
## Quién puede editar el catálogo

La cuenta que tenga `rol: admin`. En la base local ya viene puesto. En producción se da una sola vez, desde el SQL
Editor de Supabase, y después hay que salir y volver a entrar:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || '{"rol": "admin"}'
where email = 'tu-mail';
```

Al publicar el catálogo por primera vez, el orden es: migración, rol y recién ahí la app.
````

- [ ] **Step 2: Comprobar todo desde cero**

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm test:app && pnpm test:seguridad
git status --short
```

Expected: PASS, y solo `README.md` modificado.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "README: catálogo, rol admin y productos de ejemplo

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

## Qué queda para los próximos planes

- **Etapa 2, sitio público:** diseño de la home, `/productos/[slug]` con las siete escenas, guion, fondos, WhatsApp, transiciones, versión sin animaciones, imagen al compartir, indexado y las fotos de cada combinación sacadas del 3D.
- **Etapa 3, panel:** ficha del producto con subida de STL en un worker, vista previa, orden, banners, ajustes y la dirección a partir del nombre. Primero, una prueba con un STL de Tonchi.
