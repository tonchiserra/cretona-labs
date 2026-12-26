// Lo que se está cargando en la ficha: cómo se arma desde lo guardado y cómo se convierte en lo que se guarda.
import type { BufferGeometry } from "three"
import { urlDeArchivo } from "@/lib/catalogo/archivos"
import { NEUTRO, nombreSugerido, type Color } from "@/lib/catalogo/colores"
import type { Medidas, Producto, Textos } from "@/lib/catalogo/tipos"
import { leerNumero, paraCampo } from "@/lib/numeros"
import { apilar, medirPieza, type Terna } from "@/lib/tres/stl-armado"

export type ParteDeFicha = {
	clave: string
	nombre: string
	giro: Terna
	altura: string
	// Se acomoda sola arriba de la anterior. Si la escribiste a mano, no se toca.
	apilada: boolean
	// El STL que acabás de subir. Vacío si es el que ya estaba guardado.
	archivo: string
}

export type CombinacionDeFicha = {
	clave: string
	// Vacío usa el sugerido.
	nombre: string
	// Por la clave de cada parte, así se pueden reordenar y sacar partes sin que se mezclen.
	colores: Record<string, Color>
}

// Una foto real. Puede estar guardada o recién elegida.
export type FotoDeFicha = {
	clave: string
	// Lo que se muestra.
	vista: string
	// Dónde está en el bucket. Null si todavía no se subió, y entonces está en imagen.
	ruta: string | null
	imagen: Blob | null
	ancho: number
	alto: number
}

export type Datos = {
	nombre: string
	frase: string
	precio: string
	precioAnterior: string
	textos: Textos
	// De abajo para arriba.
	partes: ParteDeFicha[]
	combinaciones: CombinacionDeFicha[]
	reales: FotoDeFicha[]
}

export type Modelo = {
	// Cómo lo conoce el worker.
	id: string
	// Cambia si cambia la forma: con esto se sabe si las fotos siguen sirviendo.
	huella: string
	superficie: number
	// Null mientras se baja lo guardado.
	geometria: BufferGeometry | null
	tamanio: Terna | null
	// Dónde está en el bucket. Null si todavía no se subió, y entonces está en glb.
	ruta: string | null
	glb: Blob | null
}

export type Modelos = Record<string, Modelo>

const SIN_TEXTOS: Textos = { cerca: "", partes: "", medidas: "", colores: "" }

const rutaDe = (direccion: string): string => direccion.slice(urlDeArchivo("").length)

export const alturaDe = ({ altura }: ParteDeFicha): number => leerNumero(altura) ?? NaN

export const coloresDe = ({ colores }: CombinacionDeFicha, partes: ParteDeFicha[]): Color[] => partes.map(({ clave }) => colores[clave])

// La misma forma y los mismos colores dan la misma foto: si ya está sacada, no se repite.
export const firmaDeFoto = (partes: ParteDeFicha[], modelos: Modelos, colores: Color[]): string => (
	JSON.stringify([partes.map(parte => [modelos[parte.clave].huella, parte.giro, alturaDe(parte)]), colores])
)

export const abrirDatos = (producto: Producto | null): { datos: Datos, modelos: Modelos, fotos: [string, string][] } => {
	let partes = producto?.partes.map(({ nombre, giro, altura }, i): ParteDeFicha => (
		{ clave: `parte-${i}`, nombre, giro, altura: paraCampo(altura), apilada: false, archivo: "" }
	)) ?? []
	let modelos = Object.fromEntries(producto?.partes.map(({ modelo, superficie }, i): [string, Modelo] => {
		let ruta = rutaDe(modelo)
		return [`parte-${i}`, { id: ruta, huella: ruta, superficie, geometria: null, tamanio: null, ruta, glb: null }]
	}) ?? [])
	let combinaciones = producto?.combinaciones.map(({ nombre, colores }, i): CombinacionDeFicha => (
		{ clave: `combinacion-${i}`, nombre, colores: Object.fromEntries(partes.map(({ clave }, j) => [clave, colores[j]])) }
	)) ?? []
	return {
		datos: {
			nombre: producto?.nombre ?? "",
			frase: producto?.frase ?? "",
			precio: paraCampo(producto?.precio ?? null),
			precioAnterior: paraCampo(producto?.precioAnterior ?? null),
			textos: producto?.textos ?? SIN_TEXTOS,
			partes,
			combinaciones,
			reales: producto?.fotos.map(({ archivo, ancho, alto }) => (
				{ clave: archivo, vista: archivo, ruta: rutaDe(archivo), imagen: null, ancho, alto }
			)) ?? []
		},
		modelos,
		fotos: combinaciones.map((combinacion, i) => [
			firmaDeFoto(partes, modelos, coloresDe(combinacion, partes)),
			rutaDe(producto!.combinaciones[i].foto)
		])
	}
}

const superficiesDe = (partes: ParteDeFicha[], modelos: Modelos) => partes.map(({ nombre, clave }) => ({ nombre, superficie: modelos[clave].superficie }))

export const nombreDe = (combinacion: CombinacionDeFicha, partes: ParteDeFicha[], modelos: Modelos): string => (
	combinacion.nombre.trim() || nombreSugerido(superficiesDe(partes, modelos), coloresDe(combinacion, partes))
)

// NaN es que hay algo escrito y no se entiende: al revisar, salta.
const leerPrecio = (texto: string): number | null => texto.trim() ? leerNumero(texto) ?? NaN : null

// Lo que se va a guardar, sin los archivos. Sirve para revisar y para saber si hay cambios.
export const resumir = ({ nombre, frase, precio, precioAnterior, textos, partes, combinaciones, reales }: Datos, modelos: Modelos) => ({
	nombre: nombre.trim(),
	frase: frase.trim(),
	precio: leerPrecio(precio),
	precioAnterior: leerPrecio(precioAnterior),
	textos,
	partes: partes.map(parte => ({ nombre: parte.nombre.trim(), giro: parte.giro, altura: alturaDe(parte), huella: modelos[parte.clave].huella })),
	combinaciones: combinaciones.map(combinacion => ({ nombre: nombreDe(combinacion, partes, modelos), colores: coloresDe(combinacion, partes) })),
	fotos: reales.map(({ clave }) => clave)
})

// Vuelve a apilar las que se acomodan solas, después de girar, sumar o cambiar de lugar.
export const acomodar = (partes: ParteDeFicha[], modelos: Modelos): ParteDeFicha[] => {
	let ubicadas = partes.flatMap(({ clave, giro, apilada, altura }) => {
		let { tamanio } = modelos[clave]
		return tamanio ? [{ tamanio, giro, altura: apilada ? null : leerNumero(altura) ?? 0 }] : []
	})
	if (ubicadas.length < partes.length) return partes
	let alturas = apilar(ubicadas)
	return partes.map((parte, i) => parte.apilada ? { ...parte, altura: paraCampo(alturas[i]) } : parte)
}

// Al simplificar, el alto puede cambiar unas décimas.
const CASI = 0.35

// De lo guardado no se sabe si la altura se escribió a mano: si coincide con apilarla, es que no.
export const reconocerApiladas = (partes: ParteDeFicha[], modelos: Modelos): ParteDeFicha[] => {
	let previas: ParteDeFicha[] = []
	partes.forEach(parte => {
		let [sola] = acomodar([...previas, { ...parte, apilada: true }], modelos).slice(-1)
		previas.push({ ...parte, apilada: Math.abs(alturaDe(sola) - alturaDe(parte)) <= CASI })
	})
	// Para calcular hace falta fijar las anteriores, pero lo que se muestra es siempre lo guardado.
	return partes.map((parte, i) => ({ ...parte, apilada: previas[i].apilada }))
}

export const medidasDe = (partes: ParteDeFicha[], modelos: Modelos): Medidas | null => {
	let ubicadas = partes.flatMap(parte => {
		let { tamanio } = modelos[parte.clave]
		return tamanio ? [{ tamanio, giro: parte.giro, altura: leerNumero(parte.altura) ?? 0 }] : []
	})
	return partes.length > 0 && ubicadas.length === partes.length ? medirPieza(ubicadas) : null
}

// Con los colores que hay. La parte más grande cambia en cada una; las demás quedan como en la anterior.
export const nuevaCombinacion = (
	clave: string,
	{ partes, combinaciones }: Pick<Datos, "partes" | "combinaciones">,
	modelos: Modelos,
	disponibles: Color[]
): CombinacionDeFicha => {
	let base = disponibles.includes(NEUTRO) ? NEUTRO : disponibles[0] ?? NEUTRO
	let principal = partes.reduce((grande, parte) => modelos[parte.clave].superficie > modelos[grande.clave].superficie ? parte : grande, partes[0])
	let anterior = combinaciones.at(-1)?.colores ?? {}
	let resto = partes.filter(parte => parte !== principal).map(parte => anterior[parte.clave] ?? base)
	let usados = combinaciones.map(({ colores }) => colores[principal.clave])
	// Primero los que no se usaron ni se confunden con las otras partes.
	let color = disponibles.find(posible => ![...usados, ...resto].includes(posible)) ?? disponibles.find(posible => !usados.includes(posible)) ?? base
	return {
		clave,
		nombre: "",
		colores: Object.fromEntries(partes.map(parte => [parte.clave, parte === principal ? color : anterior[parte.clave] ?? base]))
	}
}

// "pantalla_hongo-v2.stl" → "Pantalla hongo v2"
export const nombreDeArchivo = (archivo: string): string => {
	let limpio = archivo.replace(/\.stl$/i, "").replace(/[_\-\s]+/g, " ").trim().slice(0, 40).trim()
	return limpio ? limpio[0].toLocaleUpperCase("es-AR") + limpio.slice(1) : "Parte"
}
