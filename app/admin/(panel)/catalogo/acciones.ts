"use server"

import { randomUUID } from "node:crypto"
import { updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { TAG_CATALOGO } from "@/lib/catalogo/datos"
import {
	esUuid,
	explicarError,
	leerAjustes,
	leerBanner,
	leerProducto,
	MAXIMO,
	NO_SE_GUARDO,
	revisarBanner,
	revisarProducto,
	type Problema
} from "@/lib/catalogo/panel"
import { slugDe } from "@/lib/catalogo/slug"
import { exigirAdmin } from "@/lib/datos"

export type Resultado = { error: string | null, campo?: string }

export type Permiso = { ruta: string, direccion: string }

type Cliente = Awaited<ReturnType<typeof exigirAdmin>>["supabase"]

const BUCKET = "catalogo"
const MAXIMO_DE_ARCHIVOS = MAXIMO.partes + MAXIMO.combinaciones + MAXIMO.fotos
const NO_SE_SUBIO = "No pude preparar la subida. Fijate la conexión y probá de nuevo."

const OK: Resultado = { error: null }

const problema = ({ campo, mensaje }: Problema): Resultado => ({ error: mensaje, campo })

// Un permiso por archivo: el navegador lo sube directo a Supabase, porque Vercel no deja pasar más de 4,5 MB.
// Los nombres los elige el servidor, así nadie puede pisar un archivo que ya existe.
const permitir = async (supabase: Cliente, rutas: string[]): Promise<Permiso[] | null> => {
	let permisos = await Promise.all(rutas.map(async ruta => {
		let { data } = await supabase.storage.from(BUCKET).createSignedUploadUrl(ruta)
		return data && { ruta, direccion: data.signedUrl }
	}))
	let otorgados = permisos.filter(permiso => permiso !== null)
	return otorgados.length === rutas.length ? otorgados : null
}

const archivosDe = async (supabase: Cliente, id: string): Promise<string[] | null> => {
	let carpeta = `productos/${id}`
	let { data } = await supabase.storage.from(BUCKET).list(carpeta, { limit: 1000 })
	return data && data.map(({ name }) => `${carpeta}/${name}`)
}

// Lo que ya se guardó, guardado está: si no se puede borrar un archivo viejo, la próxima vez se vuelve a intentar.
const borrarArchivos = async (supabase: Cliente, rutas: string[]) => {
	if (rutas.length === 0) return
	let { error } = await supabase.storage.from(BUCKET).remove(rutas)
	if (error) console.error("Quedaron archivos sin borrar", rutas, error)
}

// ---------- Productos ----------

export const pedirPermisos = async (id: string, modelos: number, fotos: number): Promise<Resultado & { permisos: Permiso[] }> => {
	let { supabase } = await exigirAdmin()
	let validos = [modelos, fotos].every(cuantos => Number.isInteger(cuantos) && cuantos >= 0) && modelos + fotos <= MAXIMO_DE_ARCHIVOS
	if (!esUuid(id) || !validos) return { error: NO_SE_SUBIO, permisos: [] }

	let nombrar = (cuantos: number, extension: string) => Array.from({ length: cuantos }, () => `productos/${id}/${randomUUID()}.${extension}`)
	let permisos = await permitir(supabase, [...nombrar(modelos, "glb"), ...nombrar(fotos, "webp")])
	return permisos ? { error: null, permisos } : { error: NO_SE_SUBIO, permisos: [] }
}

export const guardarProducto = async (dato: unknown): Promise<Resultado & { slug: string, faltanArchivos?: boolean }> => {
	let { supabase } = await exigirAdmin()

	let producto = leerProducto(dato)
	if (!producto) return { error: NO_SE_GUARDO, slug: "" }
	let encontrado = revisarProducto(producto)
	if (encontrado) return { ...problema(encontrado), slug: "" }

	// Que el producto nunca apunte a un archivo que no terminó de subir.
	let subidos = await archivosDe(supabase, producto.id)
	if (!subidos) return { error: NO_SE_GUARDO, slug: "" }
	let enUso = [
		...producto.partes.map(({ modelo }) => modelo),
		...producto.combinaciones.map(({ foto }) => foto),
		...producto.fotos.map(({ archivo }) => archivo)
	]
	if (enUso.some(ruta => !subidos.includes(ruta))) {
		return { error: "Se perdió un archivo en el camino. Volvé a guardar y lo subo de nuevo.", slug: "", faltanArchivos: true }
	}

	let { data: slug, error } = await supabase.rpc("guardar_producto", {
		datos: {
			id: producto.id,
			slug: slugDe(producto.nombre),
			nombre: producto.nombre,
			frase: producto.frase,
			precio: producto.precio,
			precio_anterior: producto.precioAnterior,
			publicado: producto.publicado,
			texto_cerca: producto.textos.cerca,
			texto_partes: producto.textos.partes,
			texto_medidas: producto.textos.medidas,
			texto_colores: producto.textos.colores,
			ancho_mm: producto.medidas?.ancho ?? null,
			alto_mm: producto.medidas?.alto ?? null,
			profundo_mm: producto.medidas?.profundo ?? null,
			partes: producto.partes.map(({ nombre, modelo, giro: [x, y, z], altura, superficie }) => ({
				nombre,
				modelo,
				giro_x: x,
				giro_y: y,
				giro_z: z,
				altura_mm: altura,
				superficie_mm2: superficie
			})),
			combinaciones: producto.combinaciones,
			fotos: producto.fotos
		}
	})
	if (error || !slug) return { error: error ? explicarError(error) : NO_SE_GUARDO, slug: "" }

	updateTag(TAG_CATALOGO)
	await borrarArchivos(supabase, subidos.filter(ruta => !enUso.includes(ruta)))
	return { error: null, slug }
}

export const borrarProducto = async (id: string): Promise<Resultado> => {
	let { supabase } = await exigirAdmin()
	let noSeBorro = "No se pudo borrar. Fijate la conexión y probá de nuevo."
	if (!esUuid(id)) return { error: noSeBorro }

	let archivos = await archivosDe(supabase, id)
	if (!archivos) return { error: noSeBorro }
	// Primero el producto: si se cortara acá, mejor un archivo suelto que un producto publicado sin su modelo.
	let { error } = await supabase.from("productos").delete().eq("id", id)
	if (error) return { error: noSeBorro }

	updateTag(TAG_CATALOGO)
	await borrarArchivos(supabase, archivos)
	redirect("/admin/catalogo", "replace")
}

export const moverProducto = async (id: string, hacia: "arriba" | "abajo"): Promise<Resultado> => {
	let { supabase } = await exigirAdmin()
	let noSeMovio = "No pude cambiar el orden. Fijate la conexión y probá de nuevo."
	if (!esUuid(id) || (hacia !== "arriba" && hacia !== "abajo")) return { error: noSeMovio }

	let { data } = await supabase.from("productos").select("id, orden").order("orden").order("creado_en")
	if (!data) return { error: noSeMovio }
	let desde = data.findIndex(producto => producto.id === id)
	let hasta = hacia === "arriba" ? desde - 1 : desde + 1
	if (desde < 0 || !data[hasta]) return OK

	let ordenados = data.toSpliced(desde, 1).toSpliced(hasta, 0, data[desde])
	// Se numeran todos de nuevo y se guardan solo los que cambiaron: así también se arregla un orden repetido.
	let cambios = await Promise.all(ordenados.flatMap(({ id: cual, orden }, i) => (
		orden === i ? [] : [supabase.from("productos").update({ orden: i }).eq("id", cual).select("id").single()]
	)))
	updateTag(TAG_CATALOGO)
	return cambios.some(({ error }) => error) ? { error: noSeMovio } : OK
}

// ---------- Banners ----------

export const pedirPermisoDeBanner = async (): Promise<Resultado & { permiso: Permiso | null }> => {
	let { supabase } = await exigirAdmin()
	let permisos = await permitir(supabase, [`banners/${randomUUID()}.webp`])
	return permisos ? { error: null, permiso: permisos[0] } : { error: NO_SE_SUBIO, permiso: null }
}

export const guardarBanner = async (dato: unknown): Promise<Resultado> => {
	let { supabase } = await exigirAdmin()

	let banner = leerBanner(dato)
	if (!banner) return { error: NO_SE_GUARDO }
	let encontrado = revisarBanner(banner)
	if (encontrado) return problema(encontrado)

	let { lugar, imagenAlt, ...campos } = banner
	let { data: anterior } = await supabase.from("banners").select("imagen").eq("lugar", lugar).single()
	if (!anterior) return { error: NO_SE_GUARDO }
	if (banner.imagen && banner.imagen !== anterior.imagen) {
		let { error: noEsta } = await supabase.storage.from(BUCKET).info(banner.imagen)
		if (noEsta) return { error: "La imagen no terminó de subir. Volvé a guardar." }
	}

	let { error } = await supabase.from("banners").update({ ...campos, imagen_alt: imagenAlt }).eq("lugar", lugar).select("lugar").single()
	if (error) return { error: explicarError(error) }

	updateTag(TAG_CATALOGO)
	if (anterior.imagen !== banner.imagen) await borrarArchivos(supabase, [anterior.imagen].filter(Boolean))
	return OK
}

// ---------- Ajustes ----------

export const guardarAjustes = async (dato: unknown): Promise<Resultado> => {
	let { supabase } = await exigirAdmin()

	let leidos = leerAjustes(dato)
	if (leidos.problema) return problema(leidos.problema)
	let { ajustes } = leidos

	if (!ajustes.whatsapp) {
		let { count, error } = await supabase.from("productos").select("id", { count: "exact", head: true }).eq("publicado", true)
		if (error) return { error: NO_SE_GUARDO }
		if (count) {
			return problema({
				campo: "whatsapp",
				mensaje: "No lo podés dejar vacío mientras haya productos publicados: es a donde te escriben. Cambialo por otro número o pasá los productos a borrador."
			})
		}
	}

	let { error } = await supabase.from("ajustes").update(ajustes).eq("id", true).select("id").single()
	if (error) return { error: explicarError(error) }

	updateTag(TAG_CATALOGO)
	return OK
}
