"use client"

import Bloque from "@/components/Bloque"
import boton from "@/components/Boton.module.css"
import Cifra from "@/components/Cifra"
import styles from "./error.module.css"

// Si la base no contesta. La cabecera sigue ahí, así que también se puede cambiar de sección.
const ErrorPage = () => (
	<main>
		<Bloque className={styles.error}>
			<Cifra valor="No cargó">La base de datos no contestó.</Cifra>
			<p>Lo que ya guardaste no se pierde. Fijate la conexión y volvé a probar.</p>
			<button type="button" className={boton.secundario} onClick={() => location.reload()}>Probar de nuevo</button>
		</Bloque>
	</main>
)

export default ErrorPage
