import type { ReactNode } from "react"
import Encabezado from "@/components/catalogo/Encabezado"
import Entradas from "@/components/catalogo/Entradas"
import { LinkDeWhatsapp, PedidoProvider } from "@/components/catalogo/Pedido"
import Pie from "@/components/catalogo/Pie"
import SiFalla from "@/components/catalogo/SiFalla"
import { traerAjustes } from "@/lib/catalogo/datos"
import styles from "./layout.module.css"

const Whatsapp = async () => {
	let { whatsapp } = await traerAjustes()
	return <LinkDeWhatsapp numero={whatsapp}>WhatsApp</LinkDeWhatsapp>
}

const Instagram = async () => {
	let { instagram } = await traerAjustes()
	return instagram && <a href={`https://www.instagram.com/${instagram}`} target="_blank" rel="noopener">Instagram</a>
}

const CatalogoLayout = ({ children }: { children: ReactNode }) => (
	<PedidoProvider>
		<div className={styles.sitio}>
			<Encabezado>
				<SiFalla><Whatsapp /></SiFalla>
			</Encabezado>
			{children}
			<Pie>
				<SiFalla>
					<Whatsapp />
					<Instagram />
				</SiFalla>
			</Pie>
		</div>
		<Entradas />
	</PedidoProvider>
)

export default CatalogoLayout
