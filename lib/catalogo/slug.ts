const LARGO = 60

// "Lámpara Ñandú 2" → "lampara-nandu-2". Lo que no tiene letras ni números termina en "pieza".
export const slugDe = (nombre: string): string => (
	nombre
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.slice(0, LARGO)
		.replace(/^-+|-+$/g, "") || "pieza"
)
