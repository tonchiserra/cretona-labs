import { Suspense } from "react"
import { exigirSesion } from "@/lib/datos"
import styles from "./Cabecera.module.css"
import Logo from "./Logo"
import Navegacion, { Enlace } from "./Navegacion"

const EnlaceAlCatalogo = async () => {
	let { admin } = await exigirSesion()
	return admin ? <Enlace href="/admin/catalogo">Catálogo</Enlace> : null
}

const Cabecera = () => (
	// El nombre va acá y no en el CSS Module, que se lo cambiaría y la animación no lo encontraría.
	<header className={styles.cabecera} style={{ viewTransitionName: "cabecera" }}>
		<Logo className={styles.logo} />
		<Navegacion>
			{/* Guarda el lugar mientras se sabe quién entró, para que el menú no salte. */}
			<Suspense fallback={<span className={`${styles.enlace} ${styles.reservado}`} aria-hidden="true">Catálogo</span>}>
				<EnlaceAlCatalogo />
			</Suspense>
		</Navegacion>
	</header>
)

export default Cabecera
