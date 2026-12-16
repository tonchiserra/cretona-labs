import type { CSSProperties, ReactNode } from "react"
import styles from "./Cifra.module.css"

type Props = {
	valor: string
	children: ReactNode
	viva?: boolean
	className?: string
}

// El dúo del manual: la extra bold manda y la itálica acompaña abajo.
// El largo del texto ajusta el tamaño para que el número llene el bloque sin cortarse.
const Cifra = ({ valor, children, viva, className }: Props) => (
	<div className={className} aria-live={viva ? "polite" : undefined} aria-atomic={viva}>
		<p className={styles.cifra} style={{ "--largo": valor.length } as CSSProperties}>{valor}</p>
		<p className={styles.acento}>{children}</p>
	</div>
)

export default Cifra
