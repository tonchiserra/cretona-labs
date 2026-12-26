import assert from "node:assert/strict"
import { test } from "node:test"
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Mesh, SphereGeometry, Vector3 } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import {
	abrirStl,
	aligerar,
	calcularNormales,
	DESVIO_TOLERABLE,
	ErrorDeStl,
	simplificar,
	superficieDe,
	tamanioDe
} from "./stl.ts"
import { apilar, girarEn, girarTamanio, medirPieza, PRESUPUESTO, type Terna } from "./stl-armado.ts"

// Los triángulos sueltos de una geometría, con Z para arriba como los escribe un slicer.
const comoStl = (geometria: BufferGeometry): number[] => {
	let suelta = geometria.index ? geometria.toNonIndexed() : geometria
	suelta.rotateX(Math.PI / 2)
	return [...suelta.getAttribute("position").array]
}

const binario = (puntos: number[], encabezado = ""): ArrayBuffer => {
	let cuantos = puntos.length / 9
	let archivo = new ArrayBuffer(84 + cuantos * 50)
	new Uint8Array(archivo).set(new TextEncoder().encode(encabezado))
	let vista = new DataView(archivo)
	vista.setUint32(80, cuantos, true)
	puntos.forEach((valor, i) => vista.setFloat32(84 + Math.floor(i / 9) * 50 + 12 + (i % 9) * 4, valor, true))
	return archivo
}

const enTexto = (puntos: number[]): ArrayBuffer => {
	let caras = Array.from({ length: puntos.length / 9 }, (_, t) => {
		let vertices = [0, 3, 6].map(i => `vertex ${puntos.slice(t * 9 + i, t * 9 + i + 3).map(valor => valor.toExponential(6)).join(" ")}`)
		return `facet normal 0 0 0\nouter loop\n${vertices.join("\n")}\nendloop\nendfacet`
	})
	return new TextEncoder().encode(`solid pieza\n${caras.join("\n")}\nendsolid pieza\n`).buffer
}

const CUBO = comoStl(new BoxGeometry(10, 30, 20))

const seQueja = (archivo: ArrayBuffer, de: RegExp) => assert.throws(() => abrirStl(archivo), (error: Error) => {
	assert.ok(error instanceof ErrorDeStl, String(error))
	assert.match(error.message, de)
	return true
})

test("lee un STL binario, une los puntos y lo para", () => {
	let malla = abrirStl(binario(CUBO))
	assert.equal(malla.posiciones.length / 3, 8)
	assert.equal(malla.indice.length / 3, 12)
	assert.deepEqual(tamanioDe(malla).map(Math.round), [10, 30, 20])
	assert.equal(Math.round(superficieDe(malla)), 2 * (10 * 30 + 30 * 20 + 10 * 20))
})

test("en texto o en binario sale lo mismo, aunque el binario empiece con solid", () => {
	let esperado = abrirStl(binario(CUBO))
	assert.deepEqual(abrirStl(enTexto(CUBO)), esperado)
	assert.deepEqual(abrirStl(binario(CUBO, "solid facet hecho en otro programa")), esperado)
})

test("los cantos vivos se conservan y las curvas quedan suaves", () => {
	let cubo = calcularNormales(abrirStl(binario(CUBO)))
	// Tres puntos por esquina, uno para cada cara.
	assert.equal(cubo.posiciones.length / 3, 24)
	for (let i = 0; i < cubo.normales.length; i += 3) {
		let normal = [...cubo.normales.slice(i, i + 3)].map(Math.abs).toSorted()
		assert.deepEqual(normal, [0, 0, 1])
	}

	let unida = abrirStl(binario(comoStl(new SphereGeometry(20, 48, 24))))
	let esfera = calcularNormales(unida)
	assert.equal(esfera.posiciones.length, unida.posiciones.length)
	for (let i = 0; i < esfera.normales.length; i += 3) {
		let haciaAfuera = [0, 1, 2].reduce((total, eje) => total + (esfera.normales[i + eje] * esfera.posiciones[i + eje]) / 20, 0)
		assert.ok(haciaAfuera > 0.98)
	}
})

// Los lados de una maceta facetada se encuentran en 12°: menos que un canto vivo, pero se ven a simple vista.
test("un relieve de caras planas sigue estando después de alivianar", async () => {
	let maceta = (caras: number) => calcularNormales(abrirStl(binario(comoStl(new CylinderGeometry(40, 40, 60, caras, 40)))))
	let { mallas: [liviana] } = await simplificar([maceta(30)], 600)
	assert.ok(liviana.indice.length / 3 <= 612)
	let costados = 0
	for (let i = 0; i < liviana.normales.length; i += 3) {
		let [x, y, z] = liviana.normales.subarray(i, i + 3)
		if (Math.abs(y) > 0.5) continue
		costados++
		// De frente a una de las 30 caras, no entre dos.
		let cara = (Math.atan2(x, z) / (Math.PI * 2)) * 30 - 0.5
		assert.ok(Math.abs(cara - Math.round(cara)) < 0.01, `normal entre dos caras: ${cara}`)
	}
	assert.ok(costados >= 120)

	// Con las caras angostas de una curva hecha en un programa de diseño, en cambio, se ve lisa.
	let { normales, posiciones } = maceta(128)
	let lisas = 0
	for (let i = 0; i < normales.length; i += 3) {
		if (Math.abs(normales[i + 1]) > 0.5) continue
		lisas++
		assert.ok((normales[i] * posiciones[i] + normales[i + 2] * posiciones[i + 2]) / Math.hypot(posiciones[i], posiciones[i + 2]) > 0.999)
	}
	assert.equal(lisas, 128 * 41)
})

test("una pieza con las caras del revés se da vuelta", () => {
	let alReves = CUBO.flatMap((_, i) => i % 9 === 0 ? [...CUBO.slice(i, i + 3), ...CUBO.slice(i + 6, i + 9), ...CUBO.slice(i + 3, i + 6)] : [])
	let { posiciones, normales } = calcularNormales(abrirStl(binario(alReves)))
	for (let i = 0; i < normales.length; i += 3) {
		assert.ok([0, 1, 2].reduce((total, eje) => total + normales[i + eje] * posiciones[i + eje], 0) > 0)
	}
})

test("un STL que no sirve dice por qué", () => {
	let sano = binario(CUBO)
	seQueja(new ArrayBuffer(0), /vacío/)
	seQueja(binario([]), /vacío/)
	seQueja(sano.slice(0, 400), /cortado/)
	seQueja(new TextEncoder().encode("hola").buffer, /no es un STL/)
	seQueja(new TextEncoder().encode("PK\x03\x04 esto es un 3mf ".repeat(20)).buffer, /parece un 3MF/)
	seQueja(new TextEncoder().encode("cualquier otra cosa ".repeat(20)).buffer, /cortado o no es un STL/)
	seQueja(enTexto(CUBO).slice(0, 900), /cortado/)
	seQueja(new TextEncoder().encode("solid nada\nendsolid nada").buffer, /vacío/)
	seQueja(binario([NaN, ...CUBO.slice(1)]), /no son números/)
	seQueja(binario(CUBO.map(valor => valor / 1000)), /menos de 1 mm/)
	seQueja(binario(CUBO.map(valor => valor * 1000)), /más de 2 metros/)
	seQueja(binario([0, 0, 0, 10, 0, 0, 0, 10, 0]), /sin espesor/)
})

test("entre todas las partes entran en el presupuesto y casi no se deforman", async () => {
	let grande = abrirStl(binario(comoStl(new SphereGeometry(60, 400, 200))))
	let chica = abrirStl(binario(CUBO))
	let { liviana, fiel } = await aligerar([grande, chica].map(calcularNormales))
	assert.ok(liviana.triangulos <= PRESUPUESTO.triangulos)
	assert.ok(liviana.peso <= PRESUPUESTO.peso)
	assert.ok(liviana.desvio < 0.1, String(liviana.desvio))
	assert.equal(fiel, null)
	// El cubo ya era simple: los triángulos se sacan de donde sobran.
	assert.equal(liviana.partes[1].malla.indice.length / 3, 12)

	let { scene } = await new GLTFLoader().parseAsync(liviana.partes[0].glb.buffer, "")
	let [parte] = scene.children
	assert.ok(parte instanceof Mesh)
	parte.geometry.computeBoundingSphere()
	assert.ok(Math.abs(parte.geometry.boundingSphere.radius - 60) < 0.2)
})

test("si para entrar se deforma de más, ofrece otra más fiel", async () => {
	// Una esfera con la superficie llena de pocitos.
	let rugosa = new SphereGeometry(80, 500, 250)
	let puntos = rugosa.getAttribute("position")
	for (let i = 0; i < puntos.count; i++) {
		let vuelta = i % 501 === 500 ? i - 500 : i
		let polo = i < 501 || i >= puntos.count - 501
		let factor = polo ? 1 : 1 + 0.02 * Math.sin(vuelta * 12.9898) * Math.cos(vuelta * 78.233)
		puntos.setXYZ(i, puntos.getX(i) * factor, puntos.getY(i) * factor, puntos.getZ(i) * factor)
	}
	let { liviana, fiel } = await aligerar([calcularNormales(abrirStl(binario(comoStl(rugosa))))])
	assert.ok(liviana.triangulos <= PRESUPUESTO.triangulos)
	assert.ok(liviana.desvio > DESVIO_TOLERABLE)
	assert.ok(fiel)
	assert.ok(fiel.desvio < liviana.desvio)
	assert.ok(fiel.triangulos > liviana.triangulos)
	assert.ok(fiel.peso <= 5 * 1024 * 1024)
})

test("dos partes que comparten puntos no se mezclan", async () => {
	let malla = calcularNormales(abrirStl(binario(comoStl(new SphereGeometry(20, 64, 32)))))
	let { mallas } = await simplificar([malla, malla], 1000)
	assert.ok(mallas.every(({ indice }) => indice.length > 0))
	mallas.forEach(({ posiciones }) => assert.ok(posiciones.every(valor => Math.abs(valor) <= 20.01)))
})

test("el tamaño girado es el mismo que calcula Three.js", () => {
	for (let giro of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [3, 2, 1], [1, 3, 1]] as Terna[]) {
		let caja = new BoxGeometry(10, 30, 20)
		caja.rotateX((giro[0] * Math.PI) / 2).rotateY((giro[1] * Math.PI) / 2).rotateZ((giro[2] * Math.PI) / 2)
		caja.computeBoundingBox()
		let { min, max } = caja.boundingBox!
		assert.deepEqual(girarTamanio([10, 30, 20], giro), [max.x - min.x, max.y - min.y, max.z - min.z].map(Math.round), giro.join())
	}
})

test("las partes se apilan en orden y la pieza se mide armada", () => {
	let pie = { tamanio: [80, 60, 80] as Terna, giro: [0, 0, 0] as Terna, altura: null }
	let acostada = { tamanio: [40, 30, 120] as Terna, giro: [1, 0, 0] as Terna, altura: null }
	assert.deepEqual(apilar([pie, acostada, pie]), [0, 60, 180])
	assert.deepEqual(apilar([pie, { ...acostada, altura: 50 }, pie]), [0, 50, 170])
	assert.deepEqual(medirPieza([{ ...pie, altura: 0 }, { ...acostada, altura: 50 }]), { ancho: 80, alto: 170, profundo: 80 })
})

test("cada toque gira la pieza como se la ve, venga como venga", () => {
	let orientar = (geometria: BufferGeometry, [x, y, z]: Terna) => geometria.rotateX((x * Math.PI) / 2).rotateY((y * Math.PI) / 2).rotateZ((z * Math.PI) / 2)
	let esquina = (geometria: BufferGeometry) => new Vector3().fromBufferAttribute(geometria.getAttribute("position"), 0).toArray().map(Math.round)
	let ejes: Terna[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
	for (let giro of [[0, 0, 0], [0, 1, 0], [1, 1, 0], [3, 2, 1], [1, 3, 1]] as Terna[]) {
		ejes.forEach((unCuarto, eje) => {
			let esperado = orientar(orientar(new BoxGeometry(10, 30, 20), giro), unCuarto)
			let girado = orientar(new BoxGeometry(10, 30, 20), girarEn(giro, eje as 0 | 1 | 2))
			assert.deepEqual(esquina(girado), esquina(esperado), `${giro} en ${eje}`)
		})
	}
	// Cuatro cuartos son una vuelta entera.
	assert.deepEqual([0, 0, 0, 0].reduce<Terna>(giro => girarEn(giro, 0), [0, 1, 0]), [0, 1, 0])
})
