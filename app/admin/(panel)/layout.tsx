import type { Metadata } from "next"
import type { ReactNode } from "react"
import BotonSalir from "@/components/BotonSalir"
import Cabecera from "@/components/Cabecera"
import styles from "./layout.module.css"

export const metadata: Metadata = {
	description: "El balance y el cotizador de Cretona Labs.",
	robots: { index: false, follow: false }
}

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
