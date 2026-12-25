import Link from "next/link"
import type { ReactNode } from "react"
import Logo from "@/components/Logo"
import styles from "./Pie.module.css"

const Pie = ({ children }: { children: ReactNode }) => (
	<footer className={styles.pie}>
		<Logo className={styles.logo} />
		<nav className={styles.links} aria-label="Pie de página">
			<Link href="/#productos">Productos</Link>
			<Link href="/#como">Cómo se pide</Link>
			{children}
		</nav>
	</footer>
)

export default Pie
