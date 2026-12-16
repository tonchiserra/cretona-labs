"use client"

import { useEffect, useRef, useState } from "react"
import { COLOR_DE_CAPA } from "@/lib/colores"
import { cotizar, type Cotizacion, type IdCapa } from "@/lib/cotizador"
import { FLORERO } from "@/lib/formas"
import { pesos } from "@/lib/numeros"
import Bloque, { Escenario } from "./Bloque"
import Cifra from "./Cifra"
import cotizador from "./Cotizador.module.css"
import { FotoFlorero } from "./Foto"
import Pieza from "./Pieza"
import styles from "./Vitrina.module.css"

type Props = {
	// Null mientras falte algún dato: un precio a medias sería mentira.
	cotizacion: Cotizacion | null
	falta: string
	sinContar: string[]
}

// Corrido a la izquierda, para dejarle lugar a la lista.
const CENTRO = 0.28

const SIN_CAPAS = cotizar(
	{ gramos: 0, horas: 0, minutosDeMano: 0, extras: 0, gananciaPct: 0 },
	{ precioKilo: null, precioKwh: null, valorHora: null, precioMaquina: 0, vidaUtilHoras: 1, consumoWatts: 0, fallasPct: 0, comisionPct: 0 }
).capas

// "a, b y c"
const enumerar = (cosas: string[]) => new Intl.ListFormat("es-AR", { type: "conjunction" }).format(cosas)

// El precio como pieza impresa: cada costo ocupa en el florero la parte que ocupa en el precio.
const Vitrina = ({ cotizacion, falta, sinContar }: Props) => {
	let vidriera = useRef<HTMLDivElement>(null)
	let [resaltada, setResaltada] = useState<IdCapa | null>(null)
	let [aLaVista, setALaVista] = useState(true)

	// En el celu, cuando la vidriera se va de pantalla el precio te acompaña abajo.
	useEffect(() => {
		let observador = new IntersectionObserver(([{ isIntersecting }]) => setALaVista(isIntersecting), { rootMargin: "-90px 0px 0px" })
		observador.observe(vidriera.current!)
		return () => observador.disconnect()
	}, [])

	let { capas, precio, ganancia } = cotizacion ?? { capas: SIN_CAPAS, precio: 0, ganancia: 0 }
	let cortes = capas.map((_, i) => {
		let hasta = capas.slice(0, i + 1).reduce((total, { monto }) => total + monto, 0)
		return FLORERO.alturaPara(precio > 0 ? hasta / precio : 0)
	})

	return (
		<div className={cotizador.vitrina} ref={vidriera}>
			<Bloque>
				<div className={styles.vidriera}>
					{cotizacion ? (
						<Cifra viva className={styles.cifra} valor={pesos(precio)}>y te quedan {pesos(ganancia)} de ganancia.</Cifra>
					) : (
						<Cifra viva className={styles.cifra} valor="$0">{falta}</Cifra>
					)}
					{sinContar.length > 0 && (
						<p className={styles.ojo}>Ojo: todavía no cuenta {enumerar(sinContar)}. Se carga en Tus costos.</p>
					)}

					<Escenario className={styles.florero}>
						<Pieza
							tipo="florero"
							centro={CENTRO}
							cortes={cortes}
							resaltada={resaltada ? capas.findIndex(({ id }) => id === resaltada) : -1}
						>
							<FotoFlorero capas={capas} cortes={cortes} />
						</Pieza>
					</Escenario>

					{cotizacion && (
						<ul className={styles.capas} aria-label="Qué hay adentro del precio">
							{capas.filter(({ monto }) => monto > 0).toReversed().map(({ id, nombre, monto }) => (
								<li
									key={id}
									data-apagada={resaltada !== null && resaltada !== id}
									onPointerEnter={() => setResaltada(id)}
									onPointerLeave={() => setResaltada(null)}
								>
									<i style={{ background: COLOR_DE_CAPA[id] }} />
									<span>{nombre}</span>
									<strong>{pesos(monto)}</strong>
								</li>
							))}
						</ul>
					)}
				</div>
			</Bloque>

			{/* Repite lo de arriba para quien mira; a un lector de pantalla ya se lo dijo la cifra. */}
			<p className={styles.acompaniante} data-acompania data-visible={!aLaVista} aria-hidden="true">
				<strong>{pesos(precio)}</strong>
				<span>{cotizacion ? `${pesos(ganancia)} de ganancia` : falta}</span>
			</p>
		</div>
	)
}

// Mismo layout que el cotizador: la vidriera viaja una sola vez y aterriza donde se va a quedar.
export const CotizadorCargando = () => (
	<div className={cotizador.cotizador}>
		<Vitrina cotizacion={null} falta="Buscando tus costos." sinContar={[]} />
		<div className={cotizador.datos}>
			<h2>La pieza</h2>
		</div>
	</div>
)

export default Vitrina
