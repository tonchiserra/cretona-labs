import Image from "next/image"
import Link from "next/link"
import { ViewTransition, type CSSProperties } from "react"
import { chocan } from "@/lib/catalogo/colores"
import { fondoPara, fondosPara } from "@/lib/catalogo/fondos"
import type { Producto } from "@/lib/catalogo/tipos"
import { pesos } from "@/lib/numeros"
import styles from "./Tarjeta.module.css"

const Foto = ({ src }: { src: string }) => (
	// Sin alt: el nombre está al lado, adentro del mismo link.
	<Image src={src} alt="" width={960} height={1200} unoptimized className={styles.foto} />
)

const Tarjeta = ({ producto }: { producto: Producto }) => {
	let { slug, nombre, precio, partes, combinaciones: [primera, segunda] } = producto
	let superficies = partes.map(parte => parte.superficie)
	let fondo = fondoPara({ colores: primera.colores, superficies, slug })

	// Los dos fondos se ven juntos mientras uno tapa al otro, así que tampoco pueden chocar entre ellos. Si se
	// puede elegir, que no sea hueso: es el color de la página y el cambio se nota menos.
	let posibles = segunda ? fondosPara({ colores: segunda.colores, superficies, slug }) : []
	let combinan = posibles.filter(otro => otro !== fondo && !chocan(otro, fondo))
	let segundoFondo = combinan.find(otro => otro !== "hueso" && !segunda.colores.includes(otro)) ?? combinan[0] ?? posibles[0]
	let colores = { "--primero": `var(--${fondo})`, "--segundo": `var(--${segundoFondo ?? fondo})` } as CSSProperties

	return (
		// La página tiene que estar lista antes del clic: si no, la pieza no tiene a dónde viajar.
		<Link href={`/productos/${slug}`} prefetch className={styles.tarjeta}>
			<div className={styles.cuadro} style={colores}>
				<ViewTransition name={`fondo-${slug}`} share="fondo" default="none">
					<div className={styles.fondo} />
				</ViewTransition>
				<ViewTransition name={`pieza-${slug}`} share="pieza" default="none">
					<div className={styles.pieza}>
						<Foto src={primera.foto} />
					</div>
				</ViewTransition>
				{segunda && (
					<div className={styles.segunda}>
						<Foto src={segunda.foto} />
					</div>
				)}
			</div>
			<h3 className={styles.nombre}>{nombre}</h3>
			<p className={styles.precio}>{precio === null ? "Consultanos el precio" : pesos(precio)}</p>
		</Link>
	)
}

export default Tarjeta
