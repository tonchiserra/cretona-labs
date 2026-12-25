// Cómo se arma la pieza con sus partes: giros, alturas y medidas. Va aparte de stl.ts para que la ficha no
// cargue el simplificador, que solo hace falta en el worker.

export type Terna = [number, number, number]

// Lo que puede pesar un producto en la web, sumando todas las partes.
export const PRESUPUESTO = { triangulos: 60_000, peso: 1_500_000 }

export type Ubicada = { tamanio: Terna, giro: Terna, altura: number }

// En cuartos de vuelta el tamaño solo cambia de eje. El mismo orden de giros que lib/tres/producto.ts.
export const girarTamanio = ([ancho, alto, profundo]: Terna, [x, y, z]: Terna): Terna => {
	if (x % 2) [alto, profundo] = [profundo, alto]
	if (y % 2) [ancho, profundo] = [profundo, ancho]
	if (z % 2) [ancho, alto] = [alto, ancho]
	return [ancho, alto, profundo]
}

// Un cuarto de vuelta por eje, para un punto.
const CUARTO = [
	([x, y, z]: Terna): Terna => [x, -z, y],
	([x, y, z]: Terna): Terna => [z, y, -x],
	([x, y, z]: Terna): Terna => [-y, x, z]
]

const girarPunto = (punto: Terna, giro: Terna): Terna => (
	giro.reduce((girado, vueltas, eje) => Array.from({ length: vueltas }).reduce<Terna>(previo => CUARTO[eje](previo), girado), punto)
)

const VUELTAS = [0, 1, 2, 3]
const GIROS = VUELTAS.flatMap(x => VUELTAS.flatMap(y => VUELTAS.map((z): Terna => [x, y, z])))
	.toSorted((a, b) => a.filter(Boolean).length - b.filter(Boolean).length)
// Con saber a dónde van a parar dos puntas alcanza para saber cómo quedó.
const PUNTAS: Terna[] = [[1, 0, 0], [0, 1, 0]]

// Le suma un cuarto de vuelta tal como se la ve en ese momento. Sumarle uno al número del eje no alcanza: con la
// pieza ya girada, terminaría volcándose para otro lado.
export const girarEn = (giro: Terna, eje: 0 | 1 | 2): Terna => {
	let destino = PUNTAS.map(punta => CUARTO[eje](girarPunto(punta, giro)))
	return GIROS.find(posible => PUNTAS.every((punta, i) => girarPunto(punta, posible).every((valor, j) => valor === destino[i][j])))!
}

// A qué altura va cada parte si se apilan en orden. Las que tienen altura propia se respetan.
export const apilar = (partes: { tamanio: Terna, giro: Terna, altura: number | null }[]): number[] => {
	let techo = 0
	return partes.map(({ tamanio, giro, altura }) => {
		let apoyo = altura ?? Math.round(techo * 10) / 10
		techo = apoyo + girarTamanio(tamanio, giro)[1]
		return apoyo
	})
}

// En mm. Las partes van centradas, así que a lo ancho y a lo profundo manda la más grande.
export const medirPieza = (partes: Ubicada[]) => {
	let giradas = partes.map(({ tamanio, giro, altura }) => ({ medidas: girarTamanio(tamanio, giro), altura }))
	let redondear = (valor: number) => Math.round(valor * 10) / 10
	return {
		ancho: redondear(Math.max(...giradas.map(({ medidas }) => medidas[0]))),
		alto: redondear(Math.max(...giradas.map(({ medidas, altura }) => altura + medidas[1])) - Math.min(...giradas.map(({ altura }) => altura))),
		profundo: redondear(Math.max(...giradas.map(({ medidas }) => medidas[2])))
	}
}
