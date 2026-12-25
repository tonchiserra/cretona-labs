"use client"

import { useId, useRef, useState, useTransition, type CSSProperties, type FormEvent } from "react"
import { guardarCostos, type Resultado } from "@/app/admin/(panel)/acciones"
import { cotizar } from "@/lib/cotizador"
import type { CostosGuardados } from "@/lib/datos"
import { leerNumero, paraCampo } from "@/lib/numeros"
import { useLoYaEscrito } from "@/lib/usarLoYaEscrito"
import boton from "./Boton.module.css"
import CampoNumero from "./CampoNumero"
import styles from "./Cotizador.module.css"
import Vitrina from "./Vitrina"

const PIEZA_VACIA = { gramos: "", horas: "", minutos: "", mano: "", extras: "" }
const GANANCIA_MAXIMA = 300

const comoTexto = (costos: CostosGuardados) => ({
	precioKilo: paraCampo(costos.precioKilo),
	precioKwh: paraCampo(costos.precioKwh),
	valorHora: paraCampo(costos.valorHora),
	precioMaquina: paraCampo(costos.precioMaquina),
	vidaUtilHoras: paraCampo(costos.vidaUtilHoras),
	consumoWatts: paraCampo(costos.consumoWatts),
	fallasPct: paraCampo(costos.fallasPct),
	comisionPct: paraCampo(costos.comisionPct)
})

const Cotizador = ({ guardados }: { guardados: CostosGuardados }) => {
	let prefijo = useId()
	let [pieza, setPieza] = useState(PIEZA_VACIA)
	let [costos, setCostos] = useState(() => comoTexto(guardados))
	let [gananciaPct, setGananciaPct] = useState(guardados.gananciaPct)
	let control = useRef<HTMLInputElement>(null)
	useLoYaEscrito(control, String(gananciaPct), valor => setGananciaPct(Number(valor)))
	// Fijo desde que se abre: si no, al guardar por primera vez se cerraría solo y taparía el aviso.
	let [faltabanCostos] = useState(guardados.precioKilo === null)
	let [resultado, setResultado] = useState<Resultado | null>(null)
	let [pendiente, arrancar] = useTransition()

	let numero = (texto: string) => leerNumero(texto) ?? 0
	let gramos = numero(pieza.gramos)
	let precioKilo = leerNumero(costos.precioKilo)
	let vidaUtilHoras = numero(costos.vidaUtilHoras)
	let comisionPct = numero(costos.comisionPct)

	let cotizacion = cotizar(
		{
			gramos,
			horas: numero(pieza.horas) + numero(pieza.minutos) / 60,
			minutosDeMano: numero(pieza.mano),
			extras: numero(pieza.extras),
			gananciaPct
		},
		{
			precioKilo,
			precioKwh: leerNumero(costos.precioKwh),
			valorHora: leerNumero(costos.valorHora),
			precioMaquina: numero(costos.precioMaquina),
			// Mientras se edita puede quedar en cero: se topea para no dividir por nada.
			vidaUtilHoras: Math.max(vidaUtilHoras, 1),
			consumoWatts: numero(costos.consumoWatts),
			fallasPct: Math.min(numero(costos.fallasPct), 100),
			comisionPct: Math.min(comisionPct, 99)
		}
	)

	// Sin gramos o sin el precio del kilo, cualquier precio sería mentira.
	let hayPrecio = gramos > 0 && Boolean(precioKilo)
	let falta = !precioKilo ? "Falta el precio del kilo." : "Falta la pieza."

	let sinContar = !hayPrecio ? [] : [
		leerNumero(costos.precioKwh) === null && "la luz",
		leerNumero(costos.valorHora) === null && "tu tiempo"
	].filter(cosa => cosa !== false)

	let cambiarPieza = (campo: keyof typeof pieza) => (valor: string) => setPieza(previa => ({ ...previa, [campo]: valor }))
	let cambiarCosto = (campo: keyof typeof costos) => (valor: string) => {
		setResultado(null)
		setCostos(previos => ({ ...previos, [campo]: valor }))
	}

	let guardar = (evento: FormEvent<HTMLFormElement>) => {
		evento.preventDefault()
		let datos = new FormData(evento.currentTarget)
		datos.set("gananciaPct", String(gananciaPct))
		arrancar(async () => {
			setResultado(await guardarCostos(datos).catch(() => ({
				error: "No pude conectarme. Fijate la conexión y probá de nuevo."
			})))
		})
	}

	return (
		<div className={styles.cotizador}>
			<Vitrina cotizacion={hayPrecio ? cotizacion : null} falta={falta} sinContar={sinContar} />

			<div className={styles.datos}>
				<section aria-labelledby={`${prefijo}-pieza`}>
					<h2 id={`${prefijo}-pieza`}>La pieza</h2>
					<div className={styles.casilleros}>
						<CampoNumero nombre="gramos" etiqueta="Filamento" despues="g" valor={pieza.gramos} alCambiar={cambiarPieza("gramos")} ayuda="Contando los soportes." />
						<fieldset className={styles.tiempo}>
							<legend>Impresión</legend>
							<div>
								<CampoNumero suelto nombre="horas" etiqueta="Horas de impresión" despues="h" valor={pieza.horas} alCambiar={cambiarPieza("horas")} />
								<CampoNumero suelto nombre="minutos" etiqueta="Minutos de impresión" despues="min" valor={pieza.minutos} alCambiar={cambiarPieza("minutos")} />
							</div>
							<p>Lo que dice el slicer.</p>
						</fieldset>
						<CampoNumero nombre="mano" etiqueta="Tu tiempo" despues="min" valor={pieza.mano} alCambiar={cambiarPieza("mano")} ayuda="Lijar, pegar, embalar." />
						<CampoNumero nombre="extras" etiqueta="Extras" antes="$" valor={pieza.extras} alCambiar={cambiarPieza("extras")} ayuda="Caja, sticker, cable, foco." />

						<div className={styles.ganancia}>
							<label htmlFor={`${prefijo}-ganancia`}>Ganancia sobre el costo</label>
							<output htmlFor={`${prefijo}-ganancia`}>{gananciaPct} %</output>
							<input
								ref={control}
								id={`${prefijo}-ganancia`}
								type="range"
								min={0}
								max={GANANCIA_MAXIMA}
								step={5}
								value={gananciaPct}
								style={{ "--avance": gananciaPct / GANANCIA_MAXIMA } as CSSProperties}
								aria-valuetext={`${gananciaPct} por ciento`}
								onChange={({ target }) => setGananciaPct(Number(target.value))}
							/>
						</div>
					</div>
				</section>

				<details className={styles.costos} open={faltabanCostos}>
					<summary>
						<span>Tus costos</span>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
					</summary>
					<form onSubmit={guardar} aria-label="Tus costos">
						<p>Se cargan una vez y sirven para todas las piezas.</p>
						<div className={styles.casilleros}>
							<CampoNumero chico nombre="precioKilo" etiqueta="Filamento" antes="$" despues="/kg" valor={costos.precioKilo} alCambiar={cambiarCosto("precioKilo")} />
							<CampoNumero chico nombre="precioKwh" etiqueta="Luz" antes="$" despues="/kWh" valor={costos.precioKwh} alCambiar={cambiarCosto("precioKwh")} ayuda="Está en la factura." />
							<CampoNumero chico nombre="valorHora" etiqueta="Tu trabajo" antes="$" despues="/h" valor={costos.valorHora} alCambiar={cambiarCosto("valorHora")} ayuda="En cero, lo estás regalando." />
							<CampoNumero chico nombre="comisionPct" etiqueta="Comisión de venta" despues="%" valor={costos.comisionPct} alCambiar={cambiarCosto("comisionPct")} ayuda="De la plataforma o el medio de pago." />
							<CampoNumero chico nombre="precioMaquina" etiqueta="Impresora" antes="$" valor={costos.precioMaquina} alCambiar={cambiarCosto("precioMaquina")} />
							<CampoNumero chico nombre="vidaUtilHoras" etiqueta="Vida útil" despues="h" valor={costos.vidaUtilHoras} alCambiar={cambiarCosto("vidaUtilHoras")} ayuda="Horas en las que repartís lo que salió." />
							<CampoNumero chico nombre="consumoWatts" etiqueta="Consumo" despues="W" valor={costos.consumoWatts} alCambiar={cambiarCosto("consumoWatts")} ayuda="Estimado para la A1 con PLA." />
							<CampoNumero chico nombre="fallasPct" etiqueta="Fallas" despues="%" valor={costos.fallasPct} alCambiar={cambiarCosto("fallasPct")} ayuda="Para cubrir lo que sale mal." />
						</div>
						<div className={styles.guardar}>
							<button type="submit" className={boton.boton} disabled={pendiente}>Guardar costos</button>
							<p role="status">{resultado && (resultado.error ?? "Costos guardados.")}</p>
						</div>
					</form>
				</details>
			</div>
		</div>
	)
}

export default Cotizador
