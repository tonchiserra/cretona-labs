"use client"

import { createContext, useContext, useEffect, useEffectEvent } from "react"
import type { Color } from "@/lib/catalogo/colores"
import type { Escena } from "@/lib/catalogo/guion"
import type { Combinacion } from "@/lib/catalogo/tipos"
import type { EscenaDeProducto } from "@/lib/tres/producto"

export type Contexto = {
	nombre: string
	slug: string
	combinaciones: Combinacion[]
	elegida: number
	elegir: (cual: number) => void
	mensaje: string
	guion: Escena[]
	// Uno por escena, en el mismo orden que el guion.
	fondos: Color[]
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
