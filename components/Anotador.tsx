"use client"

import { createContext, use, useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { flushSync } from "react-dom"
import type { Movimiento } from "@/lib/datos"
import styles from "./Anotador.module.css"
import boton from "./Boton.module.css"
import FormMovimiento from "./FormMovimiento"

type Contexto = {
	abrir: (desde: HTMLElement, movimiento?: Movimiento) => void
	botonNuevo: RefObject<HTMLButtonElement | null>
}

const DURACION_AVISO = 4000

const AnotadorContext = createContext<Contexto | null>(null)

export const useAnotador = () => {
	let contexto = use(AnotadorContext)
	if (!contexto) throw new Error("useAnotador va adentro de Anotador")
	return contexto
}

// Una sola hoja para anotar y corregir, que se abre desde la vidriera o desde la lista.
const Anotador = ({ children }: { children: ReactNode }) => {
	let hoja = useRef<HTMLDialogElement>(null)
	let botonNuevo = useRef<HTMLButtonElement>(null)
	let [apertura, setApertura] = useState<{ vez: number, movimiento?: Movimiento }>({ vez: 0 })
	let [aviso, setAviso] = useState("")

	useEffect(() => {
		if (!aviso) return
		let reloj = setTimeout(() => setAviso(""), DURACION_AVISO)
		return () => clearTimeout(reloj)
	}, [aviso])

	let abrir = (desde: HTMLElement, movimiento?: Movimiento) => {
		// Safari no enfoca los botones al tocarlos, y al cerrar el foco vuelve a donde estaba.
		desde.focus({ preventScroll: true })
		// En el mismo toque, porque iOS solo muestra el teclado si el foco viene directo del dedo.
		flushSync(() => {
			setAviso("")
			setApertura(({ vez }) => ({ vez: vez + 1, movimiento }))
		})
		hoja.current?.showModal()
		hoja.current?.querySelector<HTMLInputElement>("[name=monto]")?.focus()
	}

	let cerrar = (mensaje = "") => {
		hoja.current?.close()
		setAviso(mensaje)
	}

	let { vez, movimiento } = apertura

	return (
		<AnotadorContext value={{ abrir, botonNuevo }}>
			{children}

			<dialog ref={hoja} className={styles.hoja} aria-labelledby="titulo-hoja">
				{vez > 0 && (
					<>
						<h1 id="titulo-hoja" className={styles.titulo}>{movimiento ? "Corregir movimiento" : "Anotar movimiento"}</h1>
						<FormMovimiento
							key={vez}
							movimiento={movimiento}
							alCerrar={cerrar}
							// El renglón ya no existe, así que el foco va al botón principal.
							alBorrar={() => {
								cerrar("Borrado.")
								botonNuevo.current?.focus({ preventScroll: true })
							}}
						/>
					</>
				)}
			</dialog>

			<p role="status" className={styles.aviso}>{aviso}</p>
		</AnotadorContext>
	)
}

export const BotonAnotar = ({ className = "" }: { className?: string }) => {
	let { abrir, botonNuevo } = useAnotador()
	return (
		<button ref={botonNuevo} type="button" className={`${boton.boton} ${boton.coral} ${className}`} onClick={({ currentTarget }) => abrir(currentTarget)}>
			Anotar movimiento
		</button>
	)
}

export default Anotador
