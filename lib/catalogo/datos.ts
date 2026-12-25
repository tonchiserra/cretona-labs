import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { exigirAdmin } from "../datos"
import { crearClientePublico } from "../supabase/publico"
import { urlDeArchivo } from "./archivos"
import type { Color } from "./colores"
import type { Ajustes, Banner, LugarDeBanner, Producto } from "./tipos"

// El panel la renueva con updateTag(TAG_CATALOGO) cada vez que guarda.
export const TAG_CATALOGO = "catalogo"

const COLUMNAS = `
	id, slug, nombre, frase, precio, publicado,
	texto_impresion, texto_cerca, texto_partes, texto_medidas, texto_colores,
	ancho_mm, alto_mm, profundo_mm,
	partes(nombre, modelo, giro_x, giro_y, giro_z, altura_mm, superficie_mm2, orden),
	combinaciones(nombre, colores, foto, orden)
` as const

const pedirProductos = (cliente: ReturnType<typeof crearClientePublico>) => cliente
	.from("productos")
	.select(COLUMNAS)
	.order("orden")
	.order("orden", { referencedTable: "partes" })
	.order("orden", { referencedTable: "combinaciones" })

type Fila = NonNullable<Awaited<ReturnType<typeof pedirProductos>>["data"]>[number]

const armar = (fila: Fila): Producto => ({
	id: fila.id,
	slug: fila.slug,
	nombre: fila.nombre,
	frase: fila.frase,
	precio: fila.precio,
	publicado: fila.publicado,
	textos: {
		impresion: fila.texto_impresion,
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
		// La base solo acepta los cuatro de la marca.
		colores: colores as Color[],
		foto: urlDeArchivo(foto)
	}))
})

// ---------- Público ----------
// Queda en caché hasta que el panel guarda algo. Si la base no contesta, se sigue sirviendo lo anterior.

export const traerPublicados = async (): Promise<Producto[]> => {
	"use cache"
	cacheTag(TAG_CATALOGO)
	cacheLife("days")

	let { data, error } = await pedirProductos(crearClientePublico()).eq("publicado", true)
	if (error || !data) throw new Error("No pude traer los productos", { cause: error })
	return data.map(armar)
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

	let { data, error } = await crearClientePublico().from("ajustes").select("whatsapp, instagram, demora").single()
	if (error || !data) throw new Error("No pude traer los ajustes", { cause: error })
	return data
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
