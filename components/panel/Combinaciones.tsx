"use client"

import { useId, type CSSProperties } from "react"
import { COLORES, HEX, NOMBRE_DE_COLOR, type Color } from "@/lib/catalogo/colores"
import { colorPermitido, LARGO, nombreSugerido } from "@/lib/catalogo/panel"
import { coloresDe, type CombinacionDeFicha, type Modelos, type ParteDeFicha } from "./datosDeFicha"
import styles from "./Renglones.module.css"

type Props = {
	combinaciones: CombinacionDeFicha[]
	partes: ParteDeFicha[]
	modelos: Modelos
	alCambiar: (combinaciones: CombinacionDeFicha[]) => void
	// La que se está tocando es la que se ve en la pieza.
	alMirar: (clave: string) => void
	mal?: string
}

const Combinaciones = ({ combinaciones, partes, modelos, alCambiar, alMirar, mal }: Props) => {
	let prefijo = useId()
	let superficies = partes.map(({ nombre, clave }) => ({ nombre, superficie: modelos[clave].superficie }))

	return (
		<ol className={styles.lista}>
			{combinaciones.map((combinacion, i) => {
				let { clave, nombre, colores } = combinacion
				let sugerido = nombreSugerido(superficies, coloresDe(combinacion, partes))
				let id = `${prefijo}-${clave}`
				let cambiar = (cambios: Partial<CombinacionDeFicha>) => alCambiar(combinaciones.with(i, { ...combinacion, ...cambios }))
				let hayChoque = false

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
							let otros = partes.filter(otra => otra.clave !== parte).map(otra => colores[otra.clave])
							return (
								<fieldset key={parte} className={styles.colores}>
									<legend>{deLaParte || "Parte sin nombre"}</legend>
									{COLORES.map((color: Color) => {
										let permitido = colorPermitido(color, otros)
										if (!permitido) hayChoque = true
										return (
											<label key={color} title={NOMBRE_DE_COLOR[color]} data-color={color} style={{ "--muestra": HEX[color] } as CSSProperties}>
												<input
													type="radio"
													name={`${id}-${parte}`}
													checked={elegido === color}
													disabled={!permitido}
													onChange={() => cambiar({ colores: { ...colores, [parte]: color } })}
												/>
												<span className="oculto">{NOMBRE_DE_COLOR[color]}</span>
											</label>
										)
									})}
									<span className={styles.elegido} aria-hidden="true">{NOMBRE_DE_COLOR[elegido]}</span>
								</fieldset>
							)
						})}
						{hayChoque && <p className={styles.detalle}>Petróleo y berenjena no van juntos.</p>}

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
