import type { Metadata } from "next"
import Banner from "@/components/catalogo/Banner"
import ComoSePide from "@/components/catalogo/ComoSePide"
import Franja from "@/components/catalogo/Franja"
import Hoja from "@/components/catalogo/Hoja"
import Ondas from "@/components/catalogo/Ondas"
import { LinkDeWhatsapp } from "@/components/catalogo/Pedido"
import PiezaImpresa, { piezaEnHueso } from "@/components/catalogo/PiezaImpresa"
import Tarjeta from "@/components/catalogo/Tarjeta"
import Titulo from "@/components/catalogo/Titulo"
import { traerAjustes, traerBanner, traerPublicados } from "@/lib/catalogo/datos"
import styles from "./page.module.css"

export const metadata: Metadata = {
	title: { absolute: "Cretona Labs: objetos para la casa impresos en 3D" },
	alternates: { canonical: "/" }
}

const HomePage = async () => {
	let [principal, secundario, productos, { whatsapp }] = await Promise.all([
		traerBanner("principal"),
		traerBanner("secundario"),
		traerPublicados(),
		traerAjustes()
	])
	let pieza = piezaEnHueso(productos)

	return (
		<main>
			<Banner banner={principal} lugar="principal">
				<Ondas className={styles.ondas} />
				{pieza && <PiezaImpresa {...pieza} />}
			</Banner>

			<Franja fondo="hueso" corte id="piezas" className={styles.piezas}>
				{productos.length > 0
					? (
						<>
							<Titulo acento="o todas" className={styles.titulo}>Elegí una</Titulo>
							<ul className={styles.grilla}>
								{productos.map(producto => <li key={producto.id}><Tarjeta producto={producto} /></li>)}
							</ul>
						</>
					)
					: (
						<div className={styles.vacia}>
							<Titulo acento="las primeras piezas">Estamos imprimiendo</Titulo>
							<p>Van capa por capa y no las queremos apurar. ¿Tenés algo en mente? Contanos.</p>
							<LinkDeWhatsapp numero={whatsapp}>Escribinos por WhatsApp</LinkDeWhatsapp>
						</div>
					)}
			</Franja>

			<ComoSePide />

			<Banner banner={secundario} lugar="secundario">
				<Hoja />
			</Banner>
		</main>
	)
}

export default HomePage
