"use client"

import { useId, type CSSProperties } from "react"
import { FILAMENTOS, nombreDeColor, type Color } from "@/lib/catalogo/colores"
import type { ParteDeFicha } from "./datosDeFicha"
import styles from "./Renglones.module.css"

type Props = {
	// De abajo para arriba.
	partes: ParteDeFicha[]
	// Los filamentos que hay.
	disponibles: Color[]
	alCambiar: (partes: ParteDeFicha[]) => void
}

// Con qué color se muestra cada parte.
const Colores = ({ partes, disponibles, alCambiar }: Props) => {
	let prefijo = useId()
	let faltan = [...new Set(partes.map(({ color }) => color))]
		.filter(color => !disponibles.includes(color))
		.map(color => nombreDeColor(color).toLocaleLowerCase("es-AR"))

	return (
		<div className={styles.renglon}>
			{partes.map((parte, i) => ({ parte, i })).toReversed().map(({ parte, i }) => (
				<fieldset key={parte.clave} className={styles.colores}>
					<legend>
						{parte.nombre || "Parte sin nombre"}
						<span className={styles.elegido} aria-hidden="true">{nombreDeColor(parte.color)}</span>
					</legend>
					{FILAMENTOS.map(({ nombre, color }) => (
						<label key={color} title={nombre} data-agotado={!disponibles.includes(color) || undefined} style={{ "--muestra": color } as CSSProperties}>
							<input
								type="radio"
								name={`${prefijo}-${parte.clave}`}
								checked={parte.color === color}
								onChange={() => alCambiar(partes.with(i, { ...parte, color }))}
							/>
							<span className="oculto">{nombre}{!disponibles.includes(color) && ", agotado"}</span>
						</label>
					))}
				</fieldset>
			))}
			{faltan.length > 0 && (
				<p className={styles.detalle}>
					Según Ajustes no hay {new Intl.ListFormat("es-AR").format(faltan)}. En las fotos se ve igual, pero la página abre con un color que haya.
				</p>
			)}
		</div>
	)
}

export default Colores
