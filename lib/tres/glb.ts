// Escribe una malla como GLB. Lo usan el panel, al subir un STL, y scripts/ejemplos.mjs.
// Las medidas van en milímetros y con Y para arriba, no en metros como sugiere el formato.
export type Malla = {
	posiciones: Float32Array
	normales: Float32Array
	indice: Uint32Array
}

const FLOAT = 5126
const USHORT = 5123
const UINT = 5125
const PARA_VERTICES = 34962
const PARA_INDICES = 34963

// Cada bloque del archivo tiene que medir un múltiplo de 4.
const completar = (bytes: number): number => Math.ceil(bytes / 4) * 4

const limites = (posiciones: Float32Array) => {
	let min = [Infinity, Infinity, Infinity]
	let max = [-Infinity, -Infinity, -Infinity]
	posiciones.forEach((valor, i) => {
		min[i % 3] = Math.min(min[i % 3], valor)
		max[i % 3] = Math.max(max[i % 3], valor)
	})
	return { min, max }
}

export const escribirGlb = ({ posiciones, normales, indice }: Malla): Uint8Array<ArrayBuffer> => {
	let vertices = posiciones.length / 3
	// Con menos de 65.536 vértices, los índices entran en la mitad del lugar.
	let corto = vertices < 65536
	let indices = corto ? new Uint16Array(indice) : indice
	let desdeNormales = posiciones.byteLength
	let desdeIndices = desdeNormales + normales.byteLength
	let largoBin = completar(desdeIndices + indices.byteLength)

	let json = new TextEncoder().encode(JSON.stringify({
		asset: { version: "2.0", generator: "Cretona Labs" },
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [{ mesh: 0 }],
		meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
		buffers: [{ byteLength: largoBin }],
		bufferViews: [
			{ buffer: 0, byteOffset: 0, byteLength: posiciones.byteLength, target: PARA_VERTICES },
			{ buffer: 0, byteOffset: desdeNormales, byteLength: normales.byteLength, target: PARA_VERTICES },
			{ buffer: 0, byteOffset: desdeIndices, byteLength: indices.byteLength, target: PARA_INDICES }
		],
		accessors: [
			{ bufferView: 0, componentType: FLOAT, count: vertices, type: "VEC3", ...limites(posiciones) },
			{ bufferView: 1, componentType: FLOAT, count: vertices, type: "VEC3" },
			{ bufferView: 2, componentType: corto ? USHORT : UINT, count: indices.length, type: "SCALAR" }
		]
	}))

	let largoJson = completar(json.length)
	let archivo = new Uint8Array(12 + 8 + largoJson + 8 + largoBin)
	let vista = new DataView(archivo.buffer)
	let texto = (donde: number, valor: string) => archivo.set(new TextEncoder().encode(valor), donde)

	texto(0, "glTF")
	vista.setUint32(4, 2, true)
	vista.setUint32(8, archivo.length, true)

	vista.setUint32(12, largoJson, true)
	texto(16, "JSON")
	// El JSON se completa con espacios y los datos, con ceros.
	archivo.fill(32, 20, 20 + largoJson)
	archivo.set(json, 20)

	let bin = 20 + largoJson
	vista.setUint32(bin, largoBin, true)
	texto(bin + 4, "BIN")
	;[posiciones, normales, indices].reduce((donde, datos) => {
		archivo.set(new Uint8Array(datos.buffer, datos.byteOffset, datos.byteLength), donde)
		return donde + datos.byteLength
	}, bin + 8)

	return archivo
}
