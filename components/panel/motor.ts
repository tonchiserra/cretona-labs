// Todo lo que necesita Three.js, en un solo archivo que se pide aparte: la ficha se ve y se puede escribir
// antes de que cargue.
import type { BufferGeometry } from "three"
import type { Color } from "@/lib/catalogo/colores"
import { crearEscenaDeProducto, type ParteEnEscena } from "@/lib/tres/producto"
import type { Terna } from "@/lib/tres/stl-armado"

export { armarGeometria, cargarModelo, crearEscenaDeProducto } from "@/lib/tres/producto"

export const medirGeometria = (geometria: BufferGeometry): Terna => {
	geometria.computeBoundingBox()
	let { min, max } = geometria.boundingBox!
	return [max.x - min.x, max.y - min.y, max.z - min.z]
}

const SIN_WEBP = "Este navegador no puede guardar las fotos de la pieza. Cargala desde Chrome en la compu. Lo que escribiste sigue acá."

// Una por combinación. Se sacan en una escena aparte, así salen iguales aunque la de la ficha esté plegada o girada.
export const sacarFotos = async (partes: ParteEnEscena[], combinaciones: Color[][], alAvanzar: (hechas: number) => void): Promise<Blob[]> => {
	let escena = crearEscenaDeProducto(partes)
	try {
		await escena.preparacion
		let fotos: Blob[] = []
		for (let colores of combinaciones) {
			alAvanzar(fotos.length)
			let foto = await escena.fotografiar(colores)
			// Safari no sabe escribir WebP: en vez de avisar, devuelve un PNG.
			if (foto.type !== "image/webp") throw new Error(SIN_WEBP)
			fotos.push(foto)
		}
		return fotos
	} finally {
		escena.destruir()
	}
}
