import "server-only"
import { createHash } from "node:crypto"
import { cacheLife, cacheTag } from "next/cache"
import { exigirAdmin } from "../datos"
import { crearClientePublico } from "../supabase/publico"
import { urlDeArchivo } from "./archivos"
import { lasQueHay, type Color } from "./colores"
import { leerPiezas } from "./panel"
import { piezasDePortada, VERSION_DE_ESCENA, type PiezaParaFotografiar } from "./portada"
import type { Ajustes, Banner, EscenaDePortada, LugarDeBanner, Producto } from "./tipos"

// El panel la renueva con updateTag(TAG_CATALOGO) cada vez que guarda.
export const TAG_CATALOGO = "catalogo"

const COLUMNAS = `
	id, slug, nombre, frase, precio, precio_anterior, publicado,
	texto_cerca, texto_partes, texto_medidas, texto_colores,
	ancho_mm, alto_mm, profundo_mm,
	partes(nombre, modelo, giro_x, giro_y, giro_z, altura_mm, superficie_mm2, orden),
	combinaciones(nombre, colores, foto, orden),
	fotos(archivo, ancho, alto, orden)
` as const

const pedirProductos = (cliente: ReturnType<typeof crearClientePublico>) => cliente
	.from("productos")
	.select(COLUMNAS)
	.order("orden")
	.order("orden", { referencedTable: "partes" })
	.order("orden", { referencedTable: "combinaciones" })
	.order("orden", { referencedTable: "fotos" })

type Fila = NonNullable<Awaited<ReturnType<typeof pedirProductos>>["data"]>[number]

const armar = (fila: Fila): Producto => ({
	id: fila.id,
	slug: fila.slug,
	nombre: fila.nombre,
	frase: fila.frase,
	precio: fila.precio,
	precioAnterior: fila.precio_anterior,
	publicado: fila.publicado,
	textos: {
		cerca: fila.texto_cerca,
		partes: fila.texto_partes,
		medidas: fila.texto_medidas,
		colores: fila.texto_colores
	},
	medidas: fila.ancho_mm && fila.alto_mm && fila.profundo_mm
		? { ancho: fila.ancho_mm, alto: fila.alto_mm, profundo: fila.profundo_mm }
		: null,
	partes: fila.partes.map(parte => ({
		nombre: parte.nombre,
		modelo: urlDeArchivo(parte.modelo),
		giro: [parte.giro_x, parte.giro_y, parte.giro_z],
		altura: parte.altura_mm,
		superficie: parte.superficie_mm2
	})),
	combinaciones: fila.combinaciones.map(({ nombre, colores, foto }) => ({
		nombre,
		// La base solo acepta "#rrggbb".
		colores: colores as Color[],
		foto: urlDeArchivo(foto)
	})),
	fotos: fila.fotos.map(({ archivo, ancho, alto }) => ({ archivo: urlDeArchivo(archivo), ancho, alto }))
})

// ---------- Público ----------
// Queda en caché hasta que el panel guarda algo. Si la base no contesta, se sigue sirviendo lo anterior.

export const traerPublicados = async (): Promise<Producto[]> => {
	"use cache"
	cacheTag(TAG_CATALOGO)
	cacheLife("days")

	let [{ data, error }, { colores }] = await Promise.all([
		pedirProductos(crearClientePublico()).eq("publicado", true),
		traerAjustes()
	])
	if (error || !data) throw new Error("No pude traer los productos", { cause: error })
	// Una combinación con un color agotado no se muestra en ningún lado.
	return data.map(armar).map(producto => ({ ...producto, combinaciones: lasQueHay(producto.combinaciones, colores) }))
}

export const traerBanner = async (lugar: LugarDeBanner): Promise<Banner> => {
	"use cache"
	cacheTag(TAG_CATALOGO)
	cacheLife("days")

	let { data, error } = await crearClientePublico().from("banners").select().eq("lugar", lugar).single()
	if (error || !data) throw new Error("No pude traer el banner", { cause: error })
	return {
		titulo: data.titulo,
		acento: data.acento,
		texto: data.texto,
		boton: data.boton,
		enlace: data.enlace,
		imagen: data.imagen ? urlDeArchivo(data.imagen) : null,
		imagenAlt: data.imagen_alt
	}
}

export const traerAjustes = async (): Promise<Ajustes> => {
	"use cache"
	cacheTag(TAG_CATALOGO)
	cacheLife("days")

	let { data, error } = await crearClientePublico().from("ajustes").select("whatsapp, instagram, demora, colores").single()
	if (error || !data) throw new Error("No pude traer los ajustes", { cause: error })
	return { ...data, colores: data.colores as Color[] }
}

// Null si el panel todavía no la armó.
export const traerPortada = async (): Promise<EscenaDePortada | null> => {
	"use cache"
	cacheTag(TAG_CATALOGO)
	cacheLife("days")

	let { data, error } = await crearClientePublico().from("portada").select("carpeta, piezas").single()
	if (error || !data) throw new Error("No pude traer la portada", { cause: error })
	return data.carpeta ? { carpeta: urlDeArchivo(`portada/${data.carpeta}`), piezas: leerPiezas(data.piezas) ?? [] } : null
}

// ---------- Panel ----------
// Sin caché: acá siempre se ve lo último guardado, borradores incluidos.

export const traerProductosDelPanel = async (): Promise<Producto[]> => {
	let { supabase } = await exigirAdmin()
	let { data, error } = await pedirProductos(supabase)
	if (error || !data) throw new Error("No pude traer los productos", { cause: error })
	return data.map(armar)
}

export const traerProductoDelPanel = async (id: string): Promise<Producto | null> => {
	let { supabase } = await exigirAdmin()
	let { data, error } = await pedirProductos(supabase).eq("id", id).maybeSingle()
	if (error) throw new Error("No pude traer el producto", { cause: error })
	return data && armar(data)
}

type Supabase = Awaited<ReturnType<typeof exigirAdmin>>["supabase"]

// Lo que tiene que mostrar la portada según la lista de ahora. La firma cambia con cualquier cosa que cambie la foto.
export const portadaQueVa = async (supabase: Supabase): Promise<{ firma: string, piezas: PiezaParaFotografiar[] } | null> => {
	let [{ data }, { data: ajustes }] = await Promise.all([
		pedirProductos(supabase).eq("publicado", true),
		supabase.from("ajustes").select("colores").single()
	])
	if (!data || !ajustes) return null
	let piezas = piezasDePortada(data.map(armar), ajustes.colores as Color[])
	return { firma: createHash("sha256").update(JSON.stringify([VERSION_DE_ESCENA, piezas])).digest("hex"), piezas }
}

// Null si no hay nada que rehacer: está al día, o el banner principal tiene una imagen propia y la escena no se ve.
export const traerPortadaPendiente = async (): Promise<{ firma: string, piezas: PiezaParaFotografiar[] } | null> => {
	let { supabase } = await exigirAdmin()
	let [queVa, { data: guardada }, { data: banner }] = await Promise.all([
		portadaQueVa(supabase),
		supabase.from("portada").select("firma").single(),
		supabase.from("banners").select("imagen").eq("lugar", "principal").single()
	])
	if (!queVa || !guardada || !banner || banner.imagen || guardada.firma === queVa.firma) return null
	return queVa
}
