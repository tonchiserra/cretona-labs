"use client"

import { useActionState, useState, useTransition, type FormEvent } from "react"
import { abrirSesion, entrar } from "@/app/login/acciones"
import styles from "./FormLogin.module.css"

const FormLogin = () => {
	let [visible, setVisible] = useState(false)
	let [errorSinJs, accion] = useActionState(entrar, "")
	let [error, setError] = useState(errorSinJs)
	let [pendiente, arrancar] = useTransition()

	// El action solo alcanza si tocás Entrar antes de que cargue el JavaScript. Con onSubmit, además,
	// React no borra el mail cuando la contraseña está mal.
	let enviar = (evento: FormEvent<HTMLFormElement>) => {
		evento.preventDefault()
		let datos = new FormData(evento.currentTarget)
		arrancar(async () => {
			let problema = await abrirSesion(datos).catch(() => "No pude conectarme. Esperá unos minutos y probá de nuevo.")
			if (problema) return setError(problema)
			// Carga completa a propósito, como al salir: así no queda en memoria nada de otra cuenta.
			location.replace("/admin")
		})
	}

	return (
		<form className={styles.form} action={accion} onSubmit={enviar}>
			<div className={styles.campo}>
				<label htmlFor="email">Mail</label>
				<input id="email" name="email" type="email" autoComplete="username" spellCheck={false} enterKeyHint="next" required />
			</div>
			<div className={styles.campo}>
				<label htmlFor="password">Contraseña</label>
				<input
					id="password"
					name="password"
					type={visible ? "text" : "password"}
					autoComplete="current-password"
					enterKeyHint="done"
					required
				/>
				<button type="button" className={styles.ver} onClick={() => setVisible(previo => !previo)}>
					{visible ? "Ocultar" : "Mostrar"}
					<span className="oculto"> contraseña</span>
				</button>
			</div>
			<p role="alert" className={styles.error}>{error}</p>
			<button type="submit" className={styles.entrar} disabled={pendiente}>Entrar</button>
		</form>
	)
}

export default FormLogin
