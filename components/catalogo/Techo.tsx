import styles from "./Techo.module.css"

// Va adentro de una sección con position: relative y --fondo, que es lo que pone data-fondo.
const Techo = ({ className = "" }: { className?: string }) => <div className={`${styles.techo} ${className}`} aria-hidden="true" />

export default Techo
