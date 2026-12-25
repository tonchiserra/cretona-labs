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

// El título de cada escena es fijo. El texto lo puede cambiar el panel; si lo deja vacío, va este.
export const textosDe = ({ textos, partes, combinaciones }: Producto) => {
	let conVarias = combinaciones.length > 1
	return {
		impresion: { titulo: "Vos bajás, ella sube", texto: textos.impresion || "Acá tarda lo que tardes vos. En la impresora, bastante más." },
		cerca: { titulo: "Vení, acercate", texto: textos.cerca || "¿Ves las rayitas? Son las capas. Así se hizo." },
		partes: { titulo: `Son ${CUANTAS[partes.length] ?? partes.length}`, texto: textos.partes || "Cada parte se imprime por su lado. Después se juntan." },
		medidas: { titulo: "Hacele lugar", texto: textos.medidas || "Medí antes el estante. Después no digas que no te avisamos." },
		colores: conVarias
			? { titulo: "Elegí la tuya", texto: textos.colores || "Probalas todas. No se ofende ninguna." }
			: { titulo: "Viene así", texto: textos.colores || "Un solo color, pero le queda bárbaro." }
	}
}

// Cuánto ocupa una letra de Montserrat ExtraBold, en em y a ojo. Alcanza para que el nombre llene su lugar.
const anchoDeLetra = (letra: string): number => {
	if (/[mwMW]/.test(letra)) return 0.95
	if (/[iíljft.,'!¡ ]/.test(letra)) return 0.36
	return /[A-ZÁÉÍÓÚÑ]/.test(letra) ? 0.74 : 0.62
}

const anchoDe = (texto: string): number => [...texto].reduce((total, letra) => total + anchoDeLetra(letra) - 0.05, 0)

// La palabra más larga manda en el ancho y la cantidad de renglones en el alto: con las dos, el nombre sale
// lo más grande que entra, tenga una palabra o seis.
export const medirNombre = (nombre: string): { palabra: number, renglones: number, sangria: number } => {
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
	// El aire que cada letra trae a la izquierda, que en este tamaño se nota: se descuenta para que quede a plomo.
	let sangria = /^[ATVWXYJ]/i.test(nombre.trim()) ? 0.01 : /^[CGOQS]/i.test(nombre.trim()) ? 0.035 : 0.055
	return { palabra: Number(palabra.toFixed(2)), renglones, sangria }
}
