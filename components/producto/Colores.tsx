"use client"

import { useState, type CSSProperties } from "react"
import { FILAMENTOS, nombreDeColor, type Color } from "@/lib/catalogo/colores"
import { useProductoEnEscena } from "./contexto"
import styles from "./Colores.module.css"

// Todos los colores que existen. Primero los que hay; los demás van tachados y no se pueden elegir.
const Colores = () => {
	let { slug, partes, colores, pintar, disponibles } = useProductoEnEscena()
	// La de arriba de todo, que es la que más se ve.
	let [parte, elegirParte] = useState(partes.length - 1)
	// El que está abajo del mouse o del dedo, para poder leer cómo se llama.
	let [mirado, mirar] = useState<Color | null>(null)

	let hay = (color: Color) => disponibles.includes(color)
	let ordenados = [...FILAMENTOS.filter(({ color }) => hay(color)), ...FILAMENTOS.filter(({ color }) => !hay(color))]
	let aLaVista = mirado ?? colores[parte]

	return (
		<div className={styles.colores} onPointerLeave={() => mirar(null)}>
			{partes.length > 1 && (
				<fieldset className={styles.partes}>
					<legend className="oculto">Qué parte pintás</legend>
					{/* De arriba para abajo, como están en la pieza. */}
					{partes.map((nombre, i) => ({ nombre, i })).toReversed().map(({ nombre, i }) => (
						<label key={i} className={styles.parte}>
							<input type="radio" name={`parte-${slug}`} checked={i === parte} onChange={() => elegirParte(i)} className="oculto" />
							<span className={styles.punto} style={{ "--color": colores[i] } as CSSProperties} />
							{nombre}
						</label>
					))}
				</fieldset>
			)}
			<fieldset className={styles.muestras}>
				<legend className="oculto">Color{partes.length > 1 && ` de ${partes[parte].toLocaleLowerCase("es-AR")}`}</legend>
				{/* Lo mismo que dice cada opción, para quien las mira. */}
				<p className={styles.nombre} aria-hidden="true">
					{nombreDeColor(aLaVista)}{!hay(aLaVista) && <span>, agotado</span>}
				</p>
				{ordenados.map(({ nombre, color }) => (
					<label
						key={color}
						className={styles.opcion}
						data-agotado={!hay(color) || undefined}
						onPointerEnter={() => mirar(color)}
						onPointerDown={() => mirar(color)}
					>
						<input
							type="radio"
							name={`color-${slug}`}
							value={color}
							checked={color === colores[parte]}
							disabled={!hay(color)}
							onChange={() => { mirar(null); pintar(parte, color) }}
							className="oculto"
						/>
						<span className={styles.muestra} style={{ "--color": color } as CSSProperties} />
						<span className="oculto">{nombre}{!hay(color) && ", agotado"}</span>
					</label>
				))}
			</fieldset>
		</div>
	)
}

export default Colores
