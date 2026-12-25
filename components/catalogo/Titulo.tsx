import type { ReactNode } from "react"
import styles from "./Titulo.module.css"

type Props = {
	nivel?: "h1" | "h2"
	// El segundo renglón, en DM Serif.
	acento?: string
	className?: string
	id?: string
	children: ReactNode
}

const Titulo = ({ nivel: Nivel = "h2", acento, className = "", id, children }: Props) => (
	<Nivel id={id} className={`${styles.titulo} ${className}`}>
		<span className={styles.renglon}>{children}</span>
		{acento && <> <i className={styles.acento}>{acento}</i></>}
	</Nivel>
)

export default Titulo
