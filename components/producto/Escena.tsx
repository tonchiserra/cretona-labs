"use client"

import Image from "next/image"
import { useRef, useState, ViewTransition, type CSSProperties, type PointerEvent, type ReactNode } from "react"
import Techo from "@/components/catalogo/Techo"
import { chocan } from "@/lib/catalogo/colores"
import { FOTO, type Caja, type IdDeEscena } from "@/lib/catalogo/guion"
import { useProductoEnEscena } from "./contexto"
import styles from "./Escenario.module.css"

const enVariables = (caja: Caja, sufijo: string) => Object.fromEntries(
	Object.entries(caja).map(([lado, valor]) => [`--${lado}-${sufijo}`, valor.toFixed(4)])
)

// La hoja de cretona entera, sin el corte de la C. Sale del manual de marca.
const HOJA = "M197.75 2.25Q170.74 18.17 157.66 0Q127.53 20.75 110.09 1.11Q83.2 29.54 59.38 14.01Q46.77 50.56 18.07 47.68Q24.65 83.53 0 94.92Q22.35 118.35 9.22 138.77Q35.14 148.77 31.25 168.75Q51.23 164.86 61.23 190.78Q81.65 177.65 105.08 200Q116.47 175.35 152.32 181.93Q149.44 153.23 185.99 140.62Q170.46 116.8 198.89 89.91Q179.25 72.47 200 42.34Q181.83 29.26 197.75 2.25Z"

type Props = {
	id: IdDeEscena
	children: ReactNode
}

// Una escena: su color, la foto de la pieza por si no hay 3D y, por al lado, el contenido.
const Escena = ({ id, children }: Props) => {
	let { nombre, slug, combinaciones, elegida, guion, fondos, girar } = useProductoEnEscena()
	let desde = useRef<number>(null)
	let i = guion.findIndex(escena => escena.id === id)
	let { dura, lado, ancha, angosta } = guion[i]
	let combinacion = combinaciones[elegida]
	let esPortada = id === "portada"

	// Al elegir otra combinación, el color nuevo sale de atrás de la pieza con forma de hoja. Si los dos chocan no
	// se pueden ver juntos, y se funden.
	let fondo = fondos[i]
	let [cambio, anotar] = useState({ fondo, previo: fondo })
	if (cambio.fondo !== fondo) anotar({ fondo, previo: cambio.fondo })
	let brota = id === "colores" && cambio.previo !== cambio.fondo && !chocan(cambio.previo, cambio.fondo)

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
			data-fondo={fondo}
			data-brota={brota || undefined}
			data-lado={lado}
			className={styles.escena}
			style={{ "--dura": dura, ...enVariables(ancha, "ancha"), ...enVariables(angosta, "angosta") } as CSSProperties}
		>
			{esPortada && (
				<ViewTransition name={`fondo-${slug}`} share="fondo" default="none">
					<div className={styles.fondo} />
				</ViewTransition>
			)}
			{brota && (
				<div className={styles.telon}>
					<svg key={fondo} className={styles.brote} aria-hidden="true">
						<path d={HOJA} />
					</svg>
				</div>
			)}
			<div className={styles.cuadro}>
				<div className={styles.caja} onPointerDown={agarrar} onPointerMove={arrastrar} onPointerUp={soltar} onPointerCancel={soltar}>
					{esPortada ? <ViewTransition name={`pieza-${slug}`} share="pieza" default="none">{foto}</ViewTransition> : foto}
				</div>
				{children}
			</div>
			<Techo className={styles.techo} />
		</section>
	)
}

export default Escena
