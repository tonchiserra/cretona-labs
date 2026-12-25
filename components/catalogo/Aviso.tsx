import type { ReactNode } from "react"
import styles from "./Aviso.module.css"

type Props = { titulo: string, texto: string, children: ReactNode }

// Una página que solo tiene algo para decir: no existe, o falló.
const Aviso = ({ titulo, texto, children }: Props) => (
	<main className={styles.aviso}>
		<h1>{titulo}</h1>
		<p>{texto}</p>
		{children}
	</main>
)

export default Aviso
