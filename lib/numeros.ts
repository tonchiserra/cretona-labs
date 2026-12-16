const ENTERO = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 })
const CON_DECIMALES = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 })

// Entiende lo que uno escribe acá: "851.900", "$ 1.250,50", "12,5" o "12.5".
// Devuelve null si está vacío o no es un número.
export const leerNumero = (texto: string): number | null => {
	let limpio = texto.replace(/[\s$%]/g, "")
	if (!limpio) return null

	if (limpio.includes(",")) {
		// Con coma no hay duda: los puntos son miles.
		limpio = limpio.replaceAll(".", "").replace(",", ".")
	} else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(limpio)) {
		limpio = limpio.replaceAll(".", "")
	}

	return /^\d+(\.\d*)?$|^\.\d+$/.test(limpio) ? Number(limpio) : null
}

// "$851.900", y con el signo menos de verdad (−) cuando es negativo.
export const pesos = (monto: number): string => {
	let redondo = Math.round(monto)
	return `${redondo < 0 ? "−" : ""}$${ENTERO.format(Math.abs(redondo))}`
}

// Para dejar prolijo un campo: 851900 → "851.900".
export const paraCampo = (valor: number | null): string => {
	return valor === null ? "" : CON_DECIMALES.format(valor)
}

// Suma en centavos para no arrastrar errores de coma flotante.
export const restarPlata = (a: number, b: number): number => {
	return (Math.round(a * 100) - Math.round(b * 100)) / 100
}
