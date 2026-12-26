"use client"

import { unstable_rethrow } from "next/navigation"
import { useRef, useState, type CSSProperties, type FormEvent } from "react"
import { guardarAjustes } from "@/app/admin/(panel)/catalogo/acciones"
import { FILAMENTOS, type Color } from "@/lib/catalogo/colores"
import { LARGO, leerAjustes, leerInstagram, leerWhatsapp, mostrarWhatsapp, NO_SE_GUARDO, type Problema } from "@/lib/catalogo/panel"
import type { Ajustes } from "@/lib/catalogo/tipos"
import { linkDeWhatsapp } from "@/lib/catalogo/whatsapp"
import boton from "../Boton.module.css"
import Campo from "./Campo"
import colores from "./ColoresQueHay.module.css"
import { useAlDia } from "./DeNuevo"
import styles from "./Formulario.module.css"
import SinGuardar from "./SinGuardar"

// Los que se escriben.
type Escrito = Exclude<keyof Ajustes, "colores">

const paraMostrar = (ajustes: Ajustes): Ajustes => ({ ...ajustes, whatsapp: mostrarWhatsapp(ajustes.whatsapp) })

const FormAjustes = ({ ajustes: guardados }: { ajustes: Ajustes }) => {
	let formulario = useRef<HTMLFormElement>(null)
	let [ajustes, setAjustes] = useState<Ajustes>(() => paraMostrar(guardados))
	let [base, setBase] = useState(ajustes)
	let [guardadoAca, setGuardadoAca] = useState(false)
	let [guardando, setGuardando] = useState(false)
	let [problema, setProblema] = useState<Problema | null>(null)
	let [exito, setExito] = useState("")

	let numero = leerWhatsapp(ajustes.whatsapp)
	let usuario = leerInstagram(ajustes.instagram)
	// Escrito de otra forma sigue siendo el mismo: no cuenta como cambio.
	let sucio = (numero === null ? ajustes.whatsapp : mostrarWhatsapp(numero)) !== base.whatsapp
		|| (usuario ?? ajustes.instagram) !== base.instagram
		|| ajustes.demora.trim() !== base.demora
		|| ajustes.colores.toSorted().join() !== base.colores.toSorted().join()
	useAlDia(guardados, !guardadoAca && !sucio && !guardando)

	let cambiar = (campo: Escrito) => (valor: string) => {
		setExito("")
		setAjustes(previos => ({ ...previos, [campo]: valor }))
	}

	let marcar = (color: Color, hay: boolean) => {
		setExito("")
		setAjustes(previos => ({ ...previos, colores: hay ? [...previos.colores, color] : previos.colores.filter(otro => otro !== color) }))
	}

	let mostrar = (aviso: Problema) => {
		setProblema(aviso)
		if (aviso.campo) formulario.current?.querySelector<HTMLElement>(`[data-campo="${aviso.campo}"]`)?.focus()
	}

	let guardar = async (evento: FormEvent) => {
		evento.preventDefault()
		setProblema(null)
		setExito("")
		let leidos = leerAjustes(ajustes)
		if (leidos.problema) return mostrar(leidos.problema)

		setGuardando(true)
		try {
			let { error, campo = "" } = await guardarAjustes(leidos.ajustes)
			if (error !== null) return mostrar({ campo, mensaje: error })
			setGuardadoAca(true)
			setBase(paraMostrar(leidos.ajustes))
			setAjustes(paraMostrar(leidos.ajustes))
			setExito("Guardado. Ya se usa en la web.")
		} catch (error) {
			unstable_rethrow(error)
			mostrar({ campo: "", mensaje: NO_SE_GUARDO })
		} finally {
			setGuardando(false)
		}
	}

	let campo = (nombre: Escrito) => ({ campo: nombre, valor: ajustes[nombre], alCambiar: cambiar(nombre), mal: problema?.campo === nombre })
	let link = linkDeWhatsapp(numero ?? "", "Hola, soy yo probando el link de la web.")

	return (
		<form ref={formulario} className={styles.formulario} onSubmit={guardar} aria-label="Ajustes del catálogo" noValidate>
			<div className={styles.campos}>
				<Campo
					grande
					tipo="tel"
					etiqueta="WhatsApp"
					largo={40}
					ejemplo="3476 123456"
					ayuda={numero ? `Se guarda como ${mostrarWhatsapp(numero)}.` : "Código de área y número. El 54 y el 9 los pongo yo."}
					alSalir={() => { if (numero) setAjustes(previos => ({ ...previos, whatsapp: mostrarWhatsapp(numero) })) }}
					{...campo("whatsapp")}
				/>
				{link && <a href={link} target="_blank" rel="noopener" className={`${boton.texto} ${styles.probar}`}>Probar este número en WhatsApp</a>}
				<Campo
					etiqueta="Instagram"
					largo={100}
					ejemplo="cretonalabs"
					ayuda={usuario ? `instagram.com/${usuario}` : "Tu usuario. Vacío, no aparece en la web."}
					{...campo("instagram")}
				/>
				<Campo
					etiqueta="Demora"
					largo={LARGO.demora}
					ejemplo="Tarda unos 5 días"
					ayuda="Va al lado de “Se hace a pedido”. Vacío, no aparece."
					{...campo("demora")}
				/>

				<fieldset className={colores.colores} data-campo="colores">
					<legend>Colores que tenés</legend>
					<p>Los que marques se pueden pedir. Los demás salen en la web como agotados.</p>
					<div className={colores.lista}>
						{FILAMENTOS.map(({ nombre, color }) => (
							<label key={color}>
								<input type="checkbox" checked={ajustes.colores.includes(color)} onChange={({ target }) => marcar(color, target.checked)} />
								<span className={colores.muestra} style={{ "--color": color } as CSSProperties} />
								{nombre}
							</label>
						))}
					</div>
				</fieldset>

				{problema && <p role="alert" className={styles.problema}>{problema.mensaje}</p>}
				<div className={styles.acciones}>
					<button type="submit" className={boton.boton} disabled={guardando}>Guardar</button>
					<p role="status" className={styles.estado}>{guardando ? "Guardando…" : exito || (sucio ? "Hay cambios sin guardar." : "")}</p>
				</div>
			</div>
			<SinGuardar activo={sucio} />
		</form>
	)
}

export default FormAjustes
