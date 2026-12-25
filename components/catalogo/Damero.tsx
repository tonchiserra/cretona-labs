import styles from "./Damero.module.css"

const LADO = 200

// Cinco filas y tres columnas, a la derecha. Abajo a la izquierda queda libre para el que se cae.
const CUADROS = Array.from({ length: 25 }, (_, i) => ({ fila: Math.floor(i / 5), columna: i % 5 }))
	.filter(({ fila, columna }) => (fila + columna) % 2 === 1 && columna > 1)
const SUELTO = { fila: 1, columna: 2 }

const Damero = () => (
	<svg className={styles.damero} viewBox="0 0 1000 1000" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
		{CUADROS.map(({ fila, columna }) => (
			<rect
				key={`${fila}-${columna}`}
				x={columna * LADO}
				y={fila * LADO}
				width={LADO}
				height={LADO}
				className={fila === SUELTO.fila && columna === SUELTO.columna ? styles.suelto : undefined}
			/>
		))}
	</svg>
)

export default Damero
