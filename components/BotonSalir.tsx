"use client"

import { useEffect, useTransition } from "react"
import { salir } from "@/app/admin/(panel)/acciones"
import boton from "./Boton.module.css"

const BotonSalir = () => {
	let [pendiente, arrancar] = useTransition()

	// El navegador puede guardar la página entera y reponerla con "atrás". Si pasa, se vuelve a pedir:
	// con sesión no se nota, y sin sesión termina en el login en vez de mostrar el saldo.
	useEffect(() => {
		let alVolver = ({ persisted }: PageTransitionEvent) => persisted && location.reload()
		addEventListener("pageshow", alVolver)
		return () => removeEventListener("pageshow", alVolver)
	}, [])

	return (
		<button
			type="button"
			className={boton.texto}
			disabled={pendiente}
			onClick={() => arrancar(async () => {
				await salir()
				// Carga completa a propósito: así se vacía lo que Next tenía en memoria.
				location.replace("/login")
			})}
		>
			Salir
		</button>
	)
}

export default BotonSalir
