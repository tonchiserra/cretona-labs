// Los productos que se muestran con algo puesto. Va por dirección, que no cambia una vez publicado el producto.
// Los números salen de medir la pieza: si se cambia el modelo, hay que volver a tomarlos.

export type Tablet = {
	// En mm.
	ancho: number
	alto: number
	grosor: number
	// Dónde queda el centro cuando está apoyada. X a la derecha, Y desde la mesa, Z al frente.
	centro: [number, number, number]
	// Cuánto se recuesta para atrás, en grados.
	inclinacion: number
}

export type EnUso = {
	titulo: string
	texto: string
	// Para cuando no se puede mostrar en movimiento.
	foto: { src: string, alt: string }
	tablet: Tablet
}

const EN_USO: Partial<Record<string, EnUso>> = {
	"soporte-persiana": {
		titulo: "Así queda con la tablet",
		texto: "La de acá es un iPad Air de 10,9 pulgadas, a escala. La apoyás y listo: queda inclinada para leer, cocinar o mirar una serie.",
		foto: { src: "/uso/soporte-persiana.webp", alt: "El Soporte Persiana con una tablet de 10,9 pulgadas apoyada" },
		tablet: { ancho: 247.6, alto: 178.5, grosor: 6.1, centro: [0, 195.7, -0.6], inclinacion: 17 }
	}
}

export const enUsoDe = (slug: string): EnUso | null => EN_USO[slug] ?? null
