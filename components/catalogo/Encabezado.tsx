"use client"

import Link from "next/link"
import { useEffect, useRef, type ReactNode } from "react"
import Logo from "@/components/Logo"
import styles from "./Encabezado.module.css"

// Cuántos píxeles se tiene que haber ido.
const IRSE = 24

// Va transparente arriba de una foto o de una escena, que se marcan con data-fondo, y blanco sobre el resto. También
// se pone blanco cuando la foto se empieza a ir, para que sus textos no se le encimen.
const Encabezado = ({ children }: { children: ReactNode }) => {
	let ref = useRef<HTMLElement>(null)

	useEffect(() => {
		let header = ref.current
		if (!header) return
		let pedido = 0

		let pintar = () => {
			pedido = 0
			let medio = header.offsetHeight / 2
			// Las de una pantalla escondida miden cero y no cuentan.
			let abajo = [...document.querySelectorAll<HTMLElement>("[data-fondo]")].findLast(seccion => {
				let { top, bottom } = seccion.getBoundingClientRect()
				return top <= medio && bottom >= innerHeight - IRSE
			})
			header.dataset.sobre = !abajo ? "papel" : abajo.dataset.fondo === "noche" ? "oscuro" : "claro"
		}

		let avisar = () => {
			pedido ||= requestAnimationFrame(pintar)
		}

		// Cubre lo que cambia sin scroll: pasar de página y que se haga de noche en la portada.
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
		<header ref={ref} className={styles.encabezado} data-sobre="claro" style={{ viewTransitionName: "cabecera" }}>
			<Link href="/" className={styles.inicio}><Logo className={styles.logo} /></Link>
			<nav className={styles.nav} aria-label="Principal">
				<Link href="/#productos">Productos</Link>
				<Link href="/#como" className={styles.aparte}>Cómo se pide</Link>
				{children}
			</nav>
		</header>
	)
}

export default Encabezado
