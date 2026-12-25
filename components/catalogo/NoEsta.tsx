import Link from "next/link"
import Aviso from "./Aviso"
import boton from "./Boton.module.css"

const NoEsta = () => (
	<Aviso titulo="Esta página no existe" texto="Puede que el link esté mal escrito o que ya no hagamos esa pieza.">
		<Link href="/#productos" className={boton.boton}>Ver los productos</Link>
	</Aviso>
)

export default NoEsta
