import Image from "next/image"
import Link from "next/link"
import type { Banner, Producto } from "@/lib/catalogo/tipos"
import boton from "./Boton.module.css"
import Dia from "./Dia"
import Enlace from "./Enlace"
import styles from "./Portada.module.css"

// La que se prende en la escena. Si no está publicada, la escena se ve igual pero sin el link.
const LAMPARA = "lampara-hongo"

type Props = { banner: Banner, productos: Producto[] }

const Portada = ({ banner, productos }: Props) => {
	let { titulo, acento, texto, enlace, imagen, imagenAlt } = banner
	let lampara = productos.find(({ slug }) => slug === LAMPARA)

	return (
		<section className={styles.portada} data-portada data-fondo="muro" data-quieta={imagen ? true : undefined}>
			<div className={styles.escenario}>
				{imagen
					? <Image src={imagen} alt={imagenAlt} fill sizes="100vw" preload fetchPriority="high" className={styles.imagen} />
					: <Dia />}
				<div className={styles.texto}>
					<h1 className={styles.titulo}>{[titulo, acento].filter(Boolean).join(" ")}</h1>
					{texto && <p className={styles.bajada}>{texto}</p>}
					{banner.boton && <Enlace href={enlace} className={boton.boton}>{banner.boton}</Enlace>}
				</div>
				{!imagen && lampara && (
					<div className={styles.deNoche}>
						<p className={styles.titulo}>{lampara.nombre}</p>
						{lampara.frase && <p className={styles.bajada}>{lampara.frase}</p>}
						<Link href={`/productos/${lampara.slug}`} className={`${boton.boton} ${boton.claro}`}>Ver la lámpara</Link>
					</div>
				)}
			</div>
		</section>
	)
}

export default Portada
