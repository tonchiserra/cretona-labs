"use client"

import Image from "next/image"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import type { Foto } from "@/lib/catalogo/tipos"
import styles from "./Fotos.module.css"

type Props = { nombre: string, fotos: Foto[] }

// Las fotos sacadas con la cámara, enteras y una al lado de la otra.
const Fotos = ({ nombre, fotos }: Props) => {
	let tira = useRef<HTMLUListElement>(null)
	// Para qué lado queda algo por ver.
	let [queda, setQueda] = useState({ antes: false, despues: false })

	useEffect(() => {
		let lista = tira.current!
		let mirar = () => {
			let resto = lista.scrollWidth - lista.clientWidth
			setQueda({ antes: lista.scrollLeft > 4, despues: lista.scrollLeft < resto - 4 })
		}
		let observador = new ResizeObserver(mirar)
		observador.observe(lista)
		lista.addEventListener("scroll", mirar, { passive: true })
		return () => {
			observador.disconnect()
			lista.removeEventListener("scroll", mirar)
		}
	}, [fotos])

	// De a una: el navegador acomoda solo la que queda.
	let pasar = (hacia: 1 | -1) => {
		let lista = tira.current!
		let bordes = [...lista.children].map(foto => (foto as HTMLElement).offsetLeft - (lista.firstElementChild as HTMLElement).offsetLeft)
		let destino = hacia > 0 ? bordes.find(borde => borde > lista.scrollLeft + 4) : bordes.findLast(borde => borde < lista.scrollLeft - 4)
		if (destino !== undefined) lista.scrollTo({ left: destino, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
	}

	return (
		<section className={styles.fotos} aria-labelledby="titulo-fotos">
			<h2 id="titulo-fotos">Ver fotos reales</h2>
			{(queda.antes || queda.despues) && (
				<div className={styles.pasar}>
					<button type="button" disabled={!queda.antes} onClick={() => pasar(-1)}>Anterior</button>
					<button type="button" disabled={!queda.despues} onClick={() => pasar(1)}>Siguiente</button>
				</div>
			)}
			{/* Con foco, las flechas del teclado la corren. */}
			<ul ref={tira} className={styles.tira} tabIndex={0} aria-label={`Fotos de ${nombre}`}>
				{fotos.map(({ archivo, ancho, alto }, i) => (
					<li key={archivo} style={{ "--proporcion": ancho / alto } as CSSProperties}>
						<Image src={archivo} alt={`${nombre}, foto ${i + 1} de ${fotos.length}`} width={ancho} height={alto} sizes="(min-width: 60rem) 60rem, 90vw" />
					</li>
				))}
			</ul>
		</section>
	)
}

export default Fotos
