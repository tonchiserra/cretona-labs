// El color de una parte, como "#0056b8".
export type Color = `#${string}`

const FORMATO = /^#[0-9a-f]{6}$/

export const esColor = (valor: unknown): valor is Color => typeof valor === "string" && FORMATO.test(valor)

// Todos los colores lisos del PLA Basic de Bambu Lab, con el nombre y el código que publica la marca. Es la línea que
// tiene el azul cobalto. Cuáles hay se marca en Ajustes: el resto sale en la web como agotado.
export const FILAMENTOS: { nombre: string, color: Color }[] = [
	{ nombre: "Blanco", color: "#ffffff" },
	{ nombre: "Beige", color: "#f7e6de" },
	{ nombre: "Dorado", color: "#e4bd68" },
	{ nombre: "Plateado", color: "#a6a9aa" },
	{ nombre: "Gris claro", color: "#d1d3d5" },
	{ nombre: "Gris", color: "#8e9089" },
	{ nombre: "Gris oscuro", color: "#545454" },
	{ nombre: "Gris azulado", color: "#5b6579" },
	{ nombre: "Negro", color: "#000000" },
	{ nombre: "Bronce", color: "#847d48" },
	{ nombre: "Marrón", color: "#9d432c" },
	{ nombre: "Marrón cacao", color: "#6f5034" },
	{ nombre: "Rojo", color: "#c12e1f" },
	{ nombre: "Rojo granate", color: "#9d2235" },
	{ nombre: "Magenta", color: "#ec008c" },
	{ nombre: "Rosa", color: "#f55a74" },
	{ nombre: "Rosa fucsia", color: "#f5547c" },
	{ nombre: "Naranja", color: "#ff6a13" },
	{ nombre: "Naranja calabaza", color: "#ff9016" },
	{ nombre: "Amarillo", color: "#f4ee2a" },
	{ nombre: "Amarillo girasol", color: "#fec600" },
	{ nombre: "Verde bambú", color: "#00ae42" },
	{ nombre: "Verde muérdago", color: "#3f8e43" },
	{ nombre: "Verde brillante", color: "#becf00" },
	{ nombre: "Turquesa", color: "#00b1b7" },
	{ nombre: "Cian", color: "#0086d6" },
	{ nombre: "Azul cobalto", color: "#0056b8" },
	{ nombre: "Azul", color: "#0a2989" },
	{ nombre: "Púrpura", color: "#5e43b7" },
	{ nombre: "Púrpura índigo", color: "#482960" }
]

// El de una parte que todavía no tiene color.
export const NEUTRO: Color = "#ffffff"

const canales = (color: Color): number[] => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))

const distancia = (a: Color, b: Color): number => {
	let otros = canales(b)
	return Math.hypot(...canales(a).map((canal, i) => canal - otros[i]))
}

// Uno que no está en la lista se llama como el más parecido.
export const nombreDeColor = (color: Color): string => (
	FILAMENTOS.reduce((cerca, otro) => distancia(color, otro.color) < distancia(color, cerca.color) ? otro : cerca).nombre
)

// "Blanco con pie en azul cobalto": lo que se lee en la página y va en el mensaje de WhatsApp. Manda la parte más grande.
// Dice "en" para que siempre concuerde: "maceta blanco" suena mal.
export const decirColores = (partes: { nombre: string, superficie: number }[], colores: Color[]): string => {
	if (partes.length === 0) return ""
	let principal = partes.reduce((grande, { superficie }, i) => superficie > partes[grande].superficie ? i : grande, 0)
	let minuscula = (texto: string) => texto.toLocaleLowerCase("es-AR")
	let otras = partes
		.map(({ nombre }, i) => ({ nombre: minuscula(nombre.trim() || `parte ${i + 1}`), color: colores[i], i }))
		.filter(({ color, i }) => i !== principal && color !== colores[principal])
		.map(({ nombre, color }) => `${nombre} en ${minuscula(nombreDeColor(color))}`)
	return [nombreDeColor(colores[principal]), otras.length > 0 && `con ${new Intl.ListFormat("es-AR").format(otras)}`].filter(Boolean).join(" ")
}

// Con qué colores se abre la página: los elegidos en el panel. El que esté agotado no se puede pedir, y va otro.
export const coloresIniciales = (elegidos: Color[], disponibles: Color[]): Color[] => (
	elegidos.map(color => disponibles.includes(color) ? color : disponibles[0] ?? color)
)
