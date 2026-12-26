import { Suspense, type ReactNode } from "react"
import PortadaAlDia from "@/components/panel/PortadaAlDia"
import { traerPortadaPendiente } from "@/lib/catalogo/datos"

const Portada = async () => <PortadaAlDia pendiente={await traerPortadaPendiente()} />

// Va en el layout para que las fotos de la portada se sigan haciendo al pasar de una parte del catálogo a otra.
const CatalogoLayout = ({ children }: { children: ReactNode }) => (
	<>
		{children}
		<Suspense>
			<Portada />
		</Suspense>
	</>
)

export default CatalogoLayout
