import type { Color } from "./colores"
import type { PiezaEnPortada } from "./portada"

// Lo que se ve del catálogo. Los archivos ya vienen con la dirección completa.
export type Parte = {
	nombre: string
	modelo: string
	// Cuartos de vuelta en X, Y y Z.
	giro: [number, number, number]
	// A qué altura va apoyada, en mm.
	altura: number
	superficie: number
	// Con el que se muestra. En la página se puede elegir otro.
	color: Color
}

// Las que se sacan con la cámara, no la que dibuja el panel.
export type Foto = {
	archivo: string
	// En píxeles.
	ancho: number
	alto: number
}

export type Textos = {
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
	// Sale tachado al lado del precio. Null es que no hay oferta.
	precioAnterior: number | null
	publicado: boolean
	// Vacío usa el texto que trae el código.
	textos: Textos
	// Null solo en un borrador que todavía no tiene modelo.
	medidas: Medidas | null
	// De abajo para arriba.
	partes: Parte[]
	// La que dibuja el panel, con los colores de las partes. Null si todavía no tiene modelo.
	foto: string | null
	// Las reales.
	fotos: Foto[]
}

export type Banner = {
	titulo: string
	// Sigue al título, en el mismo renglón.
	acento: string
	texto: string
	// Los dos vacíos: no hay botón.
	boton: string
	enlace: string
	// Null muestra una escena de estudio.
	imagen: string | null
	imagenAlt: string
}

export type LugarDeBanner = "principal" | "secundario"

// Las fotos de la escena, que hace el panel. "carpeta" trae la dirección completa.
export type EscenaDePortada = { carpeta: string, piezas: PiezaEnPortada[] }

// Vacío es que no está cargado, y no se muestra.
export type Ajustes = {
	whatsapp: string
	instagram: string
	demora: string
	// Los filamentos que hay. Los demás salen agotados.
	colores: Color[]
}
