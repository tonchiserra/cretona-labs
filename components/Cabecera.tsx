import styles from "./Cabecera.module.css"
import Logo from "./Logo"
import Navegacion from "./Navegacion"

const Cabecera = () => (
	// El nombre va acá y no en el CSS Module, que se lo cambiaría y la animación no lo encontraría.
	<header className={styles.cabecera} style={{ viewTransitionName: "cabecera" }}>
		<Logo className={styles.logo} />
		<Navegacion />
	</header>
)

export default Cabecera
