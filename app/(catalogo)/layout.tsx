import type { Viewport } from "next"
import type { ReactNode } from "react"
import Encabezado from "@/components/catalogo/Encabezado"
import { LinkDeWhatsapp, PedidoProvider } from "@/components/catalogo/Pedido"
import Pie from "@/components/catalogo/Pie"
import SiFalla from "@/components/catalogo/SiFalla"
import Sitio from "@/components/catalogo/Sitio"
import { traerAjustes } from "@/lib/catalogo/datos"

export const viewport: Viewport = { themeColor: "#ededeb", colorScheme: "light" }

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
		<Sitio>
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
		</Sitio>
	</PedidoProvider>
)

export default CatalogoLayout
