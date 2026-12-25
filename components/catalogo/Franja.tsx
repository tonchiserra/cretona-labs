import type { ComponentProps } from "react"
import type { Color } from "@/lib/catalogo/colores"
import Techo from "./Techo"
import styles from "./Franja.module.css"

type Props = ComponentProps<"section"> & {
	fondo: Color
	// Los dientes de la hoja, mordiendo la franja de arriba.
	corte?: boolean
	como?: "section" | "footer"
}

// Una sección a todo el ancho y de un color. Dos seguidas nunca pueden ser petróleo y berenjena.
const Franja = ({ fondo, corte, como: Etiqueta = "section", className = "", children, ...resto }: Props) => (
	<Etiqueta data-fondo={fondo} className={`${styles.franja} ${corte ? styles.corte : ""} ${className}`} {...resto}>
		<Techo />
		{children}
	</Etiqueta>
)

export default Franja
