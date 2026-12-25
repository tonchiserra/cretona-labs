"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { linkDeWhatsapp, MENSAJE_GENERAL } from "@/lib/catalogo/whatsapp"

// Qué dice el mensaje de WhatsApp en este momento. La página de producto lo cambia al elegir una combinación
// y lo usan todos los links, también el del header: se puede pedir desde cualquier parte.
const Pedido = createContext<{ mensaje: string, anunciar: (mensaje: string) => void }>({ mensaje: MENSAJE_GENERAL, anunciar: () => {} })

export const PedidoProvider = ({ children }: { children: ReactNode }) => {
	let [mensaje, anunciar] = useState(MENSAJE_GENERAL)
	return <Pedido value={{ mensaje, anunciar }}>{children}</Pedido>
}

export const useAnunciarPedido = (mensaje: string) => {
	let { anunciar } = useContext(Pedido)
	useEffect(() => {
		anunciar(mensaje)
		return () => anunciar(MENSAJE_GENERAL)
	}, [anunciar, mensaje])
}

type Props = {
	numero: string
	// Para que el link ya salga bien del servidor, antes de que cargue el JavaScript.
	mensaje?: string
	children: ReactNode
	className?: string
}

// Sin número cargado no muestra nada.
export const LinkDeWhatsapp = ({ numero, mensaje, children, className }: Props) => {
	let { mensaje: actual } = useContext(Pedido)
	let href = linkDeWhatsapp(numero, mensaje ?? actual)
	return href && <a href={href} target="_blank" rel="noopener" className={className}>{children}</a>
}
