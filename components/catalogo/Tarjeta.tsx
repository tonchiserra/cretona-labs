import Image from "next/image"
import Link from "next/link"
import { ViewTransition } from "react"
import type { Producto } from "@/lib/catalogo/tipos"
import Precio from "./Precio"
import styles from "./Tarjeta.module.css"

type Props = {
	producto: Pick<Producto, "slug" | "nombre" | "precio" | "precioAnterior" | "foto">
	sizes?: string
}

const Tarjeta = ({ producto: { slug, nombre, precio, precioAnterior, foto }, sizes = "(min-width: 60rem) 33vw, 50vw" }: Props) => (
	<article className={styles.tarjeta}>
		<div className={styles.cuadro}>
			<ViewTransition name={`pieza-${slug}`} share="pieza" default="none">
				<div className={styles.lugar}>
					{/* Sin alt: el nombre está abajo, en el mismo link. */}
					{foto && <Image src={foto} alt="" fill sizes={sizes} className={styles.foto} />}
				</div>
			</ViewTransition>
		</div>
		<h3 className={styles.nombre}>
			{/* La página tiene que estar lista antes del clic: si no, la foto no tiene a dónde viajar. */}
			<Link href={`/productos/${slug}`} prefetch>{nombre}</Link>
		</h3>
		<p className={styles.precio}><Precio precio={precio} precioAnterior={precioAnterior} /></p>
	</article>
)

export default Tarjeta
