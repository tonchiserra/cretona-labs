import type { ReactNode } from "react"
import BotonSalir from "@/components/BotonSalir"
import Cabecera from "@/components/Cabecera"
import styles from "./layout.module.css"

const AppLayout = ({ children }: { children: ReactNode }) => (
	<div className={styles.app}>
		<Cabecera />
		{children}
		<footer className={styles.pie}>
			<BotonSalir />
		</footer>
	</div>
)

export default AppLayout
