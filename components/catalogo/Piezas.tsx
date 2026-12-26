import type { CSSProperties } from "react"
import Link from "next/link"
import { zonaDe, type PiezaEnPortada } from "@/lib/catalogo/portada"
import type { Producto } from "@/lib/catalogo/tipos"
import Precio from "./Precio"
import styles from "./Piezas.module.css"
import tarjeta from "./Tarjeta.module.css"

export type PiezaParaTocar = PiezaEnPortada & Pick<Producto, "slug" | "nombre" | "precio" | "precioAnterior"> & {
	// Se ve sola de noche: no hace falta iluminarla.
	conLuz: boolean
}

// La silueta de la pieza en la foto, una por orientación. El CSS usa la que toca.
const zonas = ({ ancho, angosto }: PiezaEnPortada): CSSProperties => {
	let [acostada, parada] = [zonaDe(ancho), zonaDe(angosto)]
	return {
		"--caja-ancho": acostada.caja,
		"--forma-ancho": acostada.forma,
		"--caja-angosto": parada.caja,
		"--forma-angosto": parada.forma
	} as CSSProperties
}

// Los productos de la foto de la portada, para tocarlos ahí mismo. Al pasar el mouse baja la luz de todo menos la
// del producto.
const Piezas = ({ piezas }: { piezas: PiezaParaTocar[] }) => (
	<ul className={styles.piezas} aria-label="Productos de la foto">
		{piezas.map(({ slug, nombre, precio, precioAnterior, conLuz, ...pieza }) => (
			<li key={slug} className={styles.lugar} style={zonas(pieza)}>
				{/* El link está recortado con la forma de la pieza, así que la etiqueta va afuera y él la toma como nombre. */}
				<Link href={`/productos/${slug}`} className={styles.pieza} aria-labelledby={`pieza-${slug}`} data-con-luz={conLuz || undefined} />
				<span className={styles.sombra} aria-hidden="true" />
				<span id={`pieza-${slug}`} className={styles.etiqueta} aria-hidden="true">
					{nombre}
					{precio !== null && <span className={tarjeta.precio}> <Precio precio={precio} precioAnterior={precioAnterior} /></span>}
				</span>
			</li>
		))}
	</ul>
)

export default Piezas
