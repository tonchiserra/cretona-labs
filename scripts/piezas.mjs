// Las piezas de ejemplo, modeladas con números. Van en mm, apoyadas en el piso, centradas y con Y para arriba.
// De acá salen los modelos 3D que se cargan en el catálogo y las escenas de la home.
import { CatmullRomCurve3, LatheGeometry, Vector2, Vector3 } from "three"

const PARED = 2.4

// Con 1 salen con todo el detalle, para las escenas. Para la web alcanza con menos y pesan mucho menos.
let detalle = 1

// Una curva suave que pasa por los puntos [radio, altura].
const suave = (puntos, pasos) => new CatmullRomCurve3(puntos.map(([radio, y]) => new Vector3(radio, y, 0)), false, "centripetal")
	.getSpacedPoints(Math.round(pasos * detalle))
	.map(({ x, y }) => [Math.max(x, 0), y])

const desplazar = (perfil, cuanto) => perfil.map(([radio, y], i) => {
	let [r0, y0] = perfil[Math.max(i - 1, 0)]
	let [r1, y1] = perfil[Math.min(i + 1, perfil.length - 1)]
	let largo = Math.hypot(r1 - r0, y1 - y0) || 1
	return [Math.max(radio - ((y1 - y0) / largo) * cuanto, 0), y + ((r1 - r0) / largo) * cuanto]
})

// Con fondo y abierta arriba, con el espesor de una pieza de verdad.
const vasija = (afuera, piso = 3) => {
	let adentro = desplazar(afuera, PARED).filter(([, y]) => y > piso).toReversed()
	return [[0, 0], [afuera[0][0] * 0.98, 0], ...afuera, ...adentro, [adentro.at(-1)[0] * 0.98, piso], [0, piso]]
}

// Abierta abajo, como una pantalla.
const campana = afuera => [...afuera, ...desplazar(afuera, PARED).toReversed().map(([radio, y], i) => [i === 0 ? 0 : radio, y])]

const maciza = afuera => [[0, afuera[0][1]], ...afuera, [0, afuera.at(-1)[1]]]

// Gira el perfil. "relieve" dice cuánto se aparta el radio en cada ángulo y altura.
const tornear = (perfil, relieve = () => 1, cuantas = 180) => {
	let vueltas = Math.round(cuantas * detalle)
	let geometria = new LatheGeometry(perfil.map(([radio, y]) => new Vector2(radio, y)), vueltas)
	let posicion = geometria.getAttribute("position")
	let alto = Math.max(...perfil.map(([, y]) => y))
	for (let i = 0; i < posicion.count; i++) {
		let [x, y, z] = [posicion.getX(i), posicion.getY(i), posicion.getZ(i)]
		let cuanto = relieve(Math.atan2(x, z), y / alto, y)
		posicion.setXYZ(i, x * cuanto, y, z * cuanto)
	}
	geometria.computeVertexNormals()
	coser(geometria, perfil.length, vueltas)
	return geometria
}

// La primera y la última columna son el mismo lugar: con la misma normal no se ve la costura.
const coser = (geometria, filas, vueltas) => {
	let normal = geometria.getAttribute("normal")
	for (let j = 0; j < filas; j++) {
		let [a, b] = [j, vueltas * filas + j]
		let suma = new Vector3().fromBufferAttribute(normal, a).add(new Vector3().fromBufferAttribute(normal, b)).normalize()
		normal.setXYZ(a, suma.x, suma.y, suma.z)
		normal.setXYZ(b, suma.x, suma.y, suma.z)
	}
}

const mezclar = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t))
// Pliegues de papel: suben y bajan derecho, con el filo apenas redondeado.
const pliegue = angulo => Math.asin(Math.sin(angulo) * 0.94) / Math.asin(0.94)

// ---------- Lámpara Hongo ----------

const hongo = () => {
	let pie = suave([[58, 0], [60, 5], [55, 24], [39, 52], [27, 86], [23, 122], [24, 150]], 70)
	let pantalla = suave([[106, 138], [108.5, 146], [106, 168], [94, 198], [70, 222], [38, 235], [0, 239]], 80)
	return [
		{ nombre: "Pie", geometria: tornear(maciza(pie)), altura: 0 },
		{ nombre: "Pantalla", geometria: tornear(campana(pantalla)).translate(0, -138, 0), altura: 138 }
	]
}

// ---------- Lámpara Pliegue ----------

const pliegueLampara = () => {
	let bola = suave([[34, 0], [52, 6], [66, 26], [70, 48], [64, 72], [46, 92], [24, 104], [18, 116], [18, 132]], 70)
	let pantalla = suave([[104, 122], [92, 172], [78, 226], [66, 262]], 60)
	return [
		{ nombre: "Pie", geometria: tornear(maciza(bola)), altura: 0 },
		{ nombre: "Pantalla", geometria: tornear([...pantalla, ...desplazar(pantalla, PARED).toReversed(), pantalla[0]], angulo => 1 + 0.045 * pliegue(angulo * 36), 432).translate(0, -122, 0), altura: 122 }
	]
}

// ---------- Floreros ----------

const onda = () => {
	let afuera = suave([[46, 0], [56, 8], [78, 52], [84, 92], [68, 138], [42, 172], [36, 196], [46, 222], [58, 236]], 90)
	return [{ nombre: "Cuerpo", geometria: tornear(vasija(afuera), angulo => 1 + 0.03 * Math.cos(angulo * 18), 216), altura: 0 }]
}

const torsion = () => {
	let afuera = suave([[44, 0], [52, 10], [58, 60], [56, 120], [48, 180], [46, 230], [52, 252]], 110)
	return [{ nombre: "Cuerpo", geometria: tornear(vasija(afuera), (angulo, t) => 1 + 0.085 * Math.cos(6 * (angulo + t * 1.35)), 216), altura: 0 }]
}

// ---------- Florero Bolas ----------

const bolas = () => {
	let esfera = (centro, radio, desde = -0.9, hasta = 0.9) => Array.from({ length: 23 }, (_, i) => {
		let angulo = mezclar(desde, hasta, i / 22) * Math.PI / 2
		return [Math.cos(angulo) * radio, centro + Math.sin(angulo) * radio]
	})
	let abajo = [...esfera(37, 38, -0.86, 0.86)]
	let arriba = [...esfera(92, 23, -0.8, 0.8), ...esfera(126, 17, -0.76, 0.6), [15.5, 140], [15.5, 150], [11.5, 150], [11.5, 132]]
	let piso = abajo[0][1]
	return [
		{ nombre: "Base", geometria: tornear(maciza(abajo.map(([radio, y]) => [radio, y - piso]))), altura: 0 },
		{ nombre: "Cuello", geometria: tornear(maciza(arriba)).translate(0, -arriba[0][1], 0), altura: arriba[0][1] - piso - 1 }
	]
}

// ---------- Bowl Gajo ----------

const gajo = () => {
	let afuera = suave([[44, 0], [62, 5], [92, 26], [108, 54], [112, 78]], 60)
	let gajos = angulo => 1 + 0.05 * (Math.abs(Math.cos(angulo * 8)) ** 0.6 - 0.7)
	return [{ nombre: "Bowl", geometria: tornear(vasija(afuera), (angulo, t) => mezclar(1, gajos(angulo), t * 3), 256), altura: 0 }]
}

// ---------- Maceta Canal ----------

const canal = () => {
	let plato = suave([[66, 0], [80, 3], [86, 12], [87, 20]], 20)
	let cuerpo = suave([[58, 0], [64, 6], [72, 60], [80, 122], [82, 132]], 70)
	return [
		{ nombre: "Plato", geometria: tornear(vasija(plato)), altura: 0 },
		{ nombre: "Maceta", geometria: tornear(vasija(cuerpo), (angulo, t) => 1 + 0.022 * Math.cos(angulo * 40) * Math.min(1, (1 - t) * 12), 320), altura: 4 }
	]
}

export const PIEZAS = { hongo, pliegue: pliegueLampara, onda, torsion, bolas, gajo, canal }

export const armarPieza = (nombre, cuanto = 1) => {
	detalle = cuanto
	let partes = PIEZAS[nombre]()
	detalle = 1
	return partes
}
