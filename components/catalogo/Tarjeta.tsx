"use client"

import Image from "next/image"
import Link from "next/link"
import { useState, ViewTransition } from "react"
import { muestra } from "@/lib/catalogo/colores"
import type { Producto } from "@/lib/catalogo/tipos"
import Precio from "./Precio"
import styles from "./Tarjeta.module.css"

type Props = {
	producto: Pick<Producto, "slug" | "nombre" | "precio" | "precioAnterior" | "combinaciones">
	sizes?: string
}

const Tarjeta = ({ producto, sizes = "(min-width: 60rem) 33vw, 50vw" }: Props) => {
	let { slug, nombre, precio, precioAnterior, combinaciones } = producto
	let [elegida, elegir] = useState(0)

	return (
		<article className={styles.tarjeta}>
			<div className={styles.cuadro}>
				<ViewTransition name={`pieza-${slug}`} share="pieza" default="none">
					<div className={styles.fotos}>
						{combinaciones.map(({ foto }, i) => (
							// Sin alt: el nombre está abajo, en el mismo link.
							<Image key={foto} src={foto} alt="" fill sizes={sizes} className={styles.foto} data-elegida={i === elegida} />
						))}
					</div>
				</ViewTransition>
			</div>
			<div className={styles.pie}>
				<div>
					<h3 className={styles.nombre}>
						{/* La página tiene que estar lista antes del clic: si no, la foto no tiene a dónde viajar. */}
						<Link href={`/productos/${slug}`} prefetch>{nombre}</Link>
					</h3>
					<p className={styles.precio}><Precio precio={precio} precioAnterior={precioAnterior} /></p>
				</div>
				{combinaciones.length > 1 && (
					<fieldset className={styles.colores}>
						<legend className="oculto">Colores de {nombre}</legend>
						{combinaciones.map(({ nombre: combinacion, colores }, i) => (
							<label key={combinacion} title={combinacion} onPointerEnter={({ pointerType }) => pointerType === "mouse" && elegir(i)}>
								<input type="radio" name={`colores-${slug}`} checked={i === elegida} onChange={() => elegir(i)} className="oculto" />
								<span className={styles.muestra} style={{ background: muestra(colores) }} />
								<span className="oculto">{combinacion}</span>
							</label>
						))}
					</fieldset>
				)}
			</div>
		</article>
	)
}

export default Tarjeta
