export const COLORES = ["hueso", "berenjena", "petroleo", "coral"] as const

export type Color = typeof COLORES[number]

export const HEX: Record<Color, string> = {
	hueso: "#f3ecdd",
	berenjena: "#2a1640",
	petroleo: "#1f5f63",
	coral: "#f2735e"
}

export const NOMBRE_DE_COLOR: Record<Color, string> = {
	hueso: "Hueso",
	berenjena: "Berenjena",
	petroleo: "Petróleo",
	coral: "Coral"
}

// Regla del manual: petróleo y berenjena nunca van uno sobre el otro.
export const chocan = (a: Color, b: Color): boolean => (
	(a === "petroleo" && b === "berenjena") || (a === "berenjena" && b === "petroleo")
)
