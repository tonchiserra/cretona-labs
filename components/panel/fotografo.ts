// Arma la escena de la portada y le saca todas las fotos. Se pide aparte, solo cuando hay que rehacerla.
import type { Contorno, Orientacion, PiezaParaFotografiar } from "@/lib/catalogo/portada"
import { nombreDeCuadro, nombreDeTapa, ORIENTACIONES } from "@/lib/catalogo/portada"
import { crearEscenaDePortada } from "@/lib/tres/portada"
import { cargarModelo } from "@/lib/tres/producto"

export const fotografiarPortada = async (
	piezas: PiezaParaFotografiar[],
	senial: AbortSignal,
	alSacar: (nombre: string, foto: Blob) => void
): Promise<Record<Orientacion, Contorno[]>> => {
	let armadas = await Promise.all(piezas.map(async ({ partes, colores, tablet, pantalla }) => ({
		partes: await Promise.all(partes.map(async ({ modelo, giro, altura }) => ({ geometria: await cargarModelo(modelo), giro, altura }))),
		colores,
		tablet,
		pantalla
	})))
	senial.throwIfAborted()

	let escena = crearEscenaDePortada(armadas)
	try {
		let siluetas = Object.fromEntries(ORIENTACIONES.map(orientacion => [orientacion, escena.siluetas(orientacion)])) as Record<Orientacion, Contorno[]>
		for (let orientacion of ORIENTACIONES) {
			await escena.fotografiar(orientacion, senial, (foto, cuadro) => {
				alSacar(cuadro === "tapa" ? nombreDeTapa(orientacion) : nombreDeCuadro(orientacion, cuadro), foto)
			})
		}
		return siluetas
	} finally {
		escena.destruir()
	}
}
