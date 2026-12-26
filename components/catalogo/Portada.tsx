import Image from "next/image"
import { preconnect } from "react-dom"
import { enUsoDe } from "@/lib/catalogo/enUso"
import { pantallaDe } from "@/lib/catalogo/portada"
import type { Banner, EscenaDePortada, Producto } from "@/lib/catalogo/tipos"
import boton from "./Boton.module.css"
import Dia from "./Dia"
import Enlace from "./Enlace"
import Piezas from "./Piezas"
import styles from "./Portada.module.css"

type Props = { banner: Banner, escena: EscenaDePortada | null, productos: Producto[] }

const enLista = new Intl.ListFormat("es-AR", { type: "conjunction" })

const Portada = ({ banner, escena, productos }: Props) => {
	let { titulo, acento, texto, enlace, imagen, imagenAlt } = banner
	// Lo que está en la foto y se puede pedir: si algo se acaba de despublicar, no lleva a ningún lado.
	let enLaFoto = (escena?.piezas ?? []).flatMap(pieza => {
		let producto = productos.find(({ id }) => id === pieza.producto)
		return producto ? [{ producto, pieza }] : []
	})
	let esLampara = ({ partes }: Producto) => pantallaDe(partes) !== null
	// De noche habla la que se prende.
	let deNoche = (enLaFoto.find(({ producto }) => esLampara(producto)) ?? enLaFoto[0])?.producto
	let alt = enLaFoto.length > 0
		? `${enLista.format(enLaFoto.map(({ producto }) => producto.nombre))}, al sol de la mañana`
		: "Una mesa blanca al sol de la mañana"
	if (!imagen && escena) preconnect(new URL(escena.carpeta).origin)

	return (
		<section className={styles.portada} data-portada data-fondo="muro" data-quieta={imagen || !escena ? true : undefined}>
			<div className={styles.escenario}>
				{imagen
					? <Image src={imagen} alt={imagenAlt} fill sizes="100vw" preload fetchPriority="high" className={styles.imagen} />
					: escena && <Dia carpeta={escena.carpeta} alt={alt} />}
				<div className={styles.texto}>
					<h1 className={styles.titulo}>{[titulo, acento].filter(Boolean).join(" ")}</h1>
					{texto && <p className={styles.bajada}>{texto}</p>}
					{banner.boton && <Enlace href={enlace} className={boton.boton}>{banner.boton}</Enlace>}
				</div>
				{!imagen && deNoche && (
					<div className={styles.deNoche}>
						<p className={styles.titulo}>{deNoche.nombre}</p>
						{deNoche.frase && <p className={styles.bajada}>{deNoche.frase}</p>}
					</div>
				)}
				{!imagen && enLaFoto.length > 0 && (
					<Piezas
						piezas={enLaFoto.map(({ producto, pieza }) => ({
							...pieza,
							slug: producto.slug,
							nombre: producto.nombre,
							precio: producto.precio,
							precioAnterior: producto.precioAnterior,
							conLuz: esLampara(producto) || enUsoDe(producto.slug) !== null
						}))}
					/>
				)}
			</div>
		</section>
	)
}

export default Portada
