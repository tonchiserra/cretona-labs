"use client"

import boton from "@/components/Boton.module.css"
import Banner from "@/components/catalogo/Banner"
import CapasCorridas from "@/components/catalogo/CapasCorridas"
import styles from "./error.module.css"

// La base no contestó y no había nada guardado para mostrar.
const ErrorPage = ({ retry }: { retry: () => void }) => (
	<main>
		<Banner
			lugar="principal"
			banner={{
				titulo: "La impresora",
				acento: "se trabó",
				texto: "No pudimos traer las piezas. Probá de nuevo en un ratito.",
				boton: "",
				enlace: "",
				imagen: null,
				imagenAlt: ""
			}}
			accion={<button type="button" className={`${boton.boton} ${boton.coral} ${styles.boton}`} onClick={retry}>Probar de nuevo</button>}
		>
			<CapasCorridas />
		</Banner>
	</main>
)

export default ErrorPage
