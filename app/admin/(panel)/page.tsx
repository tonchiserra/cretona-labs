import type { Metadata } from "next"
import { Suspense } from "react"
import Anotador, { BotonAnotar } from "@/components/Anotador"
import Bloque, { Escenario } from "@/components/Bloque"
import Cifra from "@/components/Cifra"
import Flecha from "@/components/Flecha"
import { FotoLampara } from "@/components/Foto"
import Movimientos from "@/components/Movimientos"
import Pagina from "@/components/Pagina"
import Pieza from "@/components/Pieza"
import { traerBalance, traerMovimientos } from "@/lib/datos"
import { LAMPARA } from "@/lib/formas"
import { pesos, restarPlata } from "@/lib/numeros"
import styles from "./page.module.css"

export const metadata: Metadata = { title: "Balance" }

const frase = (saldo: number, hayMovimientos: boolean) => {
	if (!hayMovimientos) return "Todavía no anotaste nada."
	if (saldo < 0) return "Te falta esto para salir hecho."
	if (saldo === 0) return "Saliste hecho. Ni un peso arriba ni uno abajo."
	return "Ya recuperaste todo. Esto es ganancia."
}

const Saldo = async () => {
	let { ingresos, egresos } = await traerBalance()
	let saldo = restarPlata(ingresos, egresos)
	let recuperado = egresos === 0 ? 0 : Math.min(ingresos / egresos, 1)
	let porciento = Math.floor(recuperado * 100)
	let prendida = egresos > 0 && saldo >= 0
	let altura = LAMPARA.alturaPara(recuperado)

	return (
		<>
			<Cifra className={styles.cifra} valor={pesos(saldo)}>{frase(saldo, ingresos + egresos > 0)}</Cifra>
			<dl className={styles.totales}>
				<div>
					<Flecha tipo="ingreso" />
					<dt>Entró</dt>
					<dd>{pesos(ingresos)}</dd>
				</div>
				<div>
					<Flecha tipo="egreso" />
					<dt>Salió</dt>
					<dd>{pesos(egresos)}</dd>
				</div>
			</dl>
			<Escenario className={styles.lampara} prendida={prendida}>
				<Pieza tipo="lampara" cortes={[altura]} prendida={prendida}>
					<FotoLampara altura={altura} prendida={prendida} />
				</Pieza>
			</Escenario>
			<p
				className={styles.recuperado}
				role="meter"
				aria-label="Recuperado de lo que pusiste"
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={porciento}
				aria-valuetext={`${porciento} %`}
			>
				<strong>{porciento} %</strong> {prendida ? "recuperado. Por eso está prendida." : "recuperado. Cuando llegues a 100, se prende la lámpara."}
			</p>
		</>
	)
}

const Lista = async () => {
	let { movimientos, total } = await traerMovimientos()
	return <Movimientos movimientos={movimientos} total={total} />
}

const SaldoCargando = () => (
	<>
		<Cifra className={styles.cifra} valor="$…">Haciendo la cuenta.</Cifra>
		<Escenario className={styles.lampara}>
			<div className={styles.silueta}><FotoLampara altura={LAMPARA.alturaPara(0)} /></div>
		</Escenario>
	</>
)

const BalancePage = () => (
	<Pagina>
		<main>
			<h1 className="oculto">Balance</h1>
			<Anotador>
				<Bloque>
					<div className={styles.vidriera}>
						<Suspense fallback={<SaldoCargando />}>
							<Saldo />
						</Suspense>
						<BotonAnotar className={styles.anotar} />
					</div>
				</Bloque>
				<Suspense fallback={<p className={styles.cargando}>Buscando los movimientos…</p>}>
					<Lista />
				</Suspense>
			</Anotador>
		</main>
	</Pagina>
)

export default BalancePage
