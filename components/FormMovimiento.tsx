"use client"

import { useId, useState, useTransition, type FormEvent } from "react"
import { borrarMovimiento, guardarMovimiento, type Resultado } from "@/app/admin/(panel)/acciones"
import type { Movimiento } from "@/lib/datos"
import { leerNumero, paraCampo } from "@/lib/numeros"
import boton from "./Boton.module.css"
import Flecha from "./Flecha"
import styles from "./FormMovimiento.module.css"

type Props = {
	movimiento?: Movimiento
	alCerrar: (mensaje?: string) => void
	alBorrar: () => void
}

const SIN_CONEXION = "No pude conectarme. Fijate la conexión y probá de nuevo."

// La fecha de hoy acá, aunque el dispositivo esté en otra zona horaria.
const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())

const FormMovimiento = ({ movimiento, alCerrar, alBorrar }: Props) => {
	let id = useId()
	let [error, setError] = useState<string | null>(null)
	let [porBorrar, setPorBorrar] = useState(false)
	let [pendiente, arrancar] = useTransition()

	let mandar = (accion: () => Promise<Resultado>, alTerminar: () => void) => arrancar(async () => {
		let resultado = await accion().catch((): Resultado => ({ error: SIN_CONEXION }))
		if (resultado.error) setError(resultado.error)
		else alTerminar()
	})

	// Con onSubmit en vez de action: React vacía el formulario después de una action, incluso si hubo error.
	let enviar = (evento: FormEvent<HTMLFormElement>) => {
		evento.preventDefault()
		let datos = new FormData(evento.currentTarget)
		setError(null)
		mandar(() => guardarMovimiento(datos), () => alCerrar(movimiento ? "Cambios guardados." : "Anotado."))
	}

	return (
		<form className={styles.ficha} onSubmit={enviar} aria-labelledby="titulo-hoja">
			{movimiento && <input type="hidden" name="id" value={movimiento.id} />}

			<fieldset className={styles.tipo}>
				<legend className="oculto">¿La plata salió o entró?</legend>
				<label>
					<input type="radio" name="tipo" value="egreso" defaultChecked={movimiento?.tipo !== "ingreso"} />
					<span><Flecha tipo="egreso" />Salió</span>
				</label>
				<label>
					<input type="radio" name="tipo" value="ingreso" defaultChecked={movimiento?.tipo === "ingreso"} />
					<span><Flecha tipo="ingreso" />Entró</span>
				</label>
			</fieldset>

			<div className={styles.monto}>
				<label htmlFor={`${id}-monto`}>Monto</label>
				<div className={styles.plata}>
					<span aria-hidden="true">$</span>
					<input
						id={`${id}-monto`}
						name="monto"
						inputMode="decimal"
						autoComplete="off"
						placeholder="0"
						required
						defaultValue={paraCampo(movimiento?.monto ?? null)}
						onBlur={({ target }) => {
							let valor = leerNumero(target.value)
							if (valor !== null) target.value = paraCampo(valor)
						}}
					/>
				</div>
			</div>

			<div className={styles.campo}>
				<label htmlFor={`${id}-detalle`}>¿En qué o de qué?</label>
				<input
					id={`${id}-detalle`}
					name="detalle"
					maxLength={120}
					autoComplete="off"
					required
					defaultValue={movimiento?.detalle}
				/>
			</div>

			<div className={styles.campo}>
				<label htmlFor={`${id}-fecha`}>Fecha</label>
				<input id={`${id}-fecha`} name="fecha" type="date" required defaultValue={movimiento?.fecha ?? hoy()} />
			</div>

			<p role="alert" className={styles.error}>{error}</p>

			<div className={styles.acciones}>
				<button type="submit" className={boton.boton} disabled={pendiente}>
					{movimiento ? "Guardar cambios" : "Anotar"}
				</button>
				<button type="button" className={boton.texto} onClick={() => alCerrar()} disabled={pendiente}>
					Cancelar
				</button>
				{movimiento && (
					<button
						type="button"
						className={`${boton.texto} ${styles.borrar}`}
						disabled={pendiente}
						onClick={() => porBorrar ? mandar(() => borrarMovimiento(movimiento.id), alBorrar) : setPorBorrar(true)}
						onBlur={() => setPorBorrar(false)}
					>
						{porBorrar ? "Sí, borralo" : "Borrar"}
					</button>
				)}
			</div>
		</form>
	)
}

export default FormMovimiento
