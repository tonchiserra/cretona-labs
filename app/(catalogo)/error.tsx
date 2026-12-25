"use client"

import Aviso from "@/components/catalogo/Aviso"
import boton from "@/components/catalogo/Boton.module.css"

// La base no contestó y no había nada guardado para mostrar.
const ErrorPage = ({ retry }: { retry: () => void }) => (
	<Aviso titulo="No pudimos traer los productos" texto="Suele ser cosa de un momento. Probá de nuevo.">
		<button type="button" className={boton.boton} onClick={retry}>Probar de nuevo</button>
	</Aviso>
)

export default ErrorPage
