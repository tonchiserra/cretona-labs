// El color de una parte, como "#e8622c". Puede ser cualquiera: depende del filamento que haya.
export type Color = `#${string}`

const FORMATO = /^#[0-9a-f]{6}$/

export const esColor = (valor: unknown): valor is Color => typeof valor === "string" && FORMATO.test(valor)

// Los que ofrece el panel para elegir rápido. No son un límite: siempre se puede poner otro.
export const FILAMENTOS: { nombre: string, color: Color }[] = [
	{ nombre: "Blanco", color: "#f4f3ef" },
	{ nombre: "Crema", color: "#f3ead6" },
	{ nombre: "Manteca", color: "#f2d98b" },
	{ nombre: "Amarillo", color: "#f0b52e" },
	{ nombre: "Naranja", color: "#e8622c" },
	{ nombre: "Rosa", color: "#e59a86" },
	{ nombre: "Rojo", color: "#b3261e" },
	{ nombre: "Bordó", color: "#7a2a20" },
	{ nombre: "Marrón", color: "#6b4a35" },
	{ nombre: "Lila", color: "#d3b3c8" },
	{ nombre: "Celeste", color: "#8fb7d9" },
	{ nombre: "Azul", color: "#2a4a9a" },
	{ nombre: "Verde salvia", color: "#a3b18a" },
	{ nombre: "Verde oliva", color: "#55663c" },
	{ nombre: "Gris", color: "#9a9a96" },
	{ nombre: "Negro", color: "#1f1f1e" }
]

export const NEUTRO: Color = "#f3ead6"

const canales = (color: Color): number[] => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))

const distancia = (a: Color, b: Color): number => {
	let otros = canales(b)
	return Math.hypot(...canales(a).map((canal, i) => canal - otros[i]))
}

// Uno que no está en la lista se llama como el más parecido.
export const nombreDeColor = (color: Color): string => (
	FILAMENTOS.reduce((cerca, otro) => distancia(color, otro.color) < distancia(color, cerca.color) ? otro : cerca).nombre
)

// Una bolita con los colores de la pieza, de abajo para arriba como en la pieza.
export const muestra = (colores: Color[]): string => {
	let paso = 100 / colores.length
	return `linear-gradient(to top, ${colores.map((color, i) => `${color} ${i * paso}% ${(i + 1) * paso}%`).join(", ")})`
}
