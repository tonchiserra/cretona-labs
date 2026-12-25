import { chocan, type Color } from "@/lib/catalogo/colores"
import { textoSobre } from "@/lib/catalogo/fondos"

// Los que se pueden dibujar pegados a la pieza, del más legible al menos: primero el del texto. Quedan afuera el
// del fondo y los que choquen con alguna parte.
const posibles = (fondo: Color, pieza: Color[]): Color[] => {
	let opciones: Color[] = [textoSobre(fondo), "petroleo", "coral", "hueso"]
	return opciones.filter(opcion => opcion !== fondo && ![fondo, ...pieza].some(color => chocan(color, opcion)))
}

// Para las líneas y los números.
export const colorDeLinea = (fondo: Color, pieza: Color[]): Color => posibles(fondo, pieza)[0]

// Para la punta de la impresora, que va encima de la pieza: si se puede, de un color que la pieza no tenga.
export const colorDePunta = (fondo: Color, pieza: Color[]): Color => (
	posibles(fondo, pieza).find(opcion => !pieza.includes(opcion)) ?? colorDeLinea(fondo, pieza)
)
