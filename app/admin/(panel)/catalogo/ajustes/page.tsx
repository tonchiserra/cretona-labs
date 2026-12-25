import type { Metadata } from "next"
import { Suspense } from "react"
import Pagina from "@/components/Pagina"
import DeNuevo from "@/components/panel/DeNuevo"
import FormAjustes from "@/components/panel/FormAjustes"
import Subsecciones from "@/components/panel/Subsecciones"
import { traerAjustes } from "@/lib/catalogo/datos"
import { exigirAdmin } from "@/lib/datos"
import styles from "../page.module.css"

export const metadata: Metadata = { title: "Ajustes" }

const Ajustes = async () => {
	await exigirAdmin()
	return <DeNuevo><FormAjustes ajustes={await traerAjustes()} /></DeNuevo>
}

const AjustesPage = () => (
	<Pagina>
		<main className={styles.main}>
			<h1 className={styles.titulo}>Ajustes</h1>
			<Subsecciones actual="Ajustes" />
			<Suspense fallback={<p>Buscando los ajustes…</p>}>
				<Ajustes />
			</Suspense>
		</main>
	</Pagina>
)

export default AjustesPage
