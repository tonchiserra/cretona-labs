"use client"

import { useId } from "react"
import { LARGO } from "@/lib/catalogo/panel"
import { leerNumero, paraCampo } from "@/lib/numeros"
import { girarEn, girarTamanio, type Terna } from "@/lib/tres/stl-armado"
import ElegirArchivo from "./ElegirArchivo"
import type { Modelos, ParteDeFicha } from "./datosDeFicha"
import styles from "./Renglones.module.css"

type Props = {
	// De abajo para arriba.
	partes: ParteDeFicha[]
	modelos: Modelos
	alCambiar: (partes: ParteDeFicha[]) => void
	alSacar: (clave: string) => void
	alCambiarStl: (clave: string, archivo: File) => void
	// El campo que hay que corregir.
	mal?: string
}

const GIROS = [["Adelante", 0], ["Al costado", 2], ["En redondo", 1]] as const

const MEDIDA = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 })

const medir = (tamanio: Terna, giro: Terna) => {
	let [ancho, alto, profundo] = girarTamanio(tamanio, giro).map(medida => MEDIDA.format(medida))
	return `${ancho} × ${profundo} mm, ${alto} de alto`
}

const Partes = ({ partes, modelos, alCambiar, alSacar, alCambiarStl, mal }: Props) => {
	let prefijo = useId()
	let cambiar = (i: number, cambios: Partial<ParteDeFicha>) => alCambiar(partes.with(i, { ...partes[i], ...cambios }))

	return (
		// Como están en la pieza: la última va arriba de todo.
		<ol className={styles.lista} reversed>
			{partes.map((parte, i) => ({ parte, i })).toReversed().map(({ parte: { clave, nombre, giro, altura, apilada, archivo }, i }) => {
				let { tamanio } = modelos[clave]
				let id = `${prefijo}-${clave}`
				let numero = leerNumero(altura)
				return (
					<li key={clave} className={styles.renglon} data-invalido={mal === `parte-${i}` || mal === `altura-${i}`}>
						<div className={styles.nombre}>
							<label htmlFor={`${id}-nombre`}>Parte</label>
							<input
								id={`${id}-nombre`}
								data-campo={`parte-${i}`}
								value={nombre}
								maxLength={LARGO.parte}
								autoComplete="off"
								placeholder="Pie, pantalla, tapa…"
								aria-invalid={mal === `parte-${i}` || undefined}
								onChange={({ target }) => cambiar(i, { nombre: target.value })}
							/>
						</div>

						<p className={styles.detalle}>
							{archivo && <span>{archivo}</span>}
							{tamanio && <span>{medir(tamanio, giro)}</span>}
						</p>

						<div className={styles.controles} role="group" aria-label={`Girar ${nombre} 90 grados`}>
							<span aria-hidden="true">Girar 90°</span>
							{GIROS.map(([hacia, eje]) => (
								<button key={eje} type="button" onClick={() => cambiar(i, { giro: girarEn(giro, eje) })}>{hacia}</button>
							))}
						</div>

						{(partes.length > 1 || !apilada) && (
							<div className={styles.controles}>
								<label htmlFor={`${id}-altura`}>Altura</label>
								<span className={styles.numero}>
									<input
										id={`${id}-altura`}
										data-campo={`altura-${i}`}
										inputMode="decimal"
										autoComplete="off"
										value={altura}
										aria-invalid={numero === null || undefined}
										aria-describedby={`${id}-apilada`}
										onChange={({ target }) => cambiar(i, { altura: target.value, apilada: false })}
										onBlur={() => numero !== null && altura !== paraCampo(numero) && cambiar(i, { altura: paraCampo(numero) })}
									/>
									mm
								</span>
								{apilada
									? <span id={`${id}-apilada`}>{i === 0 ? "Apoyada en el piso." : "Arriba de la anterior."}</span>
									: <button type="button" onClick={() => cambiar(i, { apilada: true })}>Volver a apilarla</button>}
							</div>
						)}

						<div className={styles.controles}>
							<ElegirArchivo acepta=".stl" className={styles.enlace} alElegir={([nuevo]) => alCambiarStl(clave, nuevo)}>
								<span>Cambiar STL<span className="oculto"> de {nombre}</span></span>
							</ElegirArchivo>
							{i < partes.length - 1 && (
								<button type="button" onClick={() => alCambiar(partes.with(i, partes[i + 1]).with(i + 1, partes[i]))}>
									Subir<span className="oculto"> {nombre}</span>
								</button>
							)}
							<button type="button" onClick={() => alSacar(clave)}>
								Sacar<span className="oculto"> {nombre}</span>
							</button>
						</div>
					</li>
				)
			})}
		</ol>
	)
}

export default Partes
