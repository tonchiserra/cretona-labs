import { ErrorDelPanel } from "./subir"

const LADO_MAXIMO = 2400
const PESO_MAXIMO = 5 * 1024 * 1024
// Se baja de a poco solo si hace falta: a 2400 px casi siempre alcanza con la primera.
const CALIDADES = [0.86, 0.76, 0.64, 0.5]

// Achica la imagen y la pasa a WebP, sin que salga del navegador. De paso se pierden los datos que guarda el celular,
// como dónde se sacó la foto.
export const prepararImagen = async (archivo: File): Promise<{ imagen: Blob, ancho: number, alto: number }> => {
	let original = await createImageBitmap(archivo).catch(() => {
		throw new ErrorDelPanel("No pude abrir esa imagen. Probá con un JPG, un PNG o un WebP.")
	})
	let escala = Math.min(1, LADO_MAXIMO / Math.max(original.width, original.height))
	let lienzo = document.createElement("canvas")
	lienzo.width = Math.round(original.width * escala)
	lienzo.height = Math.round(original.height * escala)
	let pincel = lienzo.getContext("2d")!
	pincel.imageSmoothingQuality = "high"
	pincel.drawImage(original, 0, 0, lienzo.width, lienzo.height)
	original.close()

	for (let calidad of CALIDADES) {
		let imagen = await new Promise<Blob | null>(lista => { lienzo.toBlob(lista, "image/webp", calidad) })
		if (imagen?.type !== "image/webp") throw new ErrorDelPanel("Este navegador no puede preparar la imagen. Cargala desde Chrome en la compu.")
		if (imagen.size <= PESO_MAXIMO) return { imagen, ancho: lienzo.width, alto: lienzo.height }
	}
	throw new ErrorDelPanel("Esa imagen pesa más de 5 MB incluso achicada. Probá con otra.")
}
