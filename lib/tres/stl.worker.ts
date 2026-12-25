// El trabajo pesado del STL, aparte de la página para que el panel no se congele. Se usa con stl-taller.ts.
import { abrirStl, aligerar, ErrorDeStl, superficieDe, tamanioDe, unirVertices, type Aligerada, type MallaUnida } from "./stl"
import type { Pedido, Respuesta, Resultado } from "./stl-taller"

// Las mallas enteras quedan acá: si después sumás otra parte, se vuelve a repartir el presupuesto desde el original.
let originales = new Map<string, MallaUnida>()

const guardar = (clave: string, malla: MallaUnida) => {
	originales.set(clave, malla)
	return { tamanio: tamanioDe(malla), superficie: superficieDe(malla) }
}

const conClaves = ({ partes, ...datos }: Aligerada, claves: string[]) => ({
	...datos,
	partes: partes.map((parte, i) => ({ ...parte, clave: claves[i] }))
})

const atender = async (pedido: Pedido): Promise<Resultado> => {
	if (pedido.hacer === "abrir") return guardar(pedido.clave, abrirStl(await pedido.archivo.arrayBuffer()))
	if (pedido.hacer === "sumar") return guardar(pedido.clave, unirVertices(pedido.posiciones, pedido.indice))

	// Las que ya no están en la ficha se olvidan, que son varios megas.
	originales.keys().filter(clave => !pedido.claves.includes(clave)).toArray().forEach(clave => originales.delete(clave))
	let { liviana, fiel } = await aligerar(pedido.claves.map(clave => originales.get(clave)!))
	return { liviana: conClaves(liviana, pedido.claves), fiel: fiel && conClaves(fiel, pedido.claves) }
}

addEventListener("message", async ({ data: { id, pedido } }: MessageEvent<{ id: number, pedido: Pedido }>) => {
	let respuesta: Respuesta
	try {
		respuesta = { id, resultado: await atender(pedido) }
	} catch (error) {
		respuesta = { id, problema: error instanceof ErrorDeStl ? error.message : "" }
	}
	postMessage(respuesta)
})
