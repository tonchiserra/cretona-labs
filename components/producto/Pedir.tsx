"use client"

import boton from "@/components/catalogo/Boton.module.css"
import { LinkDeWhatsapp } from "@/components/catalogo/Pedido"
import { useProductoEnEscena } from "./contexto"

const enMinuscula = (texto: string): string => texto.charAt(0).toLocaleLowerCase("es-AR") + texto.slice(1)

// El segundo renglón del cierre: la combinación que quedó elegida.
export const Elegida = () => {
	let { combinaciones, elegida } = useProductoEnEscena()
	return combinaciones.length > 1 && <i>en {enMinuscula(combinaciones[elegida].nombre)}</i>
}

export const Pedir = ({ numero }: { numero: string }) => {
	let { mensaje } = useProductoEnEscena()
	return <LinkDeWhatsapp numero={numero} mensaje={mensaje} className={`${boton.boton} ${boton.pedir}`}>Pedir por WhatsApp</LinkDeWhatsapp>
}
