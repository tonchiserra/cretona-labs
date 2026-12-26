"use client"

import Image from "next/image"
import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { unstable_rethrow } from "next/navigation"
import { guardarBanner, pedirPermisoDeBanner } from "@/app/admin/(panel)/catalogo/acciones"
import { urlDeArchivo } from "@/lib/catalogo/archivos"
import { LARGO, revisarBanner, type Problema } from "@/lib/catalogo/panel"
import type { Banner, LugarDeBanner } from "@/lib/catalogo/tipos"
import boton from "../Boton.module.css"
import Campo from "./Campo"
import { useAlDia } from "./DeNuevo"
import ElegirArchivo from "./ElegirArchivo"
import styles from "./Formulario.module.css"
import { prepararImagen } from "./imagen"
import SinGuardar from "./SinGuardar"
import { ErrorDelPanel, SE_CORTO, subirArchivo } from "./subir"

type Props = { lugar: LugarDeBanner, titulo: string, ayuda: string, sinImagen: string, banner: Banner }

// Lo que se escribe, aparte de la imagen.
type Textos = Omit<Banner, "imagen">

type Imagen = {
	// Lo que se muestra: la guardada o la recién elegida.
	vista: string
	// La ruta en el bucket. Null si todavía no se subió.
	ruta: string | null
	archivo: Blob | null
}

const abrirImagen = (direccion: string | null): Imagen | null => (
	direccion ? { vista: direccion, ruta: direccion.slice(urlDeArchivo("").length), archivo: null } : null
)

const recortar = (textos: Textos): Textos => ({
	titulo: textos.titulo.trim(),
	acento: textos.acento.trim(),
	texto: textos.texto.trim(),
	boton: textos.boton.trim(),
	enlace: textos.enlace.trim(),
	imagenAlt: textos.imagenAlt.trim()
})

const FormBanner = ({ lugar, titulo, ayuda, sinImagen, banner }: Props) => {
	let { imagen: guardada, ...resto } = banner
	// En la web el título es uno solo: si quedó un segundo renglón de antes, se edita todo junto.
	let inicial = { ...resto, titulo: [resto.titulo, resto.acento].filter(Boolean).join(" "), acento: "" }
	let id = useId()
	let formulario = useRef<HTMLFormElement>(null)
	let [textos, setTextos] = useState<Textos>(inicial)
	let [imagen, setImagen] = useState(() => abrirImagen(guardada))
	let [base, setBase] = useState(() => ({ textos: recortar(inicial), vista: guardada ?? "" }))
	let [guardadoAca, setGuardadoAca] = useState(false)
	let [paso, setPaso] = useState("")
	let [problema, setProblema] = useState<Problema | null>(null)
	let [exito, setExito] = useState("")

	let sucio = JSON.stringify(recortar(textos)) !== JSON.stringify(base.textos) || (imagen?.vista ?? "") !== base.vista

	useAlDia(banner, !guardadoAca && !sucio && !paso)

	// La imagen elegida ocupa memoria hasta que se suelta.
	let vista = imagen?.vista
	useEffect(() => () => { if (vista?.startsWith("blob:")) URL.revokeObjectURL(vista) }, [vista])

	let cambiar = (campo: keyof Textos) => (valor: string) => {
		setExito("")
		setTextos(previos => ({ ...previos, [campo]: valor }))
	}

	let mostrar = (aviso: Problema) => {
		setProblema(aviso)
		if (aviso.campo) formulario.current?.querySelector<HTMLElement>(`[data-campo="${aviso.campo}"]`)?.focus()
	}

	let elegir = async ([archivo]: File[]) => {
		setProblema(null)
		setExito("")
		setPaso("Preparando la imagen…")
		try {
			let { imagen: lista } = await prepararImagen(archivo)
			setImagen({ vista: URL.createObjectURL(lista), ruta: null, archivo: lista })
		} catch (error) {
			mostrar({ campo: "", mensaje: (error as Error).message })
		} finally {
			setPaso("")
		}
	}

	let guardar = async (evento: FormEvent) => {
		evento.preventDefault()
		if (paso) return
		setProblema(null)
		setExito("")
		let limpios = recortar(textos)
		let encontrado = revisarBanner(limpios)
		if (encontrado) return mostrar(encontrado)

		try {
			let ruta = imagen?.ruta ?? ""
			if (imagen?.archivo && !ruta) {
				setPaso("Subiendo la imagen…")
				let { error, permiso } = await pedirPermisoDeBanner()
				if (error !== null || !permiso) throw new ErrorDelPanel(error ?? SE_CORTO)
				await subirArchivo(permiso, imagen.archivo)
				ruta = permiso.ruta
				// Si después falla el guardado, no hace falta subirla otra vez.
				setImagen({ ...imagen, ruta })
			}
			setPaso("Guardando…")
			let { error, campo = "" } = await guardarBanner({ lugar, ...limpios, imagen: ruta })
			if (error !== null) return mostrar({ campo, mensaje: error })
			setGuardadoAca(true)
			setBase({ textos: limpios, vista: imagen?.vista ?? "" })
			setExito("Guardado. Ya se ve en la web.")
		} catch (error) {
			unstable_rethrow(error)
			mostrar({ campo: "", mensaje: error instanceof ErrorDelPanel ? error.message : SE_CORTO })
		} finally {
			setPaso("")
		}
	}

	let campo = (nombre: keyof Textos) => ({ campo: nombre, valor: textos[nombre], alCambiar: cambiar(nombre), mal: problema?.campo === nombre })

	return (
		<form ref={formulario} className={styles.formulario} onSubmit={guardar} aria-labelledby={`${id}-titulo`} noValidate>
			<div className={styles.presentacion}>
				<h2 id={`${id}-titulo`}>{titulo}</h2>
				<p>{ayuda}</p>
			</div>

			<div className={styles.campos}>
				<Campo grande etiqueta="Título" largo={LARGO.titulo} {...campo("titulo")} />
				<Campo parrafo etiqueta="Texto" largo={LARGO.texto} {...campo("texto")} />
				<div className={styles.par}>
					<Campo etiqueta="Botón" largo={LARGO.boton} ejemplo="Sin botón" {...campo("boton")} />
					<Campo etiqueta="A dónde lleva" largo={LARGO.enlace} ejemplo="/#productos" ayuda="/#productos es la grilla. De otra web, el link entero." {...campo("enlace")} />
				</div>

				<div className={styles.imagen}>
					{imagen
						// Todavía no está en el servidor: next/image no la puede optimizar.
						? <Image src={imagen.vista} alt="" width={480} height={320} unoptimized className={styles.miniatura} />
						: <p>{sinImagen}</p>}
					<div className={styles.acciones}>
						<ElegirArchivo acepta="image/jpeg,image/png,image/webp,image/avif" className={boton.texto} deshabilitado={paso !== ""} alElegir={elegir}>
							{imagen ? "Cambiar imagen" : "Elegir imagen"}
						</ElegirArchivo>
						{imagen && (
							<button type="button" className={boton.texto} disabled={paso !== ""} onClick={() => { setExito(""); setImagen(null) }}>
								Sacar imagen
							</button>
						)}
					</div>
				</div>
				{imagen && (
					<Campo
						etiqueta="Qué se ve en la imagen"
						largo={LARGO.alt}
						ejemplo="Una lámpara bordó prendida sobre una mesa"
						ayuda="La escucha quien no la puede ver."
						{...campo("imagenAlt")}
					/>
				)}

				{problema && <p role="alert" className={styles.problema}>{problema.mensaje}</p>}
				<div className={styles.acciones}>
					<button type="submit" className={boton.boton} disabled={paso !== ""}>Guardar</button>
					<p role="status" className={styles.estado}>{paso || exito || (sucio ? "Hay cambios sin guardar." : "")}</p>
				</div>
			</div>
			<SinGuardar activo={sucio} />
		</form>
	)
}

export default FormBanner
