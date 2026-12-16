"use client"

import { useId, useRef } from "react"
import { leerNumero, paraCampo } from "@/lib/numeros"
import { useLoYaEscrito } from "@/lib/usarLoYaEscrito"
import styles from "./CampoNumero.module.css"

type Props = {
	nombre: string
	etiqueta: string
	valor: string
	alCambiar: (valor: string) => void
	antes?: string
	despues?: string
	ayuda?: string
	chico?: boolean
	// Adentro de un casillero que ya tiene fondo y etiqueta.
	suelto?: boolean
}

const CampoNumero = ({ nombre, etiqueta, valor, alCambiar, antes, despues, ayuda, chico, suelto }: Props) => {
	let id = useId()
	let campo = useRef<HTMLInputElement>(null)
	useLoYaEscrito(campo, valor, alCambiar)
	let invalido = valor.trim() !== "" && leerNumero(valor) === null
	let nota = invalido ? "Poné solo números, por ejemplo 1.250,50." : ayuda

	return (
		// El número ocupa poco, así que tocar cualquier parte del casillero también lo enfoca.
		<div
			className={suelto ? styles.suelto : styles.casillero}
			data-chico={chico}
			data-invalido={invalido}
			onClick={() => campo.current?.focus()}
		>
			<label htmlFor={id} className={suelto ? "oculto" : undefined}>{etiqueta}</label>
			<div className={styles.valor}>
				{antes && <span aria-hidden="true">{antes}</span>}
				<input
					ref={campo}
					id={id}
					name={nombre}
					inputMode="decimal"
					autoComplete="off"
					placeholder="0"
					value={valor}
					aria-invalid={invalido}
					aria-describedby={nota ? `${id}-nota` : undefined}
					onChange={({ target }) => alCambiar(target.value)}
					onFocus={({ target }) => target.select()}
					onBlur={() => {
						let numero = leerNumero(valor)
						if (numero !== null) alCambiar(paraCampo(numero))
					}}
				/>
				{despues && <span className={styles.unidad} aria-hidden="true">{despues}</span>}
			</div>
			{nota && <p id={`${id}-nota`} className={styles.nota}>{nota}</p>}
		</div>
	)
}

export default CampoNumero
