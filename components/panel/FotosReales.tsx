"use client"

import Image from "next/image"
import { useState } from "react"
import { MAXIMO } from "@/lib/catalogo/panel"
import boton from "../Boton.module.css"
import ElegirArchivo from "./ElegirArchivo"
import type { FotoDeFicha } from "./datosDeFicha"
import styles from "./FotosReales.module.css"
import { prepararImagen } from "./imagen"

type Props = {
	fotos: FotoDeFicha[]
	ocupado: boolean
	// Con lo último que haya: mientras se prepara una foto se puede seguir tocando la ficha.
	alCambiar: (cambio: (previas: FotoDeFicha[]) => FotoDeFicha[]) => void
}

const FotosReales = ({ fotos, ocupado, alCambiar }: Props) => {
	let [paso, setPaso] = useState("")
	let [problema, setProblema] = useState("")

	// De a una: varias fotos del celular juntas no entran en la memoria.
	let sumar = async (archivos: File[]) => {
		setProblema("")
		if (fotos.length + archivos.length > MAXIMO.fotos) return setProblema(`Un producto puede tener hasta ${MAXIMO.fotos} fotos reales.`)
		try {
			for (let [i, archivo] of archivos.entries()) {
				setPaso(`Preparando la foto ${i + 1} de ${archivos.length}…`)
				let lista = await prepararImagen(archivo)
				alCambiar(previas => [...previas, { clave: crypto.randomUUID(), vista: URL.createObjectURL(lista.imagen), ruta: null, ...lista }])
			}
		} catch (error) {
			setProblema((error as Error).message)
		} finally {
			setPaso("")
		}
	}

	let sacar = ({ clave, vista }: FotoDeFicha) => {
		if (vista.startsWith("blob:")) URL.revokeObjectURL(vista)
		alCambiar(previas => previas.filter(foto => foto.clave !== clave))
	}

	let adelantar = (i: number) => alCambiar(previas => previas.with(i, previas[i - 1]).with(i - 1, previas[i]))

	return (
		<>
			<ElegirArchivo
				varios
				acepta="image/jpeg,image/png,image/webp,image/avif"
				campo="fotos"
				className={boton.secundario}
				deshabilitado={ocupado || paso !== "" || fotos.length >= MAXIMO.fotos}
				alElegir={sumar}
			>
				{fotos.length > 0 ? "Sumar más fotos" : "Subir fotos"}
			</ElegirArchivo>
			{paso && <p role="status">{paso}</p>}
			{problema && <p role="alert" className={styles.problema}>{problema}</p>}
			{fotos.length > 0 && (
				<ol className={styles.lista}>
					{fotos.map((foto, i) => (
						<li key={foto.clave}>
							{/* Las recién elegidas todavía no están en el servidor: next/image no las puede optimizar. */}
							<Image src={foto.vista} alt={`Foto ${i + 1}`} width={foto.ancho} height={foto.alto} sizes="14rem" unoptimized={foto.ruta === null} />
							<div className={styles.controles}>
								{i > 0 && <button type="button" disabled={ocupado} onClick={() => adelantar(i)}>Adelantar<span className="oculto"> la foto {i + 1}</span></button>}
								<button type="button" disabled={ocupado} onClick={() => sacar(foto)}>Sacar<span className="oculto"> la foto {i + 1}</span></button>
							</div>
						</li>
					))}
				</ol>
			)}
		</>
	)
}

export default FotosReales
