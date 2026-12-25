"use client"

import type { Color } from "@/lib/catalogo/colores"
import { useProductoEnEscena } from "./contexto"
import styles from "./Colores.module.css"

// Una bolita con los colores de la pieza, de abajo para arriba como en la pieza.
const muestra = (colores: Color[]): string => {
	let paso = 100 / colores.length
	return `linear-gradient(to top, ${colores.map((color, i) => `var(--${color}) ${i * paso}% ${(i + 1) * paso}%`).join(", ")})`
}

const Colores = () => {
	let { slug, combinaciones, elegida, elegir } = useProductoEnEscena()

	return (
		<fieldset className={styles.colores} data-muchas={combinaciones.length > 5 || undefined}>
			<legend className="oculto">Combinación de colores</legend>
			{/* Donde no entran todos los nombres, se lee solo el de la elegida. */}
			<p key={elegida} className={styles.elegida} aria-hidden="true">{combinaciones[elegida].nombre}</p>
			{combinaciones.map(({ nombre, colores }, i) => (
				<label key={nombre} className={styles.opcion}>
					<input type="radio" name={`combinacion-${slug}`} value={nombre} checked={i === elegida} onChange={() => elegir(i)} className="oculto" />
					<span className={styles.muestra} style={{ background: muestra(colores) }} />
					<span className={styles.nombre}>{nombre}</span>
				</label>
			))}
		</fieldset>
	)
}

export default Colores
