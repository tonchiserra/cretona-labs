"use client"

import Link from "next/link"
import { useEffect, useRef, type ReactNode } from "react"
import Logo from "@/components/Logo"
import type { Color } from "@/lib/catalogo/colores"
import { textoSobre } from "@/lib/catalogo/fondos"
import styles from "./Encabezado.module.css"

// El header no tiene fondo propio: se escribe en el color que se lea sobre la franja que tenga abajo. Cuando el
// borde entre dos franjas lo cruza, cada mitad va de su color. Las franjas se marcan con data-fondo="petroleo".
const Encabezado = ({ children }: { children: ReactNode }) => {
	let ref = useRef<HTMLElement>(null)

	useEffect(() => {
		let header = ref.current
		if (!header) return
		let pedido = 0

		let pintar = () => {
			pedido = 0
			let alto = header.offsetHeight
			let franjas = [...document.querySelectorAll<HTMLElement>("[data-fondo]")].map(franja => {
				let { top, bottom } = franja.getBoundingClientRect()
				return { color: textoSobre(franja.dataset.fondo as Color), top, bottom }
			})
			// Si hay dos superpuestas se ve la última. Las de una pantalla escondida miden cero y no cuentan.
			let en = (y: number) => franjas.findLast(({ top, bottom }) => top <= y && bottom > y)
			let abajo = en(alto) ?? en(0)
			let arriba = en(0) ?? abajo
			if (!arriba || !abajo) return

			header.style.setProperty("--arriba", `var(--${arriba.color})`)
			header.style.setProperty("--abajo", `var(--${abajo.color})`)
			header.toggleAttribute("data-partido", arriba.color !== abajo.color)
			// Doce píxeles antes, que es más o menos la mitad de los dientes.
			header.style.setProperty("--borde", `${abajo.top - 12}px`)
		}

		let avisar = () => {
			pedido ||= requestAnimationFrame(pintar)
		}

		// Cubre lo que cambia sin scroll: pasar de página y elegir otra combinación en un producto.
		let cambios = new MutationObserver(avisar)
		cambios.observe(document.body, { subtree: true, childList: true, attributeFilter: ["data-fondo"] })
		addEventListener("scroll", avisar, { passive: true })
		addEventListener("resize", avisar)
		pintar()

		return () => {
			cancelAnimationFrame(pedido)
			cambios.disconnect()
			removeEventListener("scroll", avisar)
			removeEventListener("resize", avisar)
		}
	}, [])

	return (
		// El nombre va acá y no en el CSS Module, que se lo cambiaría y la animación no lo encontraría.
		<header ref={ref} className={styles.encabezado} style={{ viewTransitionName: "cabecera" }}>
			<Link href="/" className={styles.inicio}>
				<span className={styles.arriba}><Logo className={styles.logo} /></span>
				<span className={styles.abajo} aria-hidden="true"><Logo className={styles.logo} /></span>
			</Link>
			<nav className={styles.nav} aria-label="Principal">
				<Link href="/#piezas">Productos</Link>
				{children}
			</nav>
		</header>
	)
}

export default Encabezado
