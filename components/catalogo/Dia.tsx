"use client"

import { useEffect, useRef } from "react"
import styles from "./Dia.module.css"

// Los cuadros están en public/portada. Es una sola escena, sacada a distintas horas.
const SERIES = {
	ancho: { cuadros: 36, ancho: 1600, alto: 900 },
	angosto: { cuadros: 30, ancho: 720, alto: 1280 }
}

const DE_A_VARIOS = 4
// Desde acá el fondo es oscuro y los textos cambian de color.
const ANOCHECE = 0.58

// Primero las puntas y después los del medio: con pocos cuadros bajados ya se puede ver el día entero.
const enOrden = (cuantos: number): number[] => {
	let orden = [0, cuantos - 1]
	for (let paso = Math.ceil(cuantos / 2); paso >= 1; paso = paso === 1 ? 0 : Math.ceil(paso / 2)) {
		for (let i = 0; i < cuantos; i += paso) if (!orden.includes(i)) orden.push(i)
	}
	return orden
}

const Dia = () => {
	let ref = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		let lienzo = ref.current
		let seccion = lienzo?.closest<HTMLElement>("[data-portada]")
		let pincel = lienzo?.getContext("2d")
		if (!lienzo || !seccion || !pincel || matchMedia("(prefers-reduced-motion: reduce)").matches) return

		let vertical = matchMedia("(orientation: portrait)")
		let imagenes: HTMLImageElement[] = []
		let hora = 0
		let pedido = 0
		let vivo = true
		let tanda = 0

		let dibujar = () => {
			let ultimo = SERIES[vertical.matches ? "angosto" : "ancho"].cuadros - 1
			let lugar = hora * ultimo
			let antes = Math.floor(lugar)
			while (antes >= 0 && !imagenes[antes]) antes--
			let despues = Math.ceil(lugar)
			while (despues <= ultimo && !imagenes[despues]) despues++
			let [desde, hasta] = [imagenes[antes], imagenes[despues]]
			// Al principio se ve la tapa, que tiene más definición.
			lienzo.style.opacity = hora > 0.002 && (desde || hasta) ? "1" : "0"
			if (!desde && !hasta) return

			pincel.globalAlpha = 1
			pincel.drawImage(desde ?? hasta, 0, 0, lienzo.width, lienzo.height)
			if (!desde || !hasta || antes === despues) return
			pincel.globalAlpha = (lugar - antes) / (despues - antes)
			pincel.drawImage(hasta, 0, 0, lienzo.width, lienzo.height)
		}

		let objetivo = () => {
			// Sin el último cuadro no puede anochecer: quedarían textos blancos sobre una pared clara.
			if (!imagenes[SERIES[vertical.matches ? "angosto" : "ancho"].cuadros - 1]) return 0
			let { top, height } = seccion.getBoundingClientRect()
			return Math.min(1, Math.max(0, -top / Math.max(1, height - innerHeight)))
		}

		let poner = (nueva: number) => {
			hora = nueva
			seccion.style.setProperty("--hora", hora.toFixed(4))
			let fondo = hora > ANOCHECE ? "noche" : "muro"
			if (seccion.dataset.fondo !== fondo) seccion.dataset.fondo = fondo
			dibujar()
		}

		// Va atrás del scroll con un poco de inercia, para que la rueda del mouse no haga saltar el sol.
		let andar = () => {
			let falta = objetivo() - hora
			let llego = Math.abs(falta) < 0.0015
			poner(llego ? hora + falta : hora + falta * 0.16)
			pedido = llego ? 0 : requestAnimationFrame(andar)
		}

		let avisar = () => {
			pedido ||= requestAnimationFrame(andar)
		}

		let bajar = async () => {
			let esta = ++tanda
			let serie = vertical.matches ? "angosto" : "ancho"
			let { cuadros, ancho, alto } = SERIES[serie as keyof typeof SERIES]
			imagenes = []
			lienzo.width = ancho
			lienzo.height = alto

			let cola = enOrden(cuadros)
			let traer = async () => {
				for (let i = cola.shift(); i !== undefined; i = cola.shift()) {
					let imagen = new Image()
					imagen.src = `/portada/${serie}/${String(i).padStart(2, "0")}.webp`
					await imagen.decode().catch(() => null)
					if (!vivo || esta !== tanda) return
					if (!imagen.naturalWidth) continue
					imagenes[i] = imagen
					if (i === cuadros - 1) avisar()
					if (hora > 0) dibujar()
				}
			}
			await Promise.all(Array.from({ length: DE_A_VARIOS }, traer))
		}

		// Los cuadros esperan a que termine de cargar lo que se ve primero.
		let empezar = () => { bajar() }
		if (document.readyState === "complete") empezar()
		else addEventListener("load", empezar, { once: true })

		addEventListener("scroll", avisar, { passive: true })
		addEventListener("resize", avisar)
		vertical.addEventListener("change", empezar)

		return () => {
			vivo = false
			cancelAnimationFrame(pedido)
			removeEventListener("load", empezar)
			removeEventListener("scroll", avisar)
			removeEventListener("resize", avisar)
			vertical.removeEventListener("change", empezar)
		}
	}, [])

	return (
		<div className={styles.dia}>
			<picture>
				<source media="(orientation: portrait)" srcSet="/portada/angosto-tapa.webp" width={1080} height={1920} />
				<img
					src="/portada/ancho-tapa.webp"
					alt="Una lámpara con forma de hongo, un soporte naranja con una tablet apoyada, dos floreros y una planta de hojas azules, al sol de la mañana"
					width={2400}
					height={1350}
					fetchPriority="high"
				/>
			</picture>
			<canvas ref={ref} aria-hidden="true" />
		</div>
	)
}

export default Dia
