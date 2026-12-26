"use client"

import { useId, type CSSProperties } from "react"
import { FILAMENTOS, nombreDeColor, nombreSugerido, type Color } from "@/lib/catalogo/colores"
import { LARGO } from "@/lib/catalogo/panel"
import { coloresDe, type CombinacionDeFicha, type Modelos, type ParteDeFicha } from "./datosDeFicha"
import styles from "./Renglones.module.css"

type Props = {
	combinaciones: CombinacionDeFicha[]
	partes: ParteDeFicha[]
	modelos: Modelos
	// Los filamentos que hay.
	disponibles: Color[]
	alCambiar: (combinaciones: CombinacionDeFicha[]) => void
	// La que se está tocando es la que se ve en la pieza.
	alMirar: (clave: string) => void
	mal?: string
}

const Combinaciones = ({ combinaciones, partes, modelos, disponibles, alCambiar, alMirar, mal }: Props) => {
	let prefijo = useId()
	let superficies = partes.map(({ nombre, clave }) => ({ nombre, superficie: modelos[clave].superficie }))

	return (
		<ol className={styles.lista}>
			{combinaciones.map((combinacion, i) => {
				let { clave, nombre, colores } = combinacion
				let sugerido = nombreSugerido(superficies, coloresDe(combinacion, partes))
				let id = `${prefijo}-${clave}`
				let faltan = [...new Set(coloresDe(combinacion, partes))].filter(color => !disponibles.includes(color)).map(color => nombreDeColor(color).toLocaleLowerCase("es-AR"))
				let cambiar = (cambios: Partial<CombinacionDeFicha>) => alCambiar(combinaciones.with(i, { ...combinacion, ...cambios }))

				return (
					<li
						key={clave}
						className={styles.renglon}
						data-invalido={mal === `combinacion-${i}`}
						onFocus={() => alMirar(clave)}
						onPointerDown={() => alMirar(clave)}
					>
						<div className={styles.nombre}>
							<label htmlFor={`${id}-nombre`}>Combinación</label>
							<input
								id={`${id}-nombre`}
								data-campo={`combinacion-${i}`}
								value={nombre}
								maxLength={LARGO.combinacion}
								autoComplete="off"
								placeholder={sugerido}
								aria-invalid={mal === `combinacion-${i}` || undefined}
								onChange={({ target }) => cambiar({ nombre: target.value })}
							/>
						</div>

						{partes.toReversed().map(({ clave: parte, nombre: deLaParte }) => {
							let elegido = colores[parte]
							let pintar = (color: Color) => cambiar({ colores: { ...colores, [parte]: color } })
							return (
								<fieldset key={parte} className={styles.colores}>
									<legend>{deLaParte || "Parte sin nombre"}</legend>
									{FILAMENTOS.map(({ nombre: deColor, color }) => (
										<label key={color} title={deColor} data-agotado={!disponibles.includes(color) || undefined} style={{ "--muestra": color } as CSSProperties}>
											<input type="radio" name={`${id}-${parte}`} checked={elegido === color} onChange={() => pintar(color)} />
											<span className="oculto">{deColor}{!disponibles.includes(color) && ", agotado"}</span>
										</label>
									))}
									<span className={styles.elegido} aria-hidden="true">{nombreDeColor(elegido)}</span>
								</fieldset>
							)
						})}

						{faltan.length > 0 && <p className={styles.detalle}>No sale en la web: {new Intl.ListFormat("es-AR").format(faltan)} {faltan.length > 1 ? "están agotados" : "está agotado"}.</p>}

						<div className={styles.controles}>
							{i > 0 && (
								<button type="button" onClick={() => alCambiar(combinaciones.with(i, combinaciones[i - 1]).with(i - 1, combinacion))}>
									Subir<span className="oculto"> {nombre || sugerido}</span>
								</button>
							)}
							<button type="button" onClick={() => alCambiar(combinaciones.toSpliced(i, 1))}>
								Sacar<span className="oculto"> {nombre || sugerido}</span>
							</button>
						</div>
					</li>
				)
			})}
		</ol>
	)
}

export default Combinaciones
