import type { Metadata } from "next"
import { Suspense } from "react"
import Cotizador from "@/components/Cotizador"
import Pagina from "@/components/Pagina"
import { CotizadorCargando } from "@/components/Vitrina"
import { traerCostos } from "@/lib/datos"

export const metadata: Metadata = { title: "Cotizador" }

// Next guarda lo escrito aunque cambies de pantalla. Con la cuenta de clave, lo de una no le queda a la otra.
const CotizadorConCostos = async () => {
	let { userId, guardados } = await traerCostos()
	return <Cotizador key={userId} guardados={guardados} />
}

const CotizadorPage = () => (
	<Pagina>
		<main>
			<h1 className="oculto">Cotizador</h1>
			<Suspense fallback={<CotizadorCargando />}>
				<CotizadorConCostos />
			</Suspense>
		</main>
	</Pagina>
)

export default CotizadorPage
