"use client"

import { useRef, type ReactNode } from "react"
import type { Medidas, Parte } from "@/lib/catalogo/tipos"
import { useAlDibujar, useProductoEnEscena } from "./contexto"
import { centimetros } from "./textos"
import styles from "./Marcas.module.css"

type Props = {
	partes: Parte[]
	medidas: Medidas | null
	// El canvas: las líneas y los nombres le pasan por adelante.
	children: ReactNode
}

// Cuánto se separan las líneas de la pieza, en px.
const AIRE = 22
const LADOS = [-1, 1]

const poner = (linea: SVGLineElement | null, x1: number, y1: number, x2: number, y2: number) => {
	if (!linea) return
	Object.entries({ x1, y1, x2, y2 }).forEach(([nombre, valor]) => linea.setAttribute(nombre, valor.toFixed(1)))
}

const correr = (elemento: HTMLElement | SVGElement | null, x: number, y: number) => {
	if (!elemento) return
	elemento.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
	elemento.style.setProperty("--x", `${x.toFixed(1)}px`)
}

type Punto = { x: number, y: number }

// Una línea del piso, con el número abajo y para afuera: a la izquierda o a la derecha de la esquina de adelante.
const alPiso = (linea: SVGLineElement | null, numero: HTMLElement | null, desde: Punto, hasta: Punto, esquina: number) => {
	poner(linea, desde.x, desde.y, hasta.x, hasta.y)
	let medio = { x: (desde.x + hasta.x) / 2, y: (desde.y + hasta.y) / 2 }
	let lado = medio.x < esquina ? -1 : 1
	correr(numero, medio.x + lado * 6, medio.y + 8)
	numero?.style.setProperty("--lado", String(lado))
}

// Las líneas y los números que siguen a la pieza. Es todo dibujo: los mismos datos están en el texto de cada escena.
const Marcas = ({ partes, medidas, children }: Props) => {
	let { guion } = useProductoEnEscena()
	let alto = useRef<SVGLineElement>(null)
	let ancho = useRef<SVGLineElement>(null)
	let fondo = useRef<SVGLineElement>(null)
	let numeroDeAlto = useRef<HTMLParagraphElement>(null)
	let numeroDeAncho = useRef<HTMLParagraphElement>(null)
	let numeroDeFondo = useRef<HTMLParagraphElement>(null)
	let lineas = useRef<(SVGLineElement | null)[]>([])
	let nombres = useRef<(HTMLParagraphElement | null)[]>([])

	let ladoDePartes = guion.find(({ id }) => id === "partes")?.lado

	useAlDibujar(pieza => {
		if (!medidas) return
		let { ancho: a, alto: h, profundo: p } = pieza.medidas
		let { separacion } = pieza.ver()

		// Las cuatro esquinas de la base. En la que está más cerca se juntan los dos lados que quedan a la vista.
		let esquinas = LADOS.flatMap(ladoX => LADOS.map(ladoZ => ({ ladoX, ladoZ, ...pieza.proyectar((ladoX * a) / 2, 0, (ladoZ * p) / 2) })))
		let frente = esquinas.reduce((una, otra) => otra.cerca > una.cerca ? otra : una)
		let costado = esquinas.reduce((una, otra) => otra.x < una.x ? otra : una)
		let punta = pieza.proyectar((costado.ladoX * a) / 2, h, (costado.ladoZ * p) / 2)
		// El aire de las del piso va en mm: así se alejan con la misma perspectiva que la pieza.
		let aire = (AIRE * h) / Math.max(1, costado.y - punta.y)
		poner(alto.current, costado.x - AIRE, costado.y, costado.x - AIRE, punta.y)
		correr(numeroDeAlto.current, costado.x - AIRE, punta.y)
		numeroDeAlto.current?.style.setProperty("--largo", `${(costado.y - punta.y).toFixed(1)}px`)

		let delante = frente.ladoZ * (p / 2 + aire)
		let alLado = frente.ladoX * (a / 2 + aire)
		alPiso(ancho.current, numeroDeAncho.current, pieza.proyectar(-a / 2, 0, delante), pieza.proyectar(a / 2, 0, delante), frente.x)
		alPiso(fondo.current, numeroDeFondo.current, pieza.proyectar(alLado, 0, -p / 2), pieza.proyectar(alLado, 0, p / 2), frente.x)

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

	return (
		<>
			{children}
			{medidas && (
				<div className={styles.grupo} data-de="medidas">
					<svg className={styles.lineas}>
						<line ref={alto} pathLength={1} />
						<line ref={ancho} pathLength={1} />
						<line ref={fondo} pathLength={1} />
					</svg>
					<p ref={numeroDeAlto} className={styles.alto}><b>{centimetros(medidas.alto)}</b></p>
					<p ref={numeroDeAncho} className={styles.piso}><b>{centimetros(medidas.ancho)}</b></p>
					<p ref={numeroDeFondo} className={styles.piso}><b>{centimetros(medidas.profundo)}</b></p>
				</div>
			)}
			{partes.length > 1 && (
				<div className={styles.grupo} data-de="partes">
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
