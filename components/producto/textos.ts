import type { Producto } from "@/lib/catalogo/tipos"

const UN_DECIMAL = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 1 })
const FIJO = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const ENTERO = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 })

// De milímetros a "20,9 cm".
export const centimetros = (mm: number): string => `${UN_DECIMAL.format(mm / 10)} cm`

// Siempre con un decimal, para que no salte mientras cuenta.
export const centimetrosFijos = (mm: number): string => `${FIJO.format(mm / 10)} cm`

export const entero = (numero: number): string => ENTERO.format(numero)

const CUANTAS = ["", "una", "dos", "tres", "cuatro", "cinco", "seis"]

// El título de cada escena es fijo. El texto lo puede cambiar el panel; si lo deja vacío, va este. Son los mismos para
// una lámpara y para un florero: hablan de "la pieza" o de los colores, nunca de "ella" o "la tuya".
export const textosDe = ({ textos, partes, combinaciones }: Producto) => {
	let conVarias = combinaciones.length > 1
	return {
		// El espacio duro es para que no corte en "la".
		impresion: { titulo: "Vos bajás, la\u00a0pieza sube", texto: textos.impresion || "Así se imprime, de abajo para arriba. En la impresora tarda bastante más que vos." },
		cerca: { titulo: "Vení, acercate", texto: textos.cerca || "Esas rayitas son las capas, una arriba de la otra. La pieza que te llega también las tiene." },
		partes: { titulo: `Son ${CUANTAS[partes.length] ?? partes.length} partes`, texto: textos.partes || "Se imprimen por separado, por eso cada una puede ir de otro color. Después se juntan." },
		medidas: { titulo: "Hacele lugar", texto: textos.medidas || "Medí el estante antes de pedir. Después no digas que no te avisamos." },
		colores: conVarias
			? { titulo: "Elegí los colores", texto: textos.colores || "Probá todas las combinaciones, que ninguna se ofende. El pedido sale con la que dejes elegida." }
			: { titulo: "Viene así", texto: textos.colores || "Por ahora hay una sola combinación, y le queda bárbara." }
	}
}

// Lo que se lee en Google y al compartir el link, donde la frase sola no alcanza para saber qué es.
export const descripcionDe = ({ nombre, frase, combinaciones }: Pick<Producto, "nombre" | "frase" | "combinaciones">): string => {
	let inicio = frase || nombre
	let punto = /[.!?…]$/.test(inicio) ? "" : "."
	return `${inicio}${punto} Se imprime en 3D a pedido${combinaciones.length > 1 ? `, en ${combinaciones.length} combinaciones de color` : ""}.`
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
