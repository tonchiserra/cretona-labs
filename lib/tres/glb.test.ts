import assert from "node:assert/strict"
import { test } from "node:test"
import type { Mesh } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { escribirGlb } from "./glb.ts"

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
