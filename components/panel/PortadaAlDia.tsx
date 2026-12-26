"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { guardarPortada, pedirPermisosDePortada } from "@/app/admin/(panel)/catalogo/acciones"
import { ARCHIVOS_DE_PORTADA, type PiezaParaFotografiar } from "@/lib/catalogo/portada"
import boton from "../Boton.module.css"
import styles from "./PortadaAlDia.module.css"
import { ErrorDelPanel, subirArchivo } from "./subir"

// Por si estás moviendo varios productos: espera a que termines.
const ESPERA = 2500
const DE_A_VARIAS = 6
const DURA_EL_AVISO = 8000
const NO_SE_PUDO = "No pude actualizar la portada: sigue la de antes. Fijate la conexión."
const SIN_WEBP = "La portada sigue con los productos de antes. Para actualizarla, entrá a esta página desde Chrome en la compu."

type Pendiente = { firma: string, piezas: PiezaParaFotografiar[] }

// Safari no sabe escribir WebP: en vez de avisar, devuelve un PNG.
const escribeWebp = () => new Promise<boolean>(lista => {
	document.createElement("canvas").toBlob(foto => lista(foto?.type === "image/webp"), "image/webp")
})

const esperar = (ms: number, senial: AbortSignal) => new Promise<void>((lista, cortar) => {
	let reloj = setTimeout(lista, ms)
	senial.addEventListener("abort", () => {
		clearTimeout(reloj)
		cortar(senial.reason)
	}, { once: true })
})

// Saca las fotos y las sube a medida que salen. Devuelve false si la lista cambió en el medio.
const rehacer = async ({ firma, piezas }: Pendiente, senial: AbortSignal, alAvanzar: (parte: number) => void): Promise<boolean> => {
	if (!await escribeWebp()) throw new ErrorDelPanel(SIN_WEBP)
	let [{ fotografiarPortada }, { error, vieja, carpeta, permisos }] = await Promise.all([import("./fotografo"), pedirPermisosDePortada(firma)])
	senial.throwIfAborted()
	if (vieja) return false
	if (error) throw new ErrorDelPanel(NO_SE_PUDO)

	// Si falla una subida, no tiene sentido seguir con las demás.
	let corte = new AbortController()
	let alguna = AbortSignal.any([senial, corte.signal])
	let cola: [string, Blob][] = []
	let subidas = 0
	let andando: Promise<void>[] = []
	let subir = async () => {
		for (let foto = cola.shift(); foto; foto = cola.shift()) {
			let [nombre, archivo] = foto
			alguna.throwIfAborted()
			await subirArchivo(permisos.find(({ ruta }) => ruta.endsWith(`/${nombre}`))!, archivo)
			subidas++
			alAvanzar(subidas / ARCHIVOS_DE_PORTADA.length)
		}
	}
	let libres = DE_A_VARIAS
	let siluetas = await fotografiarPortada(piezas, alguna, (nombre, foto) => {
		cola.push([nombre, foto])
		if (libres === 0) return
		libres--
		andando.push(subir().catch(motivo => corte.abort(motivo)).finally(() => { libres++ }))
	})
	await Promise.all(andando)
	alguna.throwIfAborted()

	let guardada = await guardarPortada({
		carpeta,
		firma,
		piezas: piezas.map(({ id }, i) => ({ producto: id, ancho: siluetas.ancho[i], angosto: siluetas.angosto[i] }))
	})
	if (guardada.vieja) return false
	if (guardada.error !== null) throw new ErrorDelPanel(NO_SE_PUDO)
	return true
}

// La portada muestra los primeros productos de la lista. Cuando cambian, esto rehace sus fotos mientras seguís usando
// el panel. Si cerrás antes de que termine, la próxima vez que entres empieza de nuevo.
const PortadaAlDia = ({ pendiente }: { pendiente: Pendiente | null }) => {
	let router = useRouter()
	let [vez, setVez] = useState(0)
	let [parte, setParte] = useState<number | null>(null)
	let [error, setError] = useState("")
	let [lista, setLista] = useState(false)
	// Solo importa si cambió: con los mismos productos no hay que empezar de nuevo.
	let datos = pendiente && JSON.stringify(pendiente)

	useEffect(() => {
		if (!datos) return
		let corte = new AbortController()
		let empezar = async () => {
			await esperar(ESPERA, corte.signal)
			setError("")
			setLista(false)
			setParte(0)
			let quedo = await rehacer(JSON.parse(datos), corte.signal, setParte)
			// Al guardar ya no queda nada pendiente y esto se corta, pero el aviso va igual.
			setLista(quedo)
			if (!quedo && !corte.signal.aborted) router.refresh()
		}
		empezar()
			.catch(motivo => {
				if (corte.signal.aborted) return
				console.error(motivo)
				setError(motivo instanceof ErrorDelPanel && motivo.message === SIN_WEBP ? SIN_WEBP : NO_SE_PUDO)
			})
			.finally(() => { if (!corte.signal.aborted) setParte(null) })
		return () => {
			corte.abort()
			setParte(null)
		}
	}, [datos, vez, router])

	useEffect(() => {
		if (!lista) return
		let reloj = setTimeout(() => setLista(false), DURA_EL_AVISO)
		return () => clearTimeout(reloj)
	}, [lista])

	return (
		<div className={styles.portada} data-visible={parte !== null || error !== "" || lista || undefined}>
			{parte !== null && <progress className={styles.barra} value={parte} aria-label="Portada de la web" />}
			<p role="status">
				{parte !== null
					? "Actualizando la portada de la web. Podés seguir en el catálogo, pero no cierres esta pestaña."
					: lista && !error && "La portada de la web ya está actualizada."}
			</p>
			{error && parte === null && (
				<p role="alert" className={styles.error}>
					{error} {error !== SIN_WEBP && <button type="button" className={boton.texto} onClick={() => { setError(""); setVez(previa => previa + 1) }}>Probar de nuevo</button>}
				</p>
			)}
		</div>
	)
}

export default PortadaAlDia
