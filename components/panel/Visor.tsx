"use client"

import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import type { Color } from "@/lib/catalogo/colores"
import type { EscenaDeProducto, ParteEnEscena } from "@/lib/tres/producto"
import styles from "./Visor.module.css"

type Props = {
	// Tiene que ser el mismo array mientras no cambie la pieza: con uno nuevo, se arma de nuevo.
	partes: ParteEnEscena[]
	colores: Color[]
	fondo: Color
	// Lo que se dice mientras no hay pieza para mostrar.
	espera: string
	titulo: ReactNode
	pie: ReactNode
}

// Cuántos píxeles de arrastre equivale cada toque de flecha.
const PASO = 9
// Mientras escribís una altura no hace falta rearmar la pieza con cada tecla.
const RESPIRO = 220
const SIN_3D = "Este navegador no pudo mostrar el 3D. Probá con Chrome y la aceleración gráfica prendida."

const Visor = ({ partes, colores, fondo, espera, titulo, pie }: Props) => {
	let marco = useRef<HTMLDivElement>(null)
	let escena = useRef<EscenaDeProducto>(null)
	let arrastre = useRef<number>(null)
	let [mostrada, setMostrada] = useState<"vacio" | "lista" | "sin-3d">("vacio")
	let estado = partes.length === 0 ? "vacio" : mostrada
	let [plegado, setPlegado] = useState(false)

	let acomodar = useEffectEvent((nueva: EscenaDeProducto) => {
		// Un poco más chica y más abajo que en la foto, para dejarle lugar al nombre.
		nueva.poner({ y: -0.045, escala: 0.8 }, true)
		nueva.colorear(colores, true)
		nueva.medir(marco.current!.clientWidth, marco.current!.clientHeight)
	})

	useEffect(() => {
		let vigente = true
		let soltar = () => {
			escena.current?.destruir()
			escena.current = null
		}
		if (partes.length === 0) {
			soltar()
			return
		}
		let reloj = setTimeout(async () => {
			let nueva: EscenaDeProducto | null = null
			try {
				let { crearEscenaDeProducto } = await import("./motor")
				if (!vigente) return
				nueva = crearEscenaDeProducto(partes)
				await nueva.preparacion
			} catch {
				if (vigente) setMostrada("sin-3d")
				return
			}
			if (!vigente) return nueva.destruir()
			// La anterior queda a la vista hasta que esta está lista.
			marco.current!.append(nueva.canvas)
			soltar()
			escena.current = nueva
			acomodar(nueva)
			setMostrada("lista")
		}, escena.current ? RESPIRO : 0)
		return () => {
			vigente = false
			clearTimeout(reloj)
		}
	}, [partes])

	useEffect(() => () => {
		escena.current?.destruir()
		escena.current = null
	}, [])

	let combinacion = colores.join()
	useEffect(() => { escena.current?.colorear(combinacion.split(",") as Color[]) }, [combinacion])

	useEffect(() => {
		let observador = new ResizeObserver(([{ contentRect: { width, height } }]) => escena.current?.medir(width, height))
		observador.observe(marco.current!)
		return () => observador.disconnect()
	}, [])

	let conFlechas = (evento: KeyboardEvent) => {
		let hacia = { ArrowLeft: -1, ArrowRight: 1 }[evento.key]
		if (!hacia) return
		evento.preventDefault()
		escena.current?.empujar(hacia * PASO)
	}

	let mover = ({ clientX }: PointerEvent) => {
		if (arrastre.current === null) return
		escena.current?.empujar(clientX - arrastre.current)
		arrastre.current = clientX
	}

	return (
		<section className={styles.visor} data-fondo={fondo} data-plegado={plegado} aria-label="Cómo va quedando">
			<div className={styles.titulo}>{titulo}</div>
			<div
				ref={marco}
				className={styles.marco}
				data-estado={estado}
				role={estado === "lista" ? "group" : undefined}
				aria-label={estado === "lista" ? "La pieza en 3D. Girala con las flechas izquierda y derecha." : undefined}
				tabIndex={estado === "lista" ? 0 : undefined}
				onKeyDown={conFlechas}
				onPointerDown={evento => {
					arrastre.current = evento.clientX
					evento.currentTarget.setPointerCapture(evento.pointerId)
				}}
				onPointerMove={mover}
				onPointerUp={() => { arrastre.current = null }}
				onPointerCancel={() => { arrastre.current = null }}
			>
				{estado !== "lista" && <p className={styles.espera}>{estado === "sin-3d" ? SIN_3D : espera}</p>}
			</div>
			<div className={styles.pie}>{pie}</div>
			<button type="button" className={styles.plegar} aria-expanded={!plegado} onClick={() => setPlegado(previo => !previo)}>
				{plegado ? "Ver la pieza" : "Plegar"}
			</button>
		</section>
	)
}

export default Visor
