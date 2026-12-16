import { ViewTransition, type ReactNode } from "react"

const DIRECCION = {
	"a-la-derecha": "a-la-derecha",
	"a-la-izquierda": "a-la-izquierda",
	default: "none"
}

// Va en cada página y no en el layout: el layout no se desmonta al navegar y no se animaría nunca.
const Pagina = ({ children }: { children: ReactNode }) => (
	<ViewTransition enter={DIRECCION} exit={DIRECCION} default="none">
		{children}
	</ViewTransition>
)

export default Pagina
