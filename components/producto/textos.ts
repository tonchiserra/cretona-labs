import { nombreDeColor, type Color } from "@/lib/catalogo/colores"
import type { Producto } from "@/lib/catalogo/tipos"

const UN_DECIMAL = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 1 })

// De milímetros a "20,9 cm".
export const centimetros = (mm: number): string => `${UN_DECIMAL.format(mm / 10)} cm`

const CUANTAS = ["", "una", "dos", "tres", "cuatro", "cinco", "seis"]

// El título de cada escena es fijo. El texto lo puede cambiar el panel; si lo deja vacío, va este. Son los mismos para
// una lámpara y para un florero: hablan de "la pieza" o de los colores, nunca de "ella" o "la tuya".
// Tampoco cuentan cómo se fabrica: en la web pública no se habla de eso.
export const textosDe = ({ textos, partes }: Pick<Producto, "textos"> & { partes: unknown[] }) => {
	let conVarias = partes.length > 1
	return {
		cerca: { titulo: "Dale una vuelta", texto: textos.cerca || "No tiene lado malo. Va contra la pared o en el medio de la mesa." },
		partes: { titulo: `Son ${CUANTAS[partes.length] ?? partes.length} partes`, texto: textos.partes || "Por eso puede llevar más de un color." },
		medidas: { titulo: "Hacele lugar", texto: textos.medidas || "Medí el estante antes de pedir. Después no digas que no te avisamos." },
		colores: conVarias
			? { titulo: "Elegí los colores", texto: textos.colores || "Uno para cada parte. El pedido sale con los que dejes elegidos, y los tachados están agotados." }
			: { titulo: "Elegí el color", texto: textos.colores || "El pedido sale con el que dejes elegido. Los tachados están agotados." }
	}
}

// Lo que se lee en Google y al compartir el link, donde la frase sola no alcanza para saber qué es.
export const descripcionDe = ({ nombre, frase }: Pick<Producto, "nombre" | "frase">, disponibles: Color[]): string => {
	let inicio = frase || nombre
	let punto = /[.!?…]$/.test(inicio) ? "" : "."
	let nombres = disponibles.map(color => nombreDeColor(color).toLocaleLowerCase("es-AR"))
	let colores = nombres.length > 3 ? `${nombres.length} colores` : new Intl.ListFormat("es-AR", { type: "disjunction" }).format(nombres)
	return `${inicio}${punto} Se hace a pedido${colores && `, en ${colores}`}.`
}

// Cuánto ocupa una letra del título, en em y a ojo. Alcanza para que el nombre entre en su lugar.
const anchoDeLetra = (letra: string): number => {
	if (/[mwMW]/.test(letra)) return 0.88
	if (/[iíljft.,'!¡ ]/.test(letra)) return 0.3
	return /[A-ZÁÉÍÓÚÑ]/.test(letra) ? 0.68 : 0.56
}

const anchoDe = (texto: string): number => [...texto].reduce((total, letra) => total + anchoDeLetra(letra) - 0.03, 0)

// La palabra más larga manda en el ancho y la cantidad de renglones en el alto: con las dos, el nombre sale
// lo más grande que entra, tenga una palabra o seis.
export const medirNombre = (nombre: string): { palabra: number, renglones: number } => {
	let palabras = nombre.trim().split(/\s+/)
	let palabra = Math.max(2.6, ...palabras.map(anchoDe))
	let renglones = 1
	let usado = 0
	palabras.forEach(texto => {
		let ancho = anchoDe(texto)
		if (usado > 0 && usado + 0.31 + ancho > palabra) {
			renglones++
			usado = 0
		}
		usado += (usado > 0 ? 0.31 : 0) + ancho
	})
	return { palabra: Number(palabra.toFixed(2)), renglones }
}
