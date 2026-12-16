import { ViewTransition, type ReactNode } from "react"
import Explosion from "./Explosion"
import styles from "./Bloque.module.css"

type Props = {
	children: ReactNode
	className?: string
	noche?: boolean
}

// La vidriera: lleva el número que importa y la pieza que lo cuenta. Hay una sola por pantalla,
// y al compartir nombre viaja de una a otra.
const Bloque = ({ children, className = "", noche }: Props) => (
	<ViewTransition name="bloque" share="bloque" default="none">
		<section className={`${styles.bloque} ${className}`} data-noche={noche}>{children}</section>
	</ViewTransition>
)

// El lugar de la pieza, con la explosión de cómic atrás.
export const Escenario = ({ children, className = "", prendida }: { children: ReactNode, className?: string, prendida?: boolean }) => (
	<div className={`${styles.escenario} ${className}`} data-prendida={prendida}>
		<Explosion className={styles.explosion} />
		{children}
	</div>
)

export default Bloque
