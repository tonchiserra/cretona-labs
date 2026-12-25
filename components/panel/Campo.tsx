"use client"

import { useId, useRef, type ReactNode } from "react"
import { useLoYaEscrito } from "@/lib/usarLoYaEscrito"
import styles from "./Campo.module.css"

type Props = {
	// Con este nombre se lo encuentra para llevarte ahí cuando algo está mal.
	campo: string
	etiqueta: string
	valor: string
	alCambiar: (valor: string) => void
	largo: number
	// Lo que sale si queda vacío, o cómo escribirlo.
	ejemplo?: string
	ayuda?: ReactNode
	// Para párrafos: crece con lo que escribas.
	parrafo?: boolean
	// Para el dato que manda, como el nombre.
	grande?: boolean
	mal?: boolean
	alSalir?: () => void
	tipo?: "text" | "tel" | "url"
}

// Recién cuando falta poco, para no llenar la ficha de números.
const quedaPoco = (quedan: number, largo: number) => quedan <= Math.min(20, largo / 5)

const Campo = ({ campo, etiqueta, valor, alCambiar, largo, ejemplo, ayuda, parrafo, grande, mal, alSalir, tipo = "text" }: Props) => {
	let id = useId()
	let control = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
	useLoYaEscrito(control, valor, alCambiar)
	let quedan = largo - valor.length
	let nota = quedaPoco(quedan, largo) ? quedan === 1 ? "Te queda 1 letra." : `Te quedan ${quedan} letras.` : ayuda

	let comunes = {
		ref: control,
		id,
		name: campo,
		"data-campo": campo,
		value: valor,
		maxLength: largo,
		placeholder: ejemplo,
		autoComplete: "off",
		"aria-invalid": mal || undefined,
		"aria-describedby": nota ? `${id}-nota` : undefined,
		onBlur: alSalir
	}

	return (
		<div className={styles.casillero} data-grande={grande} data-invalido={mal} onClick={() => control.current?.focus()}>
			<label htmlFor={id}>{etiqueta}</label>
			{parrafo
				? <textarea {...comunes} rows={2} onChange={({ target }) => alCambiar(target.value)} />
				: <input {...comunes} type={tipo} spellCheck={tipo === "text"} onChange={({ target }) => alCambiar(target.value)} />}
			{nota && <p id={`${id}-nota`} className={styles.nota}>{nota}</p>}
		</div>
	)
}

export default Campo
