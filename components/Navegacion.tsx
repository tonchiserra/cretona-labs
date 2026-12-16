"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ViewTransition } from "react"
import styles from "./Cabecera.module.css"

const SECCIONES = [
	{ href: "/", nombre: "Balance", direccion: "a-la-izquierda" },
	{ href: "/cotizador", nombre: "Cotizador", direccion: "a-la-derecha" }
]

const Navegacion = () => {
	let ruta = usePathname()

	return (
		<nav className={styles.nav} aria-label="Secciones">
			{SECCIONES.map(({ href, nombre, direccion }) => (
				<Link
					key={href}
					href={href}
					className={styles.enlace}
					transitionTypes={[direccion]}
					aria-current={ruta === href ? "page" : undefined}
				>
					{nombre}
					{ruta === href && (
						<ViewTransition name="subrayado" share="subrayado" default="none">
							<span className={styles.subrayado} />
						</ViewTransition>
					)}
				</Link>
			))}
		</nav>
	)
}

export default Navegacion
