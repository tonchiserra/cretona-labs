import Link from "next/link"
import type { Producto } from "@/lib/catalogo/tipos"
import Precio from "./Precio"
import styles from "./Piezas.module.css"
import siluetas from "./Siluetas.module.css"
import tarjeta from "./Tarjeta.module.css"

// Los que están en la foto, de atrás para adelante.
const PIEZAS = ["florero-torsion", "florero-bolas", "bowl-gajo", "posavasos-monstera", "lampara-hongo", "soporte-persiana"]
// La lámpara y la pantalla de la tablet: de noche no hace falta iluminarlas.
const CON_LUZ = ["lampara-hongo", "soporte-persiana"]

// Los productos de la foto de la portada, para tocarlos ahí mismo. Al pasar el mouse baja la luz de todo menos la
// del producto. El que no está publicado se ve, pero no lleva a nada.
const Piezas = ({ productos }: { productos: Producto[] }) => (
	<ul className={styles.piezas} aria-label="Productos de la foto">
		{PIEZAS.map(pieza => {
			let producto = productos.find(({ slug }) => slug === pieza)
			if (!producto) return null
			let { slug, nombre, precio, precioAnterior } = producto
			return (
				<li key={slug} className={`${styles.lugar} ${siluetas[slug]}`}>
					{/* El link está recortado con la forma de la pieza, así que la etiqueta va afuera y él la toma como nombre. */}
					<Link href={`/productos/${slug}`} className={styles.pieza} aria-labelledby={`pieza-${slug}`} data-con-luz={CON_LUZ.includes(slug) || undefined} />
					<span className={styles.sombra} aria-hidden="true" />
					<span id={`pieza-${slug}`} className={styles.etiqueta} aria-hidden="true">
						{nombre}
						{precio !== null && <span className={tarjeta.precio}> <Precio precio={precio} precioAnterior={precioAnterior} /></span>}
					</span>
				</li>
			)
		})}
	</ul>
)

export default Piezas
