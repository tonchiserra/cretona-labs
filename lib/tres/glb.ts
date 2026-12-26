// Escribe y lee una malla como GLB. La escriben el panel, al subir un STL, y scripts/ejemplos.mjs.
// Las medidas van en milímetros y con Y para arriba, no en metros como sugiere el formato.
export type Malla = {
	posiciones: Float32Array
	normales: Float32Array
	indice: Uint32Array
	// El X y el Z por donde pasa el eje de la pieza. Sin esto, la parte va centrada: lo traen las que en la pieza armada
	// quedan corridas, como los tallos de una planta.
	eje?: Eje
}

export type Eje = [number, number]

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

export const escribirGlb = ({ posiciones, normales, indice, eje }: Malla): Uint8Array<ArrayBuffer> => {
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
		nodes: [{ mesh: 0, ...(eje && { extras: { eje } }) }],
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

const esEje = (valor: unknown): valor is Eje => Array.isArray(valor) && valor.length === 2 && valor.every(Number.isFinite)

const FIRMA = 0x46546c67
const ENCABEZADOS = 28

// Lee solo los que salen de escribirGlb. Un GLB cualquiera puede mandar a buscar un archivo a otra dirección, o
// decir que trae más de lo que trae: acá se le creen dos números, y tienen que dar justo con lo que pesa.
export const leerGlb = (archivo: ArrayBuffer): Malla => {
	let vista = new DataView(archivo)
	let largoJson = archivo.byteLength > ENCABEZADOS && vista.getUint32(0, true) === FIRMA ? vista.getUint32(12, true) : Infinity
	let desde = ENCABEZADOS + largoJson
	if (desde >= archivo.byteLength) throw new Error("Este archivo no es un modelo del panel.")

	let json = JSON.parse(new TextDecoder().decode(archivo.slice(20, 20 + largoJson)))
	let [vertices, esquinas] = [json.accessors?.[0]?.count, json.accessors?.[2]?.count]
	let corto = vertices < 65536
	let desdeIndices = desde + vertices * 24
	let hasta = desdeIndices + esquinas * (corto ? 2 : 4)
	let sano = [vertices, esquinas].every(cuantos => Number.isInteger(cuantos) && cuantos > 0) && esquinas % 3 === 0
	if (!sano || completar(hasta - desde) !== archivo.byteLength - desde) throw new Error("Este modelo no mide lo que dice.")

	let indices = archivo.slice(desdeIndices, hasta)
	let indice = corto ? Uint32Array.from(new Uint16Array(indices)) : new Uint32Array(indices)
	if (indice.some(vertice => vertice >= vertices)) throw new Error("Este modelo usa puntos que no trae.")
	let eje = json.nodes?.[0]?.extras?.eje
	return {
		...(esEje(eje) && { eje }),
		posiciones: new Float32Array(archivo.slice(desde, desde + vertices * 12)),
		normales: new Float32Array(archivo.slice(desde + vertices * 12, desdeIndices)),
		indice
	}
}
