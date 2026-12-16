"use client"

import { startTransition, useActionState, useState, type FormEvent } from "react"
import { entrar } from "@/app/login/acciones"
import styles from "./FormLogin.module.css"

const FormLogin = () => {
	let [visible, setVisible] = useState(false)
	let [error, accion, pendiente] = useActionState(entrar, "")

	// El action solo alcanza si tocás Entrar antes de que cargue el JavaScript. Con onSubmit, además,
	// React no borra el mail cuando la contraseña está mal.
	let enviar = (evento: FormEvent<HTMLFormElement>) => {
		evento.preventDefault()
		let datos = new FormData(evento.currentTarget)
		startTransition(() => accion(datos))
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
