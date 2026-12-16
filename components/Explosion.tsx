const PUNTAS = 18

const en = (radio: number, angulo: number) => `${(100 + radio * Math.cos(angulo)).toFixed(1)} ${(100 + radio * Math.sin(angulo)).toFixed(1)}`

// La explosión de cómic del manual, entera: puntas filosas y curvas hacia adentro.
const TRAZO = `M${en(100, 0)}${Array.from({ length: PUNTAS }, (_, i) => {
	let paso = (Math.PI * 2) / PUNTAS
	return `Q${en(70, paso * (i + 0.5))} ${en(100, paso * (i + 1))}`
}).join("")}Z`

const Explosion = ({ className }: { className?: string }) => (
	<svg className={className} viewBox="0 0 200 200" aria-hidden="true">
		<path d={TRAZO} fill="currentColor" />
	</svg>
)

export default Explosion
