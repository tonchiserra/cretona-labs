import styles from "./CapasCorridas.module.css"

// Un florero hecho de capas. A mitad de camino la impresora perdió el paso y siguió imprimiendo corrida.
const MEDIOS_ANCHOS = [150, 118, 84, 78, 122, 176, 206, 204, 172, 124]
const GROSOR = 58
const PASO = 74
const CORRIDAS = 4

const Capa = ({ medio, i }: { medio: number, i: number }) => (
	<rect x={600 - medio} y={175 + i * PASO} width={medio * 2} height={GROSOR} rx={GROSOR / 2} />
)

const CapasCorridas = () => (
	<svg className={styles.capas} viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
		<g className={styles.corridas}>
			{MEDIOS_ANCHOS.slice(0, CORRIDAS).map((medio, i) => <Capa key={i} medio={medio} i={i} />)}
		</g>
		{MEDIOS_ANCHOS.slice(CORRIDAS).map((medio, i) => <Capa key={i} medio={medio} i={i + CORRIDAS} />)}
	</svg>
)

export default CapasCorridas
