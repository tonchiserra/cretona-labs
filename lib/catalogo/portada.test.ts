import assert from "node:assert/strict"
import { test } from "node:test"
import type { Color } from "./colores.ts"
import { contornoDe } from "../tres/contorno.ts"
import { leerPiezas, leerPortada } from "./panel.ts"
import { ARCHIVOS_DE_PORTADA, ORIENTACIONES, pantallaDe, piezasDePortada, proyectar, repartir, TOMAS, zonaDe, type Bulto } from "./portada.ts"
import type { Producto } from "./tipos.ts"

const ID = "0b8f3c1e-1111-4222-8333-444455556666"
const [BLANCO, AZUL, ROJO]: Color[] = ["#ffffff", "#0056b8", "#c12e1f"]

const producto = (n: number, cambios: Partial<Producto> = {}) => ({
	id: `${n}`,
	slug: `pieza-${n}`,
	publicado: true,
	partes: [{ nombre: "Cuerpo", modelo: `${n}.glb`, giro: [0, 0, 0] as [number, number, number], altura: 0, superficie: 1 }],
	combinaciones: [{ nombre: "Azul", colores: [AZUL], foto: "" }],
	...cambios
})

test("van los primeros seis publicados, en el orden de la lista", () => {
	let lista = [1, 2, 3, 4, 5, 6, 7, 8].map(n => producto(n, { publicado: n !== 2 }))
	assert.deepEqual(piezasDePortada(lista, [AZUL]).map(({ id }) => id), ["1", "3", "4", "5", "6", "7"])
	assert.deepEqual(piezasDePortada([], [AZUL]), [])
})

test("cada uno va con la primera combinación que se puede pedir", () => {
	let combinaciones = [[ROJO], [BLANCO], [AZUL]].map(colores => ({ nombre: "", colores, foto: "" }))
	assert.deepEqual(piezasDePortada([producto(1, { combinaciones })], [AZUL, BLANCO])[0].colores, [BLANCO])
	// Sin ninguna posible va la primera, igual que en la home.
	assert.deepEqual(piezasDePortada([producto(1, { combinaciones })], [])[0].colores, [ROJO])
})

test("se prende la parte que se llama Pantalla", () => {
	assert.equal(pantallaDe([{ nombre: "Pie" }, { nombre: "Pantalla" }]), 1)
	assert.equal(pantallaDe([{ nombre: " pantalla chica" }]), 0)
	assert.equal(pantallaDe([{ nombre: "Maceta" }, { nombre: "Planta" }]), null)
})

test("de una a seis piezas, entran en su lugar y en orden", () => {
	let bultos: Bulto[] = [
		{ ancho: 155, alto: 172, profundo: 155 },
		{ ancho: 260, alto: 285, profundo: 170 },
		{ ancho: 40, alto: 30, profundo: 40 },
		{ ancho: 116, alto: 252, profundo: 116 },
		{ ancho: 88, alto: 170, profundo: 88 },
		{ ancho: 250, alto: 85, profundo: 250 }
	]
	for (let orientacion of ORIENTACIONES) {
		let toma = TOMAS[orientacion]
		for (let cuantas = 1; cuantas <= 6; cuantas++) {
			let lugares = repartir(orientacion, bultos.slice(0, cuantas))
			assert.equal(lugares.length, cuantas)
			let centros = lugares.map(({ x, y, z, escala }, i) => {
				let { ancho, alto } = bultos[i]
				let [izquierda, derecha] = [-1, 1].map(lado => proyectar(toma, [x + (lado * ancho * escala) / 2, y, z]).u)
				assert.ok(izquierda > toma.desde - 0.02 && derecha < toma.hasta + 0.02, `${orientacion}, ${i + 1} de ${cuantas}: de ${izquierda} a ${derecha}`)
				assert.ok(proyectar(toma, [x, y + alto * escala, z]).v >= toma.techo - 0.01, `${orientacion}, ${i + 1} de ${cuantas}: muy alta`)
				return proyectar(toma, [x, y, z])
			})
			// En horizontal se leen de izquierda a derecha. En vertical, de arriba a abajo y de a dos.
			if (orientacion === "ancho") centros.reduce((antes, este) => (assert.ok(este.u > antes.u), este))
			else centros.reduce((antes, este) => (assert.ok(este.v > antes.v + 0.01 || este.u > antes.u), este))
		}
	}
	assert.deepEqual(repartir("ancho", []), [])
})

test("una pieza imposible de grande igual se acomoda", () => {
	for (let orientacion of ORIENTACIONES) {
		let [{ escala }] = repartir(orientacion, [{ ancho: 4000, alto: 9000, profundo: 4000 }])
		assert.ok(escala > 0 && escala < 0.5)
	}
})

test("la silueta sigue el borde y elige el pedazo más grande", () => {
	// Un cuadrado de 4 x 4 y, suelto, un píxel de la misma pieza.
	let mapa = new Uint8Array(100)
	for (let y = 2; y < 6; y++) for (let x = 3; x < 7; x++) mapa[y * 10 + x] = 1
	mapa[99] = 1
	let puntos = contornoDe(mapa, 10, 10, 1)
	assert.deepEqual(puntos.map(String).sort(), ["30,20", "30,60", "70,20", "70,60"])
	assert.deepEqual(contornoDe(mapa, 10, 10, 2), [])
	assert.deepEqual(zonaDe(puntos).caja, "20% 30% 40% 30%")
	let forma = zonaDe(puntos).forma.split(", ")
	assert.equal(forma[0], forma.at(-1))
	assert.equal(forma.length, 5)
})

test("al CSS de la home solo llegan números", () => {
	let pieza = { producto: ID, ancho: [[1, 2], [3, 4], [5, 6]], angosto: [] }
	assert.deepEqual(leerPiezas([pieza]), [pieza])
	for (let malo of ["red;}", "1", NaN, Infinity, -1, 101, null]) assert.equal(leerPiezas([{ ...pieza, ancho: [[1, malo]] }]), null)
	for (let malo of [null, {}, [null], [{ ...pieza, producto: "x" }], Array(7).fill(pieza), [{ ...pieza, angosto: undefined }]]) assert.equal(leerPiezas(malo), null)
})

test("la portada se guarda solo si está completa", () => {
	let bien = { carpeta: ID, firma: "a".repeat(64), piezas: [] }
	assert.deepEqual(leerPortada(bien), bien)
	for (let mal of [{ carpeta: "../x" }, { firma: "" }, { firma: "A".repeat(64) }, { piezas: "[]" }]) assert.equal(leerPortada({ ...bien, ...mal }), null)
	assert.equal(ARCHIVOS_DE_PORTADA.length, 68)
	assert.equal(new Set(ARCHIVOS_DE_PORTADA).size, 68)
})
