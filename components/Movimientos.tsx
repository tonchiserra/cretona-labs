"use client"

import { ViewTransition } from "react"
import type { Movimiento } from "@/lib/datos"
import { pesos } from "@/lib/numeros"
import { useAnotador } from "./Anotador"
import Flecha from "./Flecha"
import styles from "./Movimientos.module.css"

type Props = {
	movimientos: Movimiento[]
	total: number
}

// Con fecha en UTC y formato en UTC, la zona horaria no puede correr el día.
const MES = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" })
const DIA = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", timeZone: "UTC" })

const enMayuscula = (texto: string) => texto[0].toUpperCase() + texto.slice(1)

const Movimientos = ({ movimientos, total }: Props) => {
	let { abrir } = useAnotador()
	let meses = Map.groupBy(movimientos, ({ fecha }) => fecha.slice(0, 7))

	return (
		<section className={styles.seccion} aria-labelledby="titulo-movimientos">
			<h2 id="titulo-movimientos" className={styles.titulo}>Movimientos</h2>

			<div className={styles.meses}>
				{movimientos.length === 0 && (
					<p className={styles.vacio}>Anotá lo primero que gastaste o cobraste y arrancamos la cuenta.</p>
				)}

				{[...meses].map(([mes, delMes]) => (
					<div key={mes} className={styles.mes}>
						<h3>{enMayuscula(MES.format(new Date(`${mes}-01`)))}</h3>
						<ul>
							{delMes.map(movimiento => (
								<ViewTransition key={movimiento.id} enter="fila" exit="fila" update="fila" default="none">
									<li>
										<button type="button" className={styles.fila} onClick={({ currentTarget }) => abrir(currentTarget, movimiento)}>
											<Flecha tipo={movimiento.tipo} />
											<span className={styles.textos}>
												<span className="oculto">Corregir: </span>
												<span className={styles.detalle}>{movimiento.detalle}</span>
												<time dateTime={movimiento.fecha}>{enMayuscula(DIA.format(new Date(movimiento.fecha)))}</time>
											</span>
											<span className={styles.monto}>
												{movimiento.tipo === "ingreso" ? `+${pesos(movimiento.monto)}` : pesos(-movimiento.monto)}
											</span>
										</button>
									</li>
								</ViewTransition>
							))}
						</ul>
					</div>
				))}

				{total > movimientos.length && (
					<p className={styles.vacio}>Ves los últimos {movimientos.length} de {total}. El saldo los cuenta a todos.</p>
				)}
			</div>
		</section>
	)
}

export default Movimientos
