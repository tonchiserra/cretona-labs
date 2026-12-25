"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ViewTransition, type ReactNode } from "react"
import styles from "./Cabecera.module.css"

// De izquierda a derecha, como se ven: la página que entra viene del lado de su link.
const ORDEN = ["/admin", "/admin/cotizador", "/admin/catalogo"]

// La última que coincide, porque "/admin" es el comienzo de todas.
const lugarDe = (ruta: string): number => ORDEN.findLastIndex(href => ruta === href || ruta.startsWith(`${href}/`))

export const Enlace = ({ href, children }: { href: string, children: ReactNode }) => {
	let actual = lugarDe(usePathname())
	let propio = ORDEN.indexOf(href)

	return (
		<Link
			href={href}
			className={styles.enlace}
			transitionTypes={[propio < actual ? "a-la-izquierda" : "a-la-derecha"]}
			aria-current={propio === actual ? "page" : undefined}
		>
			{children}
			{propio === actual && (
				<ViewTransition name="subrayado" share="subrayado" default="none">
					<span className={styles.subrayado} />
				</ViewTransition>
			)}
		</Link>
	)
}

const Navegacion = ({ children }: { children?: ReactNode }) => (
	<nav className={styles.nav} aria-label="Secciones">
		<Enlace href="/admin">Balance</Enlace>
		<Enlace href="/admin/cotizador">Cotizador</Enlace>
		{children}
	</nav>
)

export default Navegacion
