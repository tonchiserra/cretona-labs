import Link from "next/link"
import type { CSSProperties } from "react"
import type { Producto } from "@/lib/catalogo/tipos"
import Precio from "./Precio"
import styles from "./Piezas.module.css"
import tarjeta from "./Tarjeta.module.css"

// Desde dónde hasta dónde va la pieza en la foto, en %: izquierda, arriba, derecha, abajo.
type Zona = [number, number, number, number]

type Pieza = {
	slug: string
	ancho: Zona
	// Null es que en la foto vertical no está.
	angosto: Zona | null
	// Dónde va el puntito adentro de la zona, en %.
	punto: [number, number]
	// La última de la derecha abre su etiqueta para adentro, para que no se corte.
	alBorde?: boolean
}

// Salen de proyectar cada modelo con la cámara de la foto: si se rehace la escena, hay que volver a calcularlas.
// Van de atrás para adelante, así donde se tapan gana la que se ve.
const PIEZAS: Pieza[] = [
	{ slug: "lampara-hongo", ancho: [44.2, 32.2, 59.8, 63.4], angosto: [23, 46.3, 57.8, 60.8], punto: [50, 54] },
	{ slug: "florero-torsion", ancho: [80.2, 25.2, 87.7, 51.8], angosto: [67, 60.1, 83.6, 80.7], punto: [50, 40] },
	{ slug: "florero-bolas", ancho: [89.4, 62.3, 95.2, 81.4], angosto: [71.6, 72.1, 83.8, 85.9], punto: [50, 76], alBorde: true },
	{ slug: "bowl-gajo", ancho: [45.8, 70.4, 62.7, 84.5], angosto: null, punto: [50, 58] },
	{ slug: "soporte-persiana", ancho: [65.3, 46.4, 86.8, 91.2], angosto: [21.6, 60.8, 64.3, 90.6], punto: [49, 76] }
]

const inset = ([izquierda, arriba, derecha, abajo]: Zona) => (
	[arriba, 100 - derecha, 100 - abajo, izquierda].map(lado => `${lado.toFixed(1)}%`).join(" ")
)

// Los productos de la foto de la portada, para tocarlos ahí mismo. El que no está publicado se ve, pero no lleva a nada.
const Piezas = ({ productos }: { productos: Producto[] }) => (
	<ul className={styles.piezas} aria-label="Productos de la foto">
		{PIEZAS.map(({ slug, ancho, angosto, punto: [x, y], alBorde }) => {
			let producto = productos.find(publicado => publicado.slug === slug)
			if (!producto) return null
			let { nombre, precio, precioAnterior } = producto
			let lugar = { "--ancho": inset(ancho), "--angosto": angosto ? inset(angosto) : undefined, "--x": `${x}%`, "--y": `${y}%` }
			return (
				<li key={slug} data-solo-ancho={angosto === null || undefined}>
					<Link href={`/productos/${slug}`} className={styles.pieza} style={lugar as CSSProperties}>
						<span className={styles.punto} aria-hidden="true" />
						<span className={styles.etiqueta} data-al-borde={alBorde}>
							{nombre}
							{precio !== null && <span className={tarjeta.precio}> <Precio precio={precio} precioAnterior={precioAnterior} /></span>}
						</span>
					</Link>
				</li>
			)
		})}
	</ul>
)

export default Piezas
