import styles from "./Ondas.module.css"

// Media onda mide esto de largo, y sube y baja el doble de la altura.
const LARGO = 250
const ALTURA = 42
// Entre una y otra siempre queda más lugar que el doble de la altura más el grosor: aunque cada una se mueva
// por su lado, no se tocan nunca.
const PASO = 190
const GROSOR = 84

// Hasta dónde llega cada una, de 0 a 100. Las del medio se quedan cortas para dejarle lugar al texto.
const ALCANCES = [64, 41, 34, 47, 86]

// Arranca afuera del cuadro, a la derecha, y va para la izquierda.
const INICIO = 1250
const MEDIAS = 6

const onda = (y: number): string => {
	let medias = Array.from({ length: MEDIAS }, (_, i) => {
		let baja = i % 2 === 0 ? 2 * ALTURA : -2 * ALTURA
		return `c${-LARGO * 0.3642} 0 ${-LARGO * 0.6358} ${baja} ${-LARGO} ${baja}`
	})
	return `M${INICIO} ${y - ALTURA}${medias.join("")}`
}

const Ondas = ({ className = "" }: { className?: string }) => (
	<svg className={`${styles.ondas} ${className}`} viewBox="0 0 1000 1000" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
		{ALCANCES.map((alcance, i) => (
			<g key={alcance}>
				<path d={onda(195 + i * PASO)} pathLength={100} strokeWidth={GROSOR} strokeDasharray={`${alcance} 200`} style={{ "--alcance": alcance, "--turno": i } as React.CSSProperties} />
			</g>
		))}
	</svg>
)

export default Ondas
