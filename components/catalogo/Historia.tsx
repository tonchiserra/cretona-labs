import Image from "next/image"
import type { Banner } from "@/lib/catalogo/tipos"
import mesa from "@/public/portada/mesa.webp"
import boton from "./Boton.module.css"
import Enlace from "./Enlace"
import styles from "./Historia.module.css"

// El banner secundario. Mientras no haya una imagen cargada en el panel, va una escena de estudio.
const Historia = ({ banner }: { banner: Banner }) => {
	let { titulo, acento, texto, enlace, imagen, imagenAlt } = banner

	return (
		<section className={styles.historia}>
			<div className={styles.cuadro}>
				<Image
					src={imagen ?? mesa}
					alt={imagen ? imagenAlt : "Una lámpara plisada prendida, una maceta y un florero naranja sobre una mesa"}
					fill
					sizes="(min-width: 52rem) 60vw, 100vw"
					className={styles.imagen}
				/>
			</div>
			<div className={styles.texto}>
				<h2>{[titulo, acento].filter(Boolean).join(" ")}</h2>
				{texto && <p>{texto}</p>}
				{banner.boton && <Enlace href={enlace} className={boton.boton}>{banner.boton}</Enlace>}
			</div>
		</section>
	)
}

export default Historia
