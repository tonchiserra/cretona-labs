"use client"

import { useRef } from "react"
import { capasDe } from "@/lib/catalogo/guion"
import { useAlDibujar } from "./contexto"
import { entero } from "./textos"
import styles from "./Contador.module.css"

// Cuántas capas van, a la par de lo que se ve impreso. Sin 3D queda el total.
const Contador = ({ alto }: { alto: number }) => {
	let numero = useRef<HTMLSpanElement>(null)
	let total = capasDe(alto)

	useAlDibujar(pieza => {
		let texto = entero(Math.round(pieza.ver().impresa * total))
		if (numero.current && numero.current.textContent !== texto) numero.current.textContent = texto
	})

	return (
		<div className={styles.contador}>
			<span ref={numero} className={styles.numero} aria-hidden="true">{entero(total)}</span>
			<p>
				<span className="oculto">{entero(total)} </span>
				capas de 0,2 mm
			</p>
		</div>
	)
}

export default Contador
