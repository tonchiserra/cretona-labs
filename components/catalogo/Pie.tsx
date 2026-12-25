import type { ReactNode } from "react"
import Logo from "@/components/Logo"
import Franja from "./Franja"
import styles from "./Pie.module.css"

const Pie = ({ children }: { children: ReactNode }) => (
	<Franja como="footer" fondo="petroleo" corte className={styles.pie}>
		<div className={styles.redes}>{children}</div>
		<Logo className={styles.logo} />
	</Franja>
)

export default Pie
