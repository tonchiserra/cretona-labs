"use client"

import { useRef, type ReactNode } from "react"
import { textoSobre } from "@/lib/catalogo/fondos"
import type { IdDeEscena } from "@/lib/catalogo/guion"
import type { Medidas, Parte } from "@/lib/catalogo/tipos"
import { colorDeLinea } from "./colorAparte"
import { useAlDibujar, useProductoEnEscena } from "./contexto"
import { centimetros, centimetrosFijos } from "./textos"
import styles from "./Marcas.module.css"

type Props = {
	partes: Parte[]
	medidas: Medidas | null
	// El canvas: la línea de impresión le pasa por detrás y el resto, por adelante.
	children: ReactNode
}

// Cuánto se separan las líneas de la pieza, en px.
const AIRE = 22

const poner = (linea: SVGLineElement | null, x1: number, y1: number, x2: number, y2: number) => {
	if (!linea) return
	Object.entries({ x1, y1, x2, y2 }).forEach(([nombre, valor]) => linea.setAttribute(nombre, valor.toFixed(1)))
}

const correr = (elemento: HTMLElement | SVGElement | null, x: number, y: number) => {
	if (elemento) elemento.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
}

// Las líneas y los números que siguen a la pieza. Es todo dibujo: los mismos datos están en el texto de cada escena.
const Marcas = ({ partes, medidas, children }: Props) => {
	let { guion, fondos, combinaciones, elegida } = useProductoEnEscena()
	let regla = useRef<HTMLDivElement>(null)
	let lectura = useRef<HTMLSpanElement>(null)
	let alto = useRef<SVGLineElement>(null)
	let ancho = useRef<SVGLineElement>(null)
	let numeroDeAlto = useRef<HTMLParagraphElement>(null)
	let numeroDeAncho = useRef<HTMLParagraphElement>(null)
	let lineas = useRef<(SVGLineElement | null)[]>([])
	let nombres = useRef<(HTMLParagraphElement | null)[]>([])

	let ladoDePartes = guion.find(({ id }) => id === "partes")?.lado

	useAlDibujar(pieza => {
		if (!medidas) return
		let { ancho: a, alto: h } = pieza.medidas
		let { impresa, separacion } = pieza.ver()

		if (regla.current && lectura.current && impresa > 0 && impresa < 1) {
			correr(regla.current, 0, pieza.proyectar(0, impresa * h).y)
			lectura.current.textContent = centimetrosFijos(impresa * medidas.alto)
		}

		let izquierda = pieza.proyectar(-a / 2, 0)
		let derecha = pieza.proyectar(a / 2, 0)
		let punta = pieza.proyectar(0, h)
		poner(alto.current, izquierda.x - AIRE, izquierda.y, izquierda.x - AIRE, punta.y)
		poner(ancho.current, izquierda.x, izquierda.y + AIRE, derecha.x, izquierda.y + AIRE)
		correr(numeroDeAlto.current, izquierda.x - AIRE, punta.y)
		numeroDeAlto.current?.style.setProperty("--largo", `${(izquierda.y - punta.y).toFixed(1)}px`)
		correr(numeroDeAncho.current, (izquierda.x + derecha.x) / 2, izquierda.y + AIRE + 10)

		if (separacion > 0) {
			let ancho = pieza.canvas.clientWidth
			let apaisada = ancho > pieza.canvas.clientHeight
			// Hasta dónde puede llegar un nombre: el borde de la pantalla, o el texto si está de ese lado.
			let tope = (apaisada && ladoDePartes === "izquierda" ? ancho * 0.52 : ancho) - 12
			let largo = apaisada && ancho > 1200 ? 32 : 16
			partes.forEach((_, i) => {
				let { derecha: borde, y } = pieza.proyectarParte(i)
				poner(lineas.current[i], borde + 10, y, borde + 10 + largo, y)
				correr(nombres.current[i], borde + 18 + largo, y)
				nombres.current[i]?.style.setProperty("max-width", `${Math.max(48, tope - borde - 18 - largo).toFixed(0)}px`)
			})
		}
	})

	let colores = combinaciones[elegida]?.colores ?? []
	let tintaDe = (id: IdDeEscena) => {
		let fondo = fondos[guion.findIndex(escena => escena.id === id)] ?? fondos[0]
		return { "--linea": `var(--${colorDeLinea(fondo, colores)})`, color: `var(--${textoSobre(fondo)})` } as React.CSSProperties
	}

	return (
		<>
			{medidas && (
				<div ref={regla} className={styles.regla} data-de="impresion" style={tintaDe("impresion")}>
					<span ref={lectura} className={styles.lectura} />
				</div>
			)}
			{children}
			{medidas && (
				<div className={styles.grupo} data-de="medidas" style={tintaDe("medidas")}>
					<svg className={styles.lineas}>
						<line ref={alto} pathLength={1} />
						<line ref={ancho} pathLength={1} />
					</svg>
					<p ref={numeroDeAlto} className={styles.alto}><b>{centimetros(medidas.alto)}</b></p>
					<p ref={numeroDeAncho} className={styles.ancho}><b>{centimetros(medidas.ancho)}</b></p>
				</div>
			)}
			{partes.length > 1 && (
				<div className={styles.grupo} data-de="partes" style={tintaDe("partes")}>
					<svg className={styles.lineas}>
						{partes.map((_, i) => <line key={i} ref={linea => { lineas.current[i] = linea }} pathLength={1} />)}
					</svg>
					{partes.map(({ nombre }, i) => (
						<p key={i} ref={parrafo => { nombres.current[i] = parrafo }} className={styles.nombre}><i>{nombre}</i></p>
					))}
				</div>
			)}
		</>
	)
}

export default Marcas
