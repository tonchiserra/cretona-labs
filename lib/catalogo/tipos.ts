import type { Color } from "./colores"

// Lo que se ve del catálogo. Los archivos ya vienen con la dirección completa.
export type Parte = {
	nombre: string
	modelo: string
	// Cuartos de vuelta en X, Y y Z.
	giro: [number, number, number]
	// A qué altura va apoyada, en mm.
	altura: number
	superficie: number
}

export type Combinacion = {
	nombre: string
	// Uno por parte, en el mismo orden.
	colores: Color[]
	foto: string
}

export type Textos = {
	impresion: string
	cerca: string
	partes: string
	medidas: string
	colores: string
}

// En mm, de la pieza armada.
export type Medidas = { ancho: number, alto: number, profundo: number }

export type Producto = {
	id: string
	slug: string
	nombre: string
	frase: string
	// Null es "Consultanos el precio".
	precio: number | null
	publicado: boolean
	// Vacío usa el texto que trae el código.
	textos: Textos
	// Null solo en un borrador que todavía no tiene modelo.
	medidas: Medidas | null
	partes: Parte[]
	combinaciones: Combinacion[]
}

export type Banner = {
	titulo: string
	// El segundo renglón, en DM Serif.
	acento: string
	texto: string
	// Los dos vacíos: no hay botón.
	boton: string
	enlace: string
	// Null muestra un placeholder de la marca.
	imagen: string | null
	imagenAlt: string
}

export type LugarDeBanner = "principal" | "secundario"

// Vacío es que no está cargado, y no se muestra.
export type Ajustes = { whatsapp: string, instagram: string, demora: string }
