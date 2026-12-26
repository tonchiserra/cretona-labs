import assert from "node:assert/strict"
import { test } from "node:test"
import type { Mesh } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { escribirGlb, leerGlb } from "./glb.ts"

const TRIANGULO = {
	posiciones: new Float32Array([0, 0, 0, 100, 0, 0, 0, 240, 0]),
	normales: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
	indice: new Uint32Array([0, 1, 2])
}

const abrir = async (archivo: Uint8Array<ArrayBuffer>) => {
	let { scene } = await new GLTFLoader().parseAsync(archivo.buffer, "")
	return (scene.children[0] as Mesh).geometry
}

test("lo que escribe se puede abrir con el lector de Three.js", async () => {
	let geometria = await abrir(escribirGlb(TRIANGULO))
	assert.deepEqual([...geometria.getAttribute("position").array], [...TRIANGULO.posiciones])
	assert.deepEqual([...geometria.getAttribute("normal").array], [...TRIANGULO.normales])
	assert.deepEqual([...geometria.getIndex()!.array], [0, 1, 2])
})

test("con pocos vértices usa índices cortos y con muchos, largos", async () => {
	let cuantos = 70_000
	let grande = {
		posiciones: new Float32Array(cuantos * 3),
		normales: new Float32Array(cuantos * 3),
		indice: new Uint32Array([0, 1, cuantos - 1])
	}
	assert.ok((await abrir(escribirGlb(TRIANGULO))).getIndex()!.array instanceof Uint16Array)
	let indice = (await abrir(escribirGlb(grande))).getIndex()!.array
	assert.ok(indice instanceof Uint32Array)
	assert.equal(indice[2], cuantos - 1)
})

test("el largo declarado es el del archivo", () => {
	let archivo = escribirGlb(TRIANGULO)
	assert.equal(new DataView(archivo.buffer).getUint32(8, true), archivo.length)
	assert.equal(archivo.length % 4, 0)
})

test("lee lo mismo que escribió, con índices cortos o largos", () => {
	assert.deepEqual(leerGlb(escribirGlb(TRIANGULO).buffer), TRIANGULO)
	let cuantos = 70_000
	let grande = {
		posiciones: new Float32Array(cuantos * 3).fill(1.5),
		normales: new Float32Array(cuantos * 3).fill(1),
		indice: new Uint32Array([0, 1, cuantos - 1])
	}
	assert.deepEqual(leerGlb(escribirGlb(grande).buffer), grande)
})

// El mismo archivo con otro encabezado, como lo armaría alguien por fuera del panel.
const conJson = (cambiar: (json: { accessors: { count: number }[], buffers: object[], nodes: { extras?: object }[] }) => void) => {
	let sano = escribirGlb(TRIANGULO)
	let largo = new DataView(sano.buffer).getUint32(12, true)
	let json = JSON.parse(new TextDecoder().decode(sano.slice(20, 20 + largo)))
	cambiar(json)
	let texto = JSON.stringify(json)
	let nuevo = new TextEncoder().encode(texto.padEnd(Math.ceil(texto.length / 4) * 4))
	let archivo = new Uint8Array(20 + nuevo.length + sano.length - 20 - largo)
	archivo.set(sano.slice(0, 20))
	archivo.set(nuevo, 20)
	archivo.set(sano.slice(20 + largo), 20 + nuevo.length)
	new DataView(archivo.buffer).setUint32(12, nuevo.length, true)
	return archivo.buffer
}

test("el eje viaja con el modelo, y si no se entiende no va", () => {
	assert.deepEqual(leerGlb(escribirGlb({ ...TRIANGULO, eje: [12.5, -3] }).buffer).eje, [12.5, -3])
	assert.ok(!("eje" in leerGlb(escribirGlb(TRIANGULO).buffer)))
	for (let eje of [[1], [1, "2"], [1, null], "1,2", { x: 1 }]) {
		assert.ok(!("eje" in leerGlb(conJson(json => { json.nodes[0].extras = { eje } }))), JSON.stringify(eje))
	}
})

test("un modelo no puede mandar a buscar nada a otra dirección", t => {
	let salidas = t.mock.method(globalThis, "fetch", async () => new Response())
	let trampa = conJson(json => json.buffers.push({ uri: "https://malo.example/x.bin", byteLength: 36 }))
	assert.deepEqual(leerGlb(trampa), TRIANGULO)
	assert.equal(salidas.mock.callCount(), 0)
})

test("un modelo que no es del panel, o que miente sobre lo que trae, no se abre", () => {
	let sano = escribirGlb(TRIANGULO).buffer
	assert.throws(() => leerGlb(new ArrayBuffer(0)))
	assert.throws(() => leerGlb(new TextEncoder().encode("cualquier otra cosa ".repeat(20)).buffer))
	assert.throws(() => leerGlb(sano.slice(0, -4)))
	for (let count of [0, -3, 1.5, 4, 3_000_000_000]) {
		assert.throws(() => leerGlb(conJson(json => { json.accessors[0].count = count })), String(count))
		assert.throws(() => leerGlb(conJson(json => { json.accessors[2].count = count })), String(count))
	}
	assert.throws(() => leerGlb(escribirGlb({ ...TRIANGULO, indice: new Uint32Array([0, 1, 3]) }).buffer))
})
