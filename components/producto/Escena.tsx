"use client"

import Image from "next/image"
import { useRef, ViewTransition, type CSSProperties, type PointerEvent, type ReactNode } from "react"
import { FOTO, type Caja, type IdDeEscena } from "@/lib/catalogo/guion"
import { useProductoEnEscena } from "./contexto"
import styles from "./Escenario.module.css"

const enVariables = (caja: Caja, sufijo: string) => Object.fromEntries(
	Object.entries(caja).map(([lado, valor]) => [`--${lado}-${sufijo}`, valor.toFixed(4)])
)

type Props = {
	id: IdDeEscena
	children: ReactNode
}

// Una escena: la foto de la pieza por si no hay 3D y, por al lado, el contenido.
const Escena = ({ id, children }: Props) => {
	let { nombre, slug, combinaciones, elegida, guion, girar } = useProductoEnEscena()
	let desde = useRef<number>(null)
	let i = guion.findIndex(escena => escena.id === id)
	let { dura, lado, ancha, angosta } = guion[i]
	let combinacion = combinaciones[elegida]
	let esPortada = id === "portada"

	let agarrar = ({ clientX, currentTarget, pointerId }: PointerEvent) => {
		desde.current = clientX
		currentTarget.setPointerCapture(pointerId)
	}
	let arrastrar = ({ clientX }: PointerEvent) => {
		if (desde.current === null) return
		girar(clientX - desde.current)
		desde.current = clientX
	}
	let soltar = () => { desde.current = null }

	let foto = combinacion && (
		<Image
			src={combinacion.foto}
			alt={esPortada ? `${nombre}${combinaciones.length > 1 ? `, ${combinacion.nombre}` : ""}` : ""}
			width={FOTO.ancho}
			height={FOTO.alto}
			unoptimized
			draggable={false}
			// Es el mismo archivo en todas las escenas: se baja una sola vez.
			loading="eager"
			fetchPriority={esPortada ? "high" : "auto"}
			className={styles.foto}
		/>
	)

	return (
		<section
			data-escena={id}
			// Arriba de la portada el header va transparente.
			data-fondo={esPortada ? "muro" : undefined}
			data-lado={lado}
			className={styles.escena}
			style={{ "--dura": dura, ...enVariables(ancha, "ancha"), ...enVariables(angosta, "angosta") } as CSSProperties}
		>
			<div className={styles.cuadro}>
				<div className={styles.caja} onPointerDown={agarrar} onPointerMove={arrastrar} onPointerUp={soltar} onPointerCancel={soltar}>
					{esPortada ? <ViewTransition name={`pieza-${slug}`} share="pieza" default="none">{foto}</ViewTransition> : foto}
				</div>
				{children}
			</div>
		</section>
	)
}

export default Escena
