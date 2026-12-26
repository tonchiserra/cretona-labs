// El borde de una pieza en la foto, como polígono, para poder tocarla con su forma.
import type { Contorno } from "../catalogo/portada"

// En píxeles: cuánto se puede apartar del borde de verdad para usar menos puntos.
const TOLERANCIA = 0.9

type Punto = [number, number]

// Deja solo los puntos que hacen falta (Ramer-Douglas-Peucker).
const simplificar = (puntos: Punto[], tolerancia: number): Punto[] => {
	let quedan = new Set([0, puntos.length - 1])
	let tramos = [[0, puntos.length - 1]]
	for (let tramo = tramos.pop(); tramo; tramo = tramos.pop()) {
		let [desde, hasta] = tramo
		let [[ax, ay], [bx, by]] = [puntos[desde], puntos[hasta]]
		let largo = Math.hypot(bx - ax, by - ay)
		let [lejos, cual] = [0, desde]
		for (let i = desde + 1; i < hasta; i++) {
			let [x, y] = puntos[i]
			let distancia = largo ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / largo : Math.hypot(x - ax, y - ay)
			if (distancia > lejos) [lejos, cual] = [distancia, i]
		}
		if (lejos <= tolerancia) continue
		quedan.add(cual)
		tramos.push([desde, cual], [cual, hasta])
	}
	return puntos.filter((_, i) => quedan.has(i))
}

// El pedazo más grande, por si algo de adelante la parte en dos.
const pedazoMasGrande = (mapa: Uint8Array, ancho: number, numero: number): { desde: number, es: Uint8Array } | null => {
	let visto = new Uint8Array(mapa.length)
	let mejor: number[] = []
	for (let i = 0; i < mapa.length; i++) {
		if (mapa[i] !== numero || visto[i]) continue
		let pedazo = [i]
		visto[i] = 1
		// La lista crece mientras se recorre.
		for (let j = 0; j < pedazo.length; j++) {
			let actual = pedazo[j]
			let x = actual % ancho
			for (let vecino of [x > 0 ? actual - 1 : -1, x < ancho - 1 ? actual + 1 : -1, actual - ancho, actual + ancho]) {
				if (mapa[vecino] !== numero || visto[vecino]) continue
				visto[vecino] = 1
				pedazo.push(vecino)
			}
		}
		if (pedazo.length > mejor.length) mejor = pedazo
	}
	if (mejor.length === 0) return null
	let es = new Uint8Array(mapa.length)
	mejor.forEach(i => { es[i] = 1 })
	return { desde: mejor.reduce((menor, i) => Math.min(menor, i)), es }
}

// "mapa" dice de qué pieza es cada píxel, por filas desde arriba. Vacío si esa pieza no se ve.
export const contornoDe = (mapa: Uint8Array, ancho: number, alto: number, numero: number): Contorno => {
	let pedazo = pedazoMasGrande(mapa, ancho, numero)
	if (!pedazo) return []
	let { desde, es } = pedazo
	let hay = (x: number, y: number) => x >= 0 && y >= 0 && x < ancho && y < alto && es[y * ancho + x] === 1

	// Camina por las esquinas de los píxeles con la pieza a la derecha: 0 derecha, 1 abajo, 2 izquierda, 3 arriba.
	let inicio: Punto = [desde % ancho, Math.floor(desde / ancho)]
	let [[x, y], hacia] = [inicio, 0]
	let borde: Punto[] = []
	do {
		borde.push([x, y])
		if (hacia === 0) x++
		else if (hacia === 1) y++
		else if (hacia === 2) x--
		else y--
		let derecha = ([[x, y], [x - 1, y], [x - 1, y - 1], [x, y - 1]] as Punto[])[hacia]
		let izquierda = ([[x, y - 1], [x, y], [x - 1, y], [x - 1, y - 1]] as Punto[])[hacia]
		if (hay(...izquierda)) hacia = (hacia + 3) % 4
		else if (!hay(...derecha)) hacia = (hacia + 1) % 4
	} while (x !== inicio[0] || y !== inicio[1])

	// Se parte en el punto más lejano: simplificar necesita dos puntas distintas.
	let distancia = ([a, b]: Punto) => Math.hypot(a - inicio[0], b - inicio[1])
	let lejos = borde.reduce((mejor, punto, i) => distancia(punto) > distancia(borde[mejor]) ? i : mejor, 0)
	let vuelta = [
		...simplificar(borde.slice(0, lejos + 1), TOLERANCIA).slice(0, -1),
		...simplificar([...borde.slice(lejos), inicio], TOLERANCIA).slice(0, -1)
	]
	return vuelta.map(([a, b]) => [Number(((a / ancho) * 100).toFixed(2)), Number(((b / alto) * 100).toFixed(2))])
}
