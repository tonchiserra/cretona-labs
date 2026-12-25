"use client"

import { LinkDeWhatsapp } from "@/components/catalogo/Pedido"
import { useProductoEnEscena } from "./contexto"
import styles from "./Escenario.module.css"

const enMinuscula = (texto: string): string => texto.charAt(0).toLocaleLowerCase("es-AR") + texto.slice(1)

// El segundo renglón del cierre: la combinación que quedó elegida.
export const Elegida = () => {
	let { combinaciones, elegida } = useProductoEnEscena()
	return combinaciones.length > 1 && <i>en {enMinuscula(combinaciones[elegida].nombre)}</i>
}

export const Pedir = ({ numero }: { numero: string }) => {
	let { mensaje } = useProductoEnEscena()
	return <LinkDeWhatsapp numero={numero} mensaje={mensaje} className={styles.boton}>Pedir por WhatsApp</LinkDeWhatsapp>
}
