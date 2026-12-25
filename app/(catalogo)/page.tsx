import type { Metadata } from "next"
import boton from "@/components/catalogo/Boton.module.css"
import ComoSePide from "@/components/catalogo/ComoSePide"
import Historia from "@/components/catalogo/Historia"
import { LinkDeWhatsapp } from "@/components/catalogo/Pedido"
import Portada from "@/components/catalogo/Portada"
import Tarjeta from "@/components/catalogo/Tarjeta"
import { traerAjustes, traerBanner, traerPublicados } from "@/lib/catalogo/datos"
import styles from "./page.module.css"

export const metadata: Metadata = {
	title: { absolute: "Cretona Labs: objetos para la casa impresos en 3D" },
	alternates: { canonical: "/" }
}

const HomePage = async () => {
	let [principal, secundario, productos, { whatsapp, demora }] = await Promise.all([
		traerBanner("principal"),
		traerBanner("secundario"),
		traerPublicados(),
		traerAjustes()
	])

	return (
		<main>
			<Portada banner={principal} productos={productos} />

			<section id="productos" className={styles.productos} aria-labelledby="titulo-productos">
				<h2 id="titulo-productos" className={styles.titulo}>Productos</h2>
				{productos.length > 0
					? (
						<ul className={styles.grilla}>
							{productos.map(({ id, slug, nombre, precio, combinaciones }) => (
								<li key={id}>
									<Tarjeta producto={{ slug, nombre, precio, combinaciones }} sizes="(min-width: 60rem) 50vw, (min-width: 40rem) 50vw, 100vw" />
								</li>
							))}
						</ul>
					)
					: (
						<div className={styles.vacia}>
							<p>Estamos imprimiendo las primeras piezas. ¿Tenés algo en mente? Contanos.</p>
							<LinkDeWhatsapp numero={whatsapp} className={`${boton.boton} ${boton.pedir}`}>Escribinos por WhatsApp</LinkDeWhatsapp>
						</div>
					)}
			</section>

			<Historia banner={secundario} />

			<ComoSePide demora={demora}>
				<LinkDeWhatsapp numero={whatsapp} className={`${boton.boton} ${boton.pedir}`}>Escribinos por WhatsApp</LinkDeWhatsapp>
			</ComoSePide>
		</main>
	)
}

export default HomePage
