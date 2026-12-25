"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { useAnunciarPedido } from "@/components/catalogo/Pedido"
import type { Color } from "@/lib/catalogo/colores"
import { fondosDeEscenas } from "@/lib/catalogo/fondos"
import { armarGuion, estadoEn, momentoEn, type IdDeEscena, type Momento, type Pantalla, type Tramo } from "@/lib/catalogo/guion"
import type { Producto } from "@/lib/catalogo/tipos"
import { mensajeDePedido } from "@/lib/catalogo/whatsapp"
import type { EscenaDeProducto } from "@/lib/tres/producto"
import { colorDePunta } from "./colorAparte"
import { ProductoEnEscena, type Contexto, type Oyente } from "./contexto"
import Marcas from "./Marcas"
import styles from "./Escenario.module.css"

type Props = {
	producto: Pick<Producto, "nombre" | "slug" | "partes" | "medidas" | "combinaciones">
	// La dirección pública, para el mensaje de WhatsApp.
	url: string
	children: ReactNode
}

const VUELTA = Math.PI * 2
const APAISADA = "(min-aspect-ratio: 1/1)"
const QUIETA = "(prefers-reduced-motion: reduce)"

const useMedia = (consulta: string) => useSyncExternalStore(
	avisar => {
		let media = matchMedia(consulta)
		media.addEventListener("change", avisar)
		return () => media.removeEventListener("change", avisar)
	},
	() => matchMedia(consulta).matches,
	() => false
)

// Se prueba antes de bajar Three.js y los modelos: si no hay, no hacen falta.
const hayWebgl = () => {
	let prueba = document.createElement("canvas").getContext("webgl2")
	prueba?.getExtension("WEBGL_lose_context")?.loseContext()
	return prueba !== null
}

// La foto que viaja desde la grilla no se puede cambiar por el 3D a mitad de camino.
const terminarTransicion = () => Promise.allSettled(
	document.documentElement.getAnimations({ subtree: true })
		.filter(({ effect }) => effect instanceof KeyframeEffect && effect.pseudoElement?.startsWith("::view-transition"))
		.map(({ finished }) => finished)
)

// Cuánto le puede faltar a una escena para llegar, o cuánto puede haberse ido, para que se lea su texto. Va en
// pantallas. En la angosta espera a estar en su lugar, porque para llegar tiene que cruzar por adelante de la
// pieza; y en las dos se va antes de meterse abajo del header.
const LEGIBLE = { angosta: { llega: 0.1, sale: 0.05 }, ancha: { llega: 0.4, sale: 0.2 } }

const marcarTextos = (secciones: HTMLElement[], tramos: Tramo[], scroll: number, { alto, angosta }: Pantalla) => {
	let { llega, sale } = LEGIBLE[angosta ? "angosta" : "ancha"]
	secciones.forEach((seccion, i) => {
		let falta = (tramos[i].desde - scroll) / alto
		let pasada = (scroll - tramos[i].hasta) / alto
		// El del cierre no se borra al salir: se va para arriba junto con la pieza, y el botón para pedir se ve más.
		let seQueda = i === secciones.length - 1
		seccion.toggleAttribute("data-texto", falta < llega && (seQueda || pasada < sale))
		// De cerca la pieza ocupa todo: el texto se apoya en una tapa del color del fondo. Está solo mientras la
		// escena no se mueve, así no pasa por adelante de la pieza al entrar ni al irse.
		seccion.toggleAttribute("data-quieta", falta < 0.02 && pasada < 0.02)
		seccion.toggleAttribute("data-llego", falta < 0.02)
	})
}

// En qué parte de su escena se ven las líneas y los números que siguen a la pieza.
const CUANDO: Partial<Record<string, [number, number]>> = { impresion: [0.04, 0.9], partes: [0.24, 0.78], medidas: [0, 1] }

const marcarLineas = (marcas: HTMLElement[], id: IdDeEscena, { avance, salida }: Momento) => {
	marcas.forEach(marca => {
		let [desde, hasta] = CUANDO[marca.dataset.de!] ?? [0, 0]
		marca.toggleAttribute("data-activa", marca.dataset.de === id && salida < 0.06 && avance >= desde && avance <= hasta)
	})
}

// Todo lo que se mueve: el canvas fijo detrás de las escenas, atado al scroll, y la combinación elegida.
// Hasta que carga el 3D, o si no puede, cada escena muestra su foto.
const Escenario = ({ producto, url, children }: Props) => {
	let { nombre, slug, partes, medidas, combinaciones } = producto
	let raiz = useRef<HTMLDivElement>(null)
	let lienzo = useRef<HTMLDivElement>(null)
	let vara = useRef<HTMLDivElement>(null)
	let pieza = useRef<EscenaDeProducto>(null)
	let festejar = useRef<() => void>(null)
	let oyentes = useRef(new Set<Oyente>())
	let [elegida, elegir] = useState(0)
	let [modo, ponerModo] = useState<"foto" | "viva" | "fija">("foto")
	let quieta = useMedia(QUIETA)

	let datos = useMemo(() => ({ partes: partes.length, conMedidas: medidas !== null, conColores: combinaciones.length > 0 }), [partes, medidas, combinaciones])
	let guion = useMemo(() => armarGuion(datos), [datos])
	let colores = combinaciones[elegida]?.colores
	let fondos = useMemo(() => fondosDeEscenas(
		{ colores: colores ?? [], superficies: partes.map(({ superficie }) => superficie), slug },
		guion.length,
		[0, guion.findIndex(({ id }) => id === "colores")]
	), [colores, partes, slug, guion])

	let mensaje = mensajeDePedido({ nombre, combinacion: combinaciones.length > 1 ? combinaciones[elegida].nombre : undefined, url })
	useAnunciarPedido(mensaje)

	let ultimosColores = useRef(colores)
	useEffect(() => {
		if (ultimosColores.current === colores) return
		ultimosColores.current = colores
		if (!colores) return
		pieza.current?.colorear(colores)
		festejar.current?.()
	}, [colores])

	let punta = useRef<Color>("berenjena")
	useEffect(() => {
		let fondo = fondos[guion.findIndex(({ id }) => id === "impresion")]
		punta.current = colorDePunta(fondo, colores ?? [])
	}, [fondos, guion, colores])

	useEffect(() => {
		// Se pregunta de nuevo: al activarse la página, el primer valor es el que mandó el servidor.
		if (quieta || matchMedia(QUIETA).matches) return
		let marco = raiz.current!
		let hueco = lienzo.current!
		// Se guarda acá: al salir de la página, React suelta las referencias un instante antes de que esto se apague.
		let regla = vara.current!
		let secciones = [...marco.querySelectorAll<HTMLElement>("[data-escena]")]
		let marcas = [...marco.querySelectorAll<HTMLElement>("[data-de]")]
		let apaisada = matchMedia(APAISADA)
		let montada = true
		let armada: EscenaDeProducto | null = null
		// La misma, pero recién cuando ya se puede mostrar.
		let escena: EscenaDeProducto | null = null
		let guionVivo = armarGuion(datos)
		let tramos: Tramo[] = []
		let pantalla: Pantalla = { ancho: 1, alto: 1, lienzo: 1, angosta: false }
		let arranque = 0
		// Lo que falta de la vuelta que está dando sola, en radianes.
		let resto = 0
		let vuelta = 0
		// El mouse la inclina apenas, de -1 a 1.
		let mouse = { x: 0, y: 0 }
		let ultima = -1

		let medir = () => {
			pantalla = { ancho: hueco.clientWidth, alto: regla.offsetHeight, lienzo: hueco.clientHeight, angosta: !apaisada.matches }
			arranque = marco.getBoundingClientRect().top + scrollY
			tramos = secciones.map(({ offsetTop, offsetHeight }) => ({ desde: offsetTop, hasta: offsetTop + Math.max(0, offsetHeight - pantalla.alto) }))
		}

		let acomodar = (yaMismo = false) => {
			let momento = momentoEn(scrollY - arranque, tramos)
			let { id } = guionVivo[momento.escena]
			marcarTextos(secciones, tramos, scrollY - arranque, pantalla)
			marcarLineas(marcas, id, momento)
			if (!escena) return

			let estado = estadoEn(guionVivo, momento, pantalla)
			// Para medirla tiene que estar de frente; de cerca, el mouse la movería de más.
			let suelta = id === "medidas" || momento.salida > 0 ? 0 : 1 - estado.acercamiento
			estado.giro += resto + mouse.x * 0.16 * suelta
			estado.altura += mouse.y * 0.05 * suelta
			if (momento.escena !== ultima || momento.salida > 0.04) escena.soltarGiro()
			ultima = momento.escena
			let imprime = id === "impresion" && momento.salida === 0 && momento.avance > 0.03 && momento.avance < 0.9
			escena.imprimir(imprime ? punta.current : null)
			escena.poner(estado, yaMismo)
		}

		// Una vuelta entera que termina justo donde empezó. La da al entrar y cada vez que cambia de color.
		let darVuelta = (duracion: number, demora = 0) => {
			cancelAnimationFrame(vuelta)
			let inicio = performance.now() + demora
			let desde = resto - VUELTA
			// Una vuelta atrás se ve igual: por eso arranca sin que se note.
			if (escena) escena.poner({ ...escena.ver(), giro: escena.ver().giro - VUELTA }, true)
			resto = desde
			let girar = (ahora: number) => {
				let falta = 1 - Math.min(1, Math.max(0, (ahora - inicio) / duracion))
				resto = desde * falta ** 4
				acomodar()
				vuelta = falta > 0 ? requestAnimationFrame(girar) : 0
			}
			vuelta = requestAnimationFrame(girar)
		}

		let alMoverMouse = ({ pointerType, clientX, clientY, buttons }: PointerEvent) => {
			if (pointerType !== "mouse" || buttons > 0) return
			mouse = { x: (clientX / innerWidth) * 2 - 1, y: (clientY / innerHeight) * 2 - 1 }
			acomodar()
		}
		let alScrollear = () => acomodar()

		let rendirse = () => {
			if (!montada) return
			// Sin 3D las escenas son más cortas: se queda en la que estabas.
			let cual = momentoEn(scrollY - arranque, tramos).escena
			ponerModo("fija")
			if (cual > 0) requestAnimationFrame(() => secciones[cual].scrollIntoView({ behavior: "instant" }))
		}

		let preparar = async () => {
			if (partes.length === 0 || !hayWebgl()) return rendirse()
			try {
				// Los modelos arrancan a bajar junto con Three.js, y no después.
				partes.forEach(({ modelo }) => { fetch(modelo).catch(() => {}) })
				let { cargarModelo, crearEscenaDeProducto } = await import("@/lib/tres/producto")
				let geometrias = await Promise.all(partes.map(({ modelo }) => cargarModelo(modelo)))
				if (!montada) return
				let lista = crearEscenaDeProducto(partes.map((parte, i) => ({ ...parte, geometria: geometrias[i] })))
				armada = lista
				await lista.preparacion
				await terminarTransicion()
				if (!montada) return

				escena = lista
				pieza.current = lista
				guionVivo = armarGuion({ ...datos, foco: lista.panza })
				hueco.append(lista.canvas)
				lista.canvas.addEventListener("webglcontextlost", rendirse)
				lista.cuandoDibuje(() => oyentes.current.forEach(avisar => avisar(lista)))
				if (ultimosColores.current) lista.colorear(ultimosColores.current, true)
				medir()
				lista.medir(pantalla.ancho, pantalla.lienzo)
				let arriba = momentoEn(scrollY - arranque, tramos)
				acomodar(true)
				if (arriba.escena === 0 && arriba.salida < 0.3) darVuelta(1900, 180)
				festejar.current = () => darVuelta(1100)
				ponerModo("viva")
				addEventListener("pointermove", alMoverMouse, { passive: true })
			} catch {
				rendirse()
			}
		}

		medir()
		acomodar()
		preparar()

		let observador = new ResizeObserver(() => {
			let antes = pantalla
			medir()
			if (escena && (antes.ancho !== pantalla.ancho || antes.lienzo !== pantalla.lienzo)) escena.medir(pantalla.ancho, pantalla.lienzo)
			acomodar(resto === 0)
		})
		observador.observe(marco)
		observador.observe(hueco)
		addEventListener("scroll", alScrollear, { passive: true })

		return () => {
			montada = false
			observador.disconnect()
			cancelAnimationFrame(vuelta)
			removeEventListener("scroll", alScrollear)
			removeEventListener("pointermove", alMoverMouse)
			armada?.canvas.removeEventListener("webglcontextlost", rendirse)
			armada?.destruir()
			pieza.current = null
			festejar.current = null
			ponerModo("foto")
		}
	}, [quieta, partes, datos])

	let girar = useCallback((cuanto: number) => pieza.current?.empujar(cuanto), [])
	let escuchar = useCallback((oyente: Oyente) => {
		oyentes.current.add(oyente)
		if (pieza.current) oyente(pieza.current)
		return () => { oyentes.current.delete(oyente) }
	}, [])
	let contexto = useMemo<Contexto>(
		() => ({ nombre, slug, combinaciones, elegida, elegir, mensaje, guion, fondos, girar, escuchar }),
		[nombre, slug, combinaciones, elegida, mensaje, guion, fondos, girar, escuchar]
	)

	return (
		<ProductoEnEscena value={contexto}>
			<div ref={raiz} className={styles.recorrido} data-fondo={fondos[0]} data-modo={modo}>
				<div ref={vara} className={styles.vara} />
				<div className={styles.pista} aria-hidden="true">
					<div className={styles.escenario}>
						<Marcas partes={partes} medidas={medidas}>
							<div ref={lienzo} className={styles.lienzo} />
						</Marcas>
					</div>
				</div>
				{children}
			</div>
		</ProductoEnEscena>
	)
}

export default Escenario
