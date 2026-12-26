// La escena de la portada: qué productos van, dónde se para cada uno y cómo se llaman las fotos. Las saca
// lib/tres/portada.ts en el panel, y la home las muestra.
import { lasQueHay, type Color } from "./colores.ts"
import { enUsoDe, type Tablet } from "./enUso.ts"
import type { Parte, Producto } from "./tipos"

// Los primeros publicados de la lista, en el mismo orden.
export const MAXIMO_EN_PORTADA = 6

// Si cambia cómo se ve la escena, subir este número hace que el panel la rehaga.
export const VERSION_DE_ESCENA = 1

export type Orientacion = "ancho" | "angosto"

// La tapa es la mañana, con más definición. Los cuadros son el día entero, y pasan con el scroll.
export const SERIES = {
	ancho: { cuadros: 36, ancho: 1600, alto: 900, tapa: { ancho: 2400, alto: 1350 } },
	angosto: { cuadros: 30, ancho: 720, alto: 1280, tapa: { ancho: 1080, alto: 1920 } }
} as const satisfies Record<Orientacion, unknown>

export const ORIENTACIONES = Object.keys(SERIES) as Orientacion[]

export const nombreDeTapa = (orientacion: Orientacion): string => `${orientacion}-tapa.webp`
export const nombreDeCuadro = (orientacion: Orientacion, i: number): string => `${orientacion}-${String(i).padStart(2, "0")}.webp`

export const ARCHIVOS_DE_PORTADA: string[] = ORIENTACIONES.flatMap(orientacion => [
	nombreDeTapa(orientacion),
	...Array.from({ length: SERIES[orientacion].cuadros }, (_, i) => nombreDeCuadro(orientacion, i))
])

// La parte que se prende de noche: la que se llama "Pantalla". Null si no es una lámpara.
export const pantallaDe = (partes: Pick<Parte, "nombre">[]): number | null => {
	let cual = partes.findIndex(({ nombre }) => /^pantalla\b/i.test(nombre.trim()))
	return cual < 0 ? null : cual
}

export type PiezaParaFotografiar = {
	id: string
	partes: Pick<Parte, "modelo" | "giro" | "altura">[]
	colores: Color[]
	tablet: Tablet | null
	pantalla: number | null
}

// Todo lo que cambia la foto, y nada más: si se corrige un nombre o un precio no hace falta sacarla de nuevo.
export const piezasDePortada = (productos: Pick<Producto, "id" | "slug" | "publicado" | "partes" | "combinaciones">[], disponibles: Color[]): PiezaParaFotografiar[] => (
	productos.filter(({ publicado }) => publicado).slice(0, MAXIMO_EN_PORTADA).map(({ id, slug, partes, combinaciones }) => ({
		id,
		partes: partes.map(({ modelo, giro, altura }) => ({ modelo, giro, altura })),
		colores: lasQueHay(combinaciones, disponibles)[0]?.colores ?? [],
		tablet: enUsoDe(slug)?.tablet ?? null,
		pantalla: pantallaDe(partes)
	}))
)

// ---------- Siluetas ----------

// En % de la foto, desde arriba a la izquierda.
export type Contorno = [number, number][]
export type PiezaEnPortada = { producto: string } & Record<Orientacion, Contorno>

const en100 = (valor: number): string => `${Number(valor.toFixed(2))}%`

// La caja de la pieza en la foto, como "inset", y su silueta adentro de esa caja, para "polygon". El último punto
// repite el primero: así se puede restar de otra forma.
export const zonaDe = (contorno: Contorno): { caja: string, forma: string } => {
	if (contorno.length < 3) return { caja: "50%", forma: "0 0, 0 0, 0 0" }
	let [xs, ys] = [contorno.map(([x]) => x), contorno.map(([, y]) => y)]
	let [izquierda, derecha, arriba, abajo] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
	let punto = ([x, y]: [number, number]) => (
		`${en100(((x - izquierda) / (derecha - izquierda || 1)) * 100)} ${en100(((y - arriba) / (abajo - arriba || 1)) * 100)}`
	)
	return {
		caja: [arriba, 100 - derecha, 100 - abajo, izquierda].map(en100).join(" "),
		forma: [...contorno, contorno[0]].map(punto).join(", ")
	}
}

// ---------- Reparto ----------
// Todo en mm, con X a la derecha, Y para arriba y Z al frente. La mesa está en Y 0 y la pared atrás.

export const PARED = -425

type Punto = [number, number, number]

export type Toma = {
	camara: Punto
	mira: Punto
	// De arriba a abajo, en grados.
	campo: number
	proporcion: number
	// La parte de la foto que ocupan las piezas, de 0 a 1 desde arriba a la izquierda. El resto es para el texto, y
	// los bordes se cortan en las pantallas que no tienen la misma forma.
	desde: number
	hasta: number
	techo: number
}

export const TOMAS: Record<Orientacion, Toma> = {
	ancho: { camara: [-110, 340, 1720], mira: [-140, 235, 0], campo: 30.6, proporcion: 16 / 9, desde: 0.425, hasta: 0.945, techo: 0.24 },
	angosto: { camara: [16, 440, 1900], mira: [12, 390, 0], campo: 36.5, proporcion: 9 / 16, desde: 0.11, hasta: 0.89, techo: 0.405 }
}

// Lo que ocupa una pieza ya girada, con lo que lleve puesto.
export type Bulto = { ancho: number, alto: number, profundo: number }

export type Lugar = {
	x: number
	y: number
	z: number
	escala: number
	// Lo que tiene abajo para quedar más alta. Null si va sobre la mesa.
	tarima: Bulto | null
}

const ESCALA = { maxima: 1.5, minima: 0.4, paso: 0.02 }
// Una pieza muy chica se agranda hasta esto: si no, no se vería ni se podría tocar.
const LADO_MINIMO = 100
const AIRE = 0.022
// Cuánto se puede meter una pieza de adelante sobre una de atrás. En 1 no se tocan.
const CRUCE = 0.86

const resta = (a: Punto, b: Punto): Punto => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const escalar = (a: Punto, b: Punto): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cruz = (a: Punto, b: Punto): Punto => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unidad = (a: Punto): Punto => {
	let largo = Math.hypot(...a)
	return [a[0] / largo, a[1] / largo, a[2] / largo]
}

// Dónde cae un punto en la foto, de 0 a 1 desde arriba a la izquierda.
export const proyectar = ({ camara, mira, campo, proporcion }: Toma, punto: Punto): { u: number, v: number } => {
	let frente = unidad(resta(mira, camara))
	let derecha = unidad(cruz(frente, [0, 1, 0]))
	let arriba = cruz(derecha, frente)
	let desdeCamara = resta(punto, camara)
	let medio = escalar(desdeCamara, frente) * Math.tan((campo * Math.PI) / 360)
	return {
		u: 0.5 + escalar(desdeCamara, derecha) / (2 * medio * proporcion),
		v: 0.5 - escalar(desdeCamara, arriba) / (2 * medio)
	}
}

// Cuánto de la foto ocupa un milímetro a esa profundidad.
const porMilimetro = (toma: Toma, z: number): number => proyectar(toma, [1, 0, z]).u - proyectar(toma, [0, 0, z]).u

const xEn = (toma: Toma, u: number, y: number, z: number): number => {
	let x = 0
	for (let i = 0; i < 5; i++) x += (u - proyectar(toma, [x, y, z]).u) / porMilimetro(toma, z)
	return x
}

// La altura que hay que darle a algo que está en "z" para que su base se vea donde se ve "y" en "delante".
const subirHasta = (toma: Toma, z: number, y: number, delante: number): number => {
	let v = proyectar(toma, [0, y, delante]).v
	let porMm = proyectar(toma, [0, 0, z]).v - proyectar(toma, [0, 1, z]).v
	return (proyectar(toma, [0, 0, z]).v - v) / porMm
}

type Puesto = { u: number, y: number, z: number }

// Una al lado de la otra y en orden, alternando adelante y atrás.
const enZigzag = (toma: Toma, bultos: Bulto[]): Puesto[] => {
	let [adelante, atras] = [330, -190]
	let zs = bultos.map((_, i) => i % 2 === 0 ? adelante : atras)
	let medios = bultos.map(({ ancho }, i) => (ancho / 2) * porMilimetro(toma, zs[i]))
	let centros: number[] = []
	bultos.forEach((_, i) => {
		let porLaDeAlLado = i > 0 ? centros[i - 1] + (medios[i - 1] + medios[i]) * CRUCE : 0
		let porLaDeSuFila = i > 1 ? centros[i - 2] + medios[i - 2] + medios[i] + AIRE : 0
		centros.push(Math.max(porLaDeAlLado, porLaDeSuFila))
	})
	let principio = Math.min(...centros.map((centro, i) => centro - medios[i]))
	let final = Math.max(...centros.map((centro, i) => centro + medios[i]))
	let lugar = (toma.desde + toma.hasta) / 2
	return bultos.map((_, i) => {
		let vecinas = [bultos[i - 1], bultos[i + 1]].filter(Boolean).map(({ alto }) => alto)
		let y = zs[i] === adelante ? 0 : Math.max(90, subirHasta(toma, atras, Math.max(...vecinas) * 0.6, adelante))
		return { u: lugar + centros[i] - (principio + final) / 2, y, z: zs[i] }
	})
}

// De a dos por fila, de arriba a abajo. Si son impares, la primera va sola arriba.
const enFilas = (toma: Toma, bultos: Bulto[]): Puesto[] => {
	let cuantas = Math.ceil(bultos.length / 2)
	let zs = [[230], [-130, 300], [-250, 60, 370]][cuantas - 1]
	let lugar = (toma.desde + toma.hasta) / 2
	let puestos: Puesto[] = []
	let techo = 0
	// Se arma desde la de adelante, que es la que decide cuánto hay que subir las otras.
	for (let fila = cuantas - 1; fila >= 0; fila--) {
		let z = zs[fila]
		let impar = bultos.length % 2
		let inicio = impar ? Math.max(0, fila * 2 - 1) : fila * 2
		let final = impar ? fila * 2 + 1 : fila * 2 + 2
		let suyos = bultos.slice(inicio, final)
		let y = fila === cuantas - 1 ? 0 : Math.max(90, subirHasta(toma, z, techo, zs[fila + 1]))
		let medios = suyos.map(({ ancho }) => (ancho / 2) * porMilimetro(toma, z))
		let aire = Math.max(AIRE, Math.min(0.09, (toma.hasta - toma.desde - medios.reduce((suma, medio) => suma + medio * 2, 0)) / 2))
		let ancho = medios.reduce((suma, medio) => suma + medio * 2, 0) + aire * (suyos.length - 1)
		let u = lugar - ancho / 2
		suyos.forEach((_, i) => {
			puestos[inicio + i] = { u: u + medios[i], y, z }
			u += medios[i] * 2 + aire
		})
		techo = y + Math.max(...suyos.map(({ alto }) => alto)) * 0.93
	}
	return puestos
}

// Lo más grande que entra, sin taparse ni pisar el lugar del texto.
export const repartir = (orientacion: Orientacion, bultos: Bulto[]): Lugar[] => {
	if (bultos.length === 0) return []
	let toma = TOMAS[orientacion]
	let propias = bultos.map(({ ancho, alto }) => Math.max(1, LADO_MINIMO / Math.max(ancho, alto)))
	let acomodar = orientacion === "ancho" ? enZigzag : enFilas

	for (let escala = ESCALA.maxima; ; escala -= ESCALA.paso) {
		let grandes = bultos.map(({ ancho, alto, profundo }, i) => {
			let cuanto = escala * propias[i]
			return { ancho: ancho * cuanto, alto: alto * cuanto, profundo: profundo * cuanto }
		})
		let puestos = acomodar(toma, grandes)
		let entran = puestos.every(({ u, y, z }, i) => {
			let medio = (grandes[i].ancho / 2) * porMilimetro(toma, z)
			return u - medio >= toma.desde - 0.001 && u + medio <= toma.hasta + 0.001 && proyectar(toma, [0, y + grandes[i].alto, z]).v >= toma.techo
		})
		if (!entran && escala > ESCALA.minima) continue
		return puestos.map(({ u, y, z }, i) => ({
			x: xEn(toma, u, y, z),
			y,
			z,
			escala: escala * propias[i],
			tarima: y > 0
				? { ancho: grandes[i].ancho + 70, alto: y, profundo: Math.min(grandes[i].profundo + 70, (z - PARED - 4) * 2) }
				: null
		}))
	}
}
