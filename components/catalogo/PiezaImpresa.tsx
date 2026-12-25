import Image from "next/image"
import type { Producto } from "@/lib/catalogo/tipos"
import styles from "./PiezaImpresa.module.css"

// La pieza que se para adelante de las ondas mientras el banner no tenga imagen. Va toda en hueso: es el único
// color que se despega a la vez del petróleo del fondo y del coral de las ondas. Si no hay ninguna, quedan
// las ondas solas.
export const piezaEnHueso = (productos: Producto[]) => (
	productos
		.flatMap(({ nombre, combinaciones }) => combinaciones.map(combinacion => ({ ...combinacion, producto: nombre })))
		.find(({ colores }) => colores.every(color => color === "hueso"))
)

type Props = NonNullable<ReturnType<typeof piezaEnHueso>>

const PiezaImpresa = ({ producto, nombre, foto }: Props) => (
	<div className={styles.pieza}>
		<Image src={foto} alt={`${producto} en ${nombre.toLocaleLowerCase("es-AR")}`} width={960} height={1200} unoptimized loading="eager" fetchPriority="high" className={styles.foto} />
	</div>
)

export default PiezaImpresa
