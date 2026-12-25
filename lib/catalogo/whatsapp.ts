type Pedido = {
	nombre: string
	// Como la escribió el panel: "Crema con pie bordó".
	combinacion?: string
	url: string
}

const enMinuscula = (texto: string): string => texto.charAt(0).toLocaleLowerCase("es-AR") + texto.slice(1)

export const mensajeDePedido = ({ nombre, combinacion, url }: Pedido): string => (
	`¡Hola! Quiero pedir ${nombre}${combinacion ? ` en ${enMinuscula(combinacion)}` : ""}.\n${url}`
)

export const MENSAJE_GENERAL = "¡Hola! Vengo de la web y quiero hacerte una consulta."

// Null si todavía no se cargó el número: mejor sin botón que con uno que no anda.
export const linkDeWhatsapp = (numero: string, mensaje: string = MENSAJE_GENERAL): string | null => (
	numero ? `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}` : null
)
