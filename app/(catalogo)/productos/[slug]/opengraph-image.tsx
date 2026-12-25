import { cacheLife, cacheTag } from "next/cache"
import { notFound } from "next/navigation"
import { TAG_CATALOGO, traerPublicados } from "@/lib/catalogo/datos"
import { fondoPara } from "@/lib/catalogo/fondos"
import { dibujarPieza } from "./dibujo"

export const alt = "La pieza, impresa en 3D por Cretona Labs"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Dibujarla lleva un rato: se hace una vez y se guarda hasta que el panel cambia algo.
const dibujar = async (slug: string) => {
	"use cache"
	cacheTag(TAG_CATALOGO)
	cacheLife("days")

	let producto = (await traerPublicados()).find(otro => otro.slug === slug)
	let combinacion = producto?.combinaciones[0]
	if (!producto || !combinacion || producto.partes.length === 0) return null
	let { partes } = producto
	let { colores } = combinacion
	// El mismo fondo que la tarjeta y la portada.
	let fondo = fondoPara({ colores, superficies: partes.map(({ superficie }) => superficie), slug })
	return dibujarPieza({ partes, colores, fondo, medida: size })
}

const Imagen = async ({ params }: { params: Promise<{ slug: string }> }) => {
	let { slug } = await params
	let imagen = await dibujar(slug)
	if (!imagen) notFound()
	return new Response(imagen, { headers: { "Content-Type": contentType } })
}

export default Imagen
