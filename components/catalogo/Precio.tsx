import type { Producto } from "@/lib/catalogo/tipos"
import { pesos } from "@/lib/numeros"

// El de antes va primero y tachado. Los lectores de pantalla no suelen decir que algo está tachado, así que se
// los contamos con palabras.
const Precio = ({ precio, precioAnterior }: Pick<Producto, "precio" | "precioAnterior">) => {
	if (precio === null) return "Consultanos el precio"
	if (precioAnterior === null) return pesos(precio)
	return (
		<>
			<del><span className="oculto">Antes </span>{pesos(precioAnterior)}</del>{" "}
			<ins><span className="oculto">Ahora </span>{pesos(precio)}</ins>
		</>
	)
}

export default Precio
