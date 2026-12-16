"use client"

import { useEffect, useEffectEvent, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react"
import type { Escena, TipoDePieza } from "@/lib/escena"
import styles from "./Pieza.module.css"

type Props = {
	tipo: TipoDePieza
	cortes: number[]
	prendida?: boolean
	resaltada?: number
	// Dónde va la pieza a lo ancho, de 0 a 1.
	centro?: number
	// La foto, que se ve desde el primer momento.
	children: ReactNode
	className?: string
}

let modulo: typeof import("@/lib/escena") | null = null

const cargar = async () => {
	modulo ??= await import("@/lib/escena")
	return modulo
}

// Arranca apenas llega este archivo, sin esperar a que la página termine de activarse.
if (typeof window !== "undefined") cargar().catch(() => {})

const Pieza = ({ tipo, cortes, prendida = false, resaltada = -1, centro = 0.5, children, className = "" }: Props) => {
	let hueco = useRef<HTMLDivElement>(null)
	let escena = useRef<Escena>(null)
	let ponerAlDia = useEffectEvent((yaMismo: boolean) => escena.current?.poner({ cortes, prendida, yaMismo }))

	// En layout y no después: así la pieza ya está en la foto que toma el navegador para la transición.
	useLayoutEffect(() => {
		let marco = hueco.current!
		let montada = true

		let montar = (lista: Escena) => {
			if (!montada) return
			escena.current = lista
			marco.append(lista.canvas)
			lista.medir(marco.clientWidth, marco.clientHeight, centro)
			ponerAlDia(true)
			marco.dataset.lista = "true"
		}

		let preparar = async () => {
			try {
				let lista = (await cargar()).pedirEscena(tipo)
				await lista.preparacion
				montar(lista)
			} catch {
				// Sin WebGL, o si no llegó el archivo, queda la foto.
			}
		}

		// Si ya se usó en esta visita va directo, sin pasar por la foto.
		let lista = modulo?.pedirSiEstaLista(tipo)
		if (lista) montar(lista)
		else preparar()

		let observador = new ResizeObserver(() => escena.current?.medir(marco.clientWidth, marco.clientHeight, centro))
		observador.observe(marco)

		return () => {
			montada = false
			observador.disconnect()
			escena.current?.canvas.remove()
			escena.current = null
			delete marco.dataset.lista
		}
	}, [tipo, centro])

	let clave = cortes.join()
	useEffect(() => { ponerAlDia(false) }, [clave, prendida])
	useEffect(() => { escena.current?.resaltar(resaltada) }, [resaltada])

	return (
		<div ref={hueco} className={`${styles.pieza} ${className}`} style={{ "--centro": centro } as CSSProperties}>
			{children}
		</div>
	)
}

export default Pieza
