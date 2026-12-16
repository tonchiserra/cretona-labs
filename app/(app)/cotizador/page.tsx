import type { Metadata } from "next"
import { Suspense } from "react"
import Cotizador from "@/components/Cotizador"
import Pagina from "@/components/Pagina"
import { CotizadorCargando } from "@/components/Vitrina"
import { traerCostos } from "@/lib/datos"

export const metadata: Metadata = { title: "Cotizador" }

const CotizadorConCostos = async () => <Cotizador guardados={await traerCostos()} />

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
