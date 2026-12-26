"use client"

import { createContext, useContext, useEffect, useEffectEvent } from "react"
import type { Color } from "@/lib/catalogo/colores"
import type { Escena } from "@/lib/catalogo/guion"
import type { EscenaDeProducto } from "@/lib/tres/producto"

export type Contexto = {
	nombre: string
	slug: string
	// Los nombres, de abajo para arriba.
	partes: string[]
	// Con qué color quedó cada parte.
	colores: Color[]
	pintar: (parte: number, color: Color) => void
	// Los que hay. El resto está agotado.
	disponibles: Color[]
	// Cómo se dice lo elegido: "Azul cobalto con pie en blanco". Vacío si no hay ningún color para pedir.
	comoQuedo: string
	// La que se ve si no hay 3D, con los colores con los que se muestra.
	foto: string | null
	mensaje: string
	guion: Escena[]
	// Gira la pieza con el dedo o el mouse. "cuanto" son los píxeles que se movió.
	girar: (cuanto: number) => void
	// Avisa cada vez que se dibuja la pieza. Devuelve cómo dejar de escuchar.
	escuchar: (oyente: Oyente) => () => void
}

export type Oyente = (pieza: EscenaDeProducto) => void

export const ProductoEnEscena = createContext<Contexto | null>(null)

export const useProductoEnEscena = (): Contexto => {
	let contexto = useContext(ProductoEnEscena)
	if (!contexto) throw new Error("Esto va adentro de <Escenario>")
	return contexto
}

// Para lo que acompaña a la pieza cuadro por cuadro. Escribe directo en la página, sin pasar por React.
export const useAlDibujar = (oyente: Oyente) => {
	let { escuchar } = useProductoEnEscena()
	let alDibujar = useEffectEvent(oyente)
	useEffect(() => escuchar(pieza => alDibujar(pieza)), [escuchar])
}
