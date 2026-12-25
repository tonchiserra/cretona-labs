"use client"

import { useId, useLayoutEffect, type ReactNode, type RefObject } from "react"
import hoja from "../Anotador.module.css"
import boton from "../Boton.module.css"
import styles from "./Dialogo.module.css"

type Props = {
	ref: RefObject<HTMLDialogElement | null>
	titulo: string
	children: ReactNode
	// Lo que no se puede deshacer.
	accion: string
	alAceptar: () => void
	cancelar: string
}

// Para confirmar algo que no se puede deshacer. El foco arranca en la salida segura.
const Dialogo = ({ ref, titulo, children, accion, alAceptar, cancelar }: Props) => {
	let id = useId()

	// Next deja montada la página que se va: si volvés, que no esté abierto.
	useLayoutEffect(() => {
		let dialogo = ref.current
		return () => dialogo?.close()
	}, [ref])

	return (
		<dialog ref={ref} className={hoja.hoja} aria-labelledby={id}>
			<h1 id={id} className={hoja.titulo}>{titulo}</h1>
			<p>{children}</p>
			<div className={styles.acciones}>
				<button type="button" className={boton.boton} autoFocus onClick={() => ref.current?.close()}>{cancelar}</button>
				<button
					type="button"
					className={boton.texto}
					onClick={() => {
						ref.current?.close()
						alAceptar()
					}}
				>
					{accion}
				</button>
			</div>
		</dialog>
	)
}

export default Dialogo
