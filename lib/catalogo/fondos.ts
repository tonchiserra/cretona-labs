import { chocan, COLORES, type Color } from "./colores.ts"

type Pieza = {
	// Un color por parte.
	colores: Color[]
	// Superficie de cada parte, en el mismo orden.
	superficies: number[]
	// Hace que dos piezas del mismo color no caigan siempre en el mismo fondo.
	slug?: string
}

const semillaDe = (slug: string): number => [...slug].reduce((total, letra) => (total * 31 + letra.charCodeAt(0)) % 9973, 7)

// Los fondos que le quedan bien a una pieza. Primero los que contrastan con todas sus partes; después, los
// que coinciden con una parte chica. Nunca el color de la parte más grande.
export const fondosPara = ({ colores, superficies, slug = "" }: Pieza): Color[] => {
	let principal = colores[superficies.indexOf(Math.max(...superficies))] ?? colores[0]
	let posibles = COLORES.filter(fondo => fondo !== principal && !colores.some(color => chocan(color, fondo)))
	let plenos = posibles.filter(fondo => !colores.includes(fondo))
	let corrimiento = plenos.length > 0 ? semillaDe(slug) % plenos.length : 0
	return [
		...plenos.slice(corrimiento),
		...plenos.slice(0, corrimiento),
		...posibles.filter(fondo => colores.includes(fondo))
	]
}

export const fondoPara = (pieza: Pieza): Color => fondosPara(pieza)[0]

// Un fondo por escena, sin repetir el anterior y sin que se toquen petróleo y berenjena.
// "destacadas" son las escenas que piden el mejor contraste, de más a menos importante: con solo dos fondos
// para alternar no siempre se puede cumplir con todas, y ceden las últimas.
export const fondosDeEscenas = (pieza: Pieza, cuantas: number, destacadas: number[] = [0]): Color[] => {
	let todos = fondosPara(pieza)
	let plenos = todos.filter(fondo => !pieza.colores.includes(fondo))

	let completar = (hechos: Color[], exigidas: number[]): Color[] | null => {
		if (hechos.length === cuantas) return hechos
		let previo = hechos.at(-1)
		let opciones = exigidas.includes(hechos.length) && plenos.length > 0 ? plenos : todos
		let usos = (fondo: Color) => hechos.filter(hecho => hecho === fondo).length
		let candidatos = opciones
			.filter(fondo => !previo || (fondo !== previo && !chocan(fondo, previo)))
			.toSorted((a, b) => usos(a) - usos(b))
		for (let fondo of candidatos) {
			let resto = completar([...hechos, fondo], exigidas)
			if (resto) return resto
		}
		return null
	}

	for (let cuantasExigir = destacadas.length; cuantasExigir >= 0; cuantasExigir--) {
		let fondos = completar([], destacadas.slice(0, cuantasExigir))
		if (fondos) return fondos
	}
	// Con las reglas del manual siempre quedan dos fondos, así que acá no se llega.
	return Array.from({ length: cuantas }, () => todos[0])
}

export const textoSobre = (fondo: Color): Color => fondo === "hueso" || fondo === "coral" ? "berenjena" : "hueso"
