type Pedido = {
	nombre: string
	// Como la escribió el panel: "Crema con pie bordó".
	combinacion?: string
	// Si la web no muestra el precio, el mensaje lo pregunta.
	sinPrecio?: boolean
	url: string
}

const enMinuscula = (texto: string): string => texto.charAt(0).toLocaleLowerCase("es-AR") + texto.slice(1)

export const mensajeDePedido = ({ nombre, combinacion, sinPrecio, url }: Pedido): string => (
	`¡Hola! Quiero pedir esta pieza: ${nombre}${combinacion ? `, en ${enMinuscula(combinacion)}` : ""}.${sinPrecio ? " ¿Me pasás el precio?" : ""}\n${url}`
)

export const MENSAJE_GENERAL = "¡Hola! Vi la web de Cretona Labs y tengo una consulta."

// Null si todavía no se cargó el número: mejor sin botón que con uno que no anda.
export const linkDeWhatsapp = (numero: string, mensaje: string = MENSAJE_GENERAL): string | null => (
	numero ? `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}` : null
)
