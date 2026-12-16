import styles from "./Flecha.module.css"

// Entra o sale plata. Nunca va sola: siempre la acompaña el signo o la palabra.
const Flecha = ({ tipo }: { tipo: "ingreso" | "egreso" }) => (
	<svg className={styles.flecha} data-tipo={tipo} viewBox="0 0 40 40" aria-hidden="true">
		<circle cx="20" cy="20" r="20" />
		<path d={tipo === "ingreso" ? "M27 13L14 26M14 15.5V26H24.5" : "M13 27L26 14M15.5 14H26V24.5"} />
	</svg>
)

export default Flecha
