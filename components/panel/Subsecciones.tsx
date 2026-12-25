import Link from "next/link"
import styles from "./Subsecciones.module.css"

const SECCIONES = [
	["Productos", "/admin/catalogo"],
	["Banners", "/admin/catalogo/banners"],
	["Ajustes", "/admin/catalogo/ajustes"]
] as const

type Props = { actual: typeof SECCIONES[number][0] }

const Subsecciones = ({ actual }: Props) => (
	<nav className={styles.nav} aria-label="Catálogo">
		{SECCIONES.map(([nombre, href]) => (
			<Link key={href} href={href} aria-current={nombre === actual ? "page" : undefined}>{nombre}</Link>
		))}
	</nav>
)

export default Subsecciones
