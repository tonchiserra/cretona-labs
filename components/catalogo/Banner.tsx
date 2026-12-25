import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"
import boton from "@/components/Boton.module.css"
import type { Color } from "@/lib/catalogo/colores"
import type { Banner as Datos, LugarDeBanner } from "@/lib/catalogo/tipos"
import styles from "./Banner.module.css"
import Franja from "./Franja"
import Titulo from "./Titulo"

type Props = {
	banner: Datos
	lugar: LugarDeBanner
	fondo?: Color
	// Un botón que no es un link.
	accion?: ReactNode
	// Lo que se ve mientras no haya una imagen cargada en el panel.
	children: ReactNode
}

const Enlace = ({ href, className, children }: { href: string, className: string, children: string }) => (
	href.startsWith("/")
		? <Link href={href} className={className}>{children}</Link>
		: <a href={href} className={className} target="_blank" rel="noopener">{children}</a>
)

const Banner = ({ banner, lugar, fondo = lugar === "principal" ? "petroleo" : "hueso", accion, children }: Props) => {
	let { titulo, acento, texto, imagen, imagenAlt, enlace } = banner
	let principal = lugar === "principal"
	// El panel deja escribir títulos de una palabra o de una frase entera.
	let largo = titulo.length + acento.length > 34

	return (
		<Franja fondo={fondo} corte={!principal} className={`${styles.banner} ${styles[lugar]}`} data-largo={largo || undefined}>
			<div className={styles.visual}>
				{imagen
					? (
						<Image
							src={imagen}
							alt={imagenAlt}
							fill
							sizes="(min-width: 60rem) 50vw, 100vw"
							preload={principal}
							fetchPriority={principal ? "high" : undefined}
							className={styles.imagen}
						/>
					)
					: children}
			</div>
			<div className={styles.texto}>
				<Titulo nivel={principal ? "h1" : "h2"} acento={acento} className={styles.titulo}>{titulo}</Titulo>
				{texto && <p className={styles.bajada}>{texto}</p>}
				{banner.boton && (
					<Enlace href={enlace} className={`${boton.boton} ${fondo === "petroleo" ? boton.coral : ""} ${styles.boton}`}>{banner.boton}</Enlace>
				)}
				{accion}
			</div>
		</Franja>
	)
}

export default Banner
