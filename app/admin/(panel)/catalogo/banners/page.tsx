import type { Metadata } from "next"
import { Suspense } from "react"
import Pagina from "@/components/Pagina"
import DeNuevo from "@/components/panel/DeNuevo"
import FormBanner from "@/components/panel/FormBanner"
import Subsecciones from "@/components/panel/Subsecciones"
import { traerBanner } from "@/lib/catalogo/datos"
import { exigirAdmin } from "@/lib/datos"
import styles from "../page.module.css"

export const metadata: Metadata = { title: "Banners" }

const Banners = async () => {
	await exigirAdmin()
	let [principal, secundario] = await Promise.all([traerBanner("principal"), traerBanner("secundario")])
	return (
		<div className={styles.formularios}>
			<DeNuevo>
				<FormBanner lugar="principal" titulo="El principal" ayuda="Es lo primero que se ve al entrar a la web." sinImagen="Sin imagen, van los primeros seis productos de la lista, en una escena que se hace de noche con el scroll." banner={principal} />
			</DeNuevo>
			<DeNuevo>
				<FormBanner lugar="secundario" titulo="El secundario" ayuda="Va abajo de los productos y cuenta la historia de la marca." sinImagen="Sin imagen, va la foto de la mesa." banner={secundario} />
			</DeNuevo>
		</div>
	)
}

const BannersPage = () => (
	<Pagina>
		<main className={styles.main}>
			<h1 className={styles.titulo}>Banners</h1>
			<Subsecciones actual="Banners" />
			<Suspense fallback={<p>Buscando los banners…</p>}>
				<Banners />
			</Suspense>
		</main>
	</Pagina>
)

export default BannersPage
