import type { Malla } from "./glb"
import type { Terna } from "./stl-armado"

export type Pedido =
	| { hacer: "abrir", clave: string, archivo: File }
	| { hacer: "sumar", clave: string, posiciones: Float32Array, indice?: Uint32Array | Uint16Array }
	| { hacer: "aligerar", claves: string[] }

export type Medida = { tamanio: Terna, superficie: number }

export type Version = {
	partes: { clave: string, malla: Malla, glb: Uint8Array<ArrayBuffer> }[]
	triangulos: number
	peso: number
	desvio: number
}

export type Versiones = { liviana: Version, fiel: Version | null }

export type Resultado = Medida | Versiones

export type Respuesta = { id: number, resultado: Resultado } | { id: number, problema: string }

const SE_ROMPIO = "No pude procesar este STL. Cerrá otras pestañas para liberar memoria y probá de nuevo."

// Habla con el worker. Se crea recién cuando subís algo y hay que cerrarlo al salir.
export const abrirTaller = () => {
	let worker = new Worker(new URL("./stl.worker.ts", import.meta.url), { type: "module" })
	let esperando = new Map<number, { resolver: (resultado: Resultado) => void, fallar: (error: Error) => void }>()
	let cuenta = 0

	worker.addEventListener("message", ({ data }: MessageEvent<Respuesta>) => {
		let espera = esperando.get(data.id)
		esperando.delete(data.id)
		if ("resultado" in data) espera?.resolver(data.resultado)
		else espera?.fallar(new Error(data.problema || SE_ROMPIO))
	})
	// Sin memoria, el worker muere entero y no contesta más.
	worker.addEventListener("error", () => {
		esperando.forEach(({ fallar }) => fallar(new Error(SE_ROMPIO)))
		esperando.clear()
	})

	let pedir = <R extends Resultado>(pedido: Pedido) => new Promise<R>((resolver, fallar) => {
		let id = cuenta++
		esperando.set(id, { resolver: resolver as (resultado: Resultado) => void, fallar })
		worker.postMessage({ id, pedido })
	})

	return {
		abrir: (clave: string, archivo: File) => pedir<Medida>({ hacer: "abrir", clave, archivo }),
		// Una parte que ya estaba guardada: su original es el GLB.
		sumar: (clave: string, posiciones: Float32Array, indice?: Uint32Array | Uint16Array) => pedir<Medida>({ hacer: "sumar", clave, posiciones, indice }),
		aligerar: (claves: string[]) => pedir<Versiones>({ hacer: "aligerar", claves }),
		cerrar: () => worker.terminate()
	}
}

export type Taller = ReturnType<typeof abrirTaller>
