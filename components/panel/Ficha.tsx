"use client"

import Link from "next/link"
import { unstable_rethrow, useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { borrarProducto, guardarProducto, pedirPermisos } from "@/app/admin/(panel)/catalogo/acciones"
import { centimetros, textosDe } from "@/components/producto/textos"
import { urlDeArchivo } from "@/lib/catalogo/archivos"
import { NEUTRO, type Color } from "@/lib/catalogo/colores"
import { LARGO, MAXIMO, revisarProducto, TEXTOS, type Problema } from "@/lib/catalogo/panel"
import type { Producto, Textos } from "@/lib/catalogo/tipos"
import { leerNumero } from "@/lib/numeros"
import { PRESUPUESTO, type Terna } from "@/lib/tres/stl-armado"
import { abrirTaller, type Taller, type Version, type Versiones } from "@/lib/tres/stl-taller"
import boton from "../Boton.module.css"
import CampoNumero from "../CampoNumero"
import Campo from "./Campo"
import Combinaciones from "./Combinaciones"
import { useAlDia } from "./DeNuevo"
import Dialogo from "./Dialogo"
import ElegirArchivo from "./ElegirArchivo"
import FotosReales from "./FotosReales"
import {
	abrirDatos,
	acomodar,
	coloresDe,
	firmaDeFoto,
	medidasDe,
	nombreDe,
	nombreDeArchivo,
	nuevaCombinacion,
	reconocerApiladas,
	resumir,
	type Datos,
	type Modelos,
	type ParteDeFicha
} from "./datosDeFicha"
import styles from "./Ficha.module.css"
import Partes from "./Partes"
import SinGuardar from "./SinGuardar"
import { ErrorDelPanel, SE_CORTO, subirArchivo } from "./subir"
import Visor from "./Visor"

type Props = {
	// Null crea uno nuevo.
	producto: Producto | null
	// Sin número cargado no se puede publicar: se avisa antes de subir nada.
	hayWhatsapp: boolean
	// Los filamentos que hay.
	disponibles: Color[]
}

type Aviso = Partial<Problema> & { mensaje: string, enlace?: { href: string, texto: string } }

const FALTA_WHATSAPP: Aviso = {
	mensaje: "Para publicar falta tu WhatsApp, que es a donde te escriben para pedir.",
	enlace: { href: "/admin/catalogo/ajustes", texto: "Cargarlo en Ajustes" }
}

const DECIMAL = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 })
const enMegas = (bytes: number) => `${DECIMAL.format(bytes / 1_000_000)} MB`

const QUE_CUENTA: Record<keyof Textos, string> = {
	cerca: "Dando la vuelta",
	partes: "Las partes",
	medidas: "Medidas",
	colores: "Colores"
}

// Al crear uno se cambia de página, y la que abre es la que tiene que decir que salió bien.
let avisoAlAbrir = ""

const avisarAlAbrir = (mensaje: string) => {
	avisoAlAbrir = mensaje
	// Si se borrara al leerlo, se perdería cuando React vuelve a montar la ficha.
	setTimeout(() => { avisoAlAbrir = "" }, 5000)
}

const Ficha = ({ producto, hayWhatsapp, disponibles }: Props) => {
	let router = useRouter()
	let formulario = useRef<HTMLFormElement>(null)
	let porBorrar = useRef<HTMLDialogElement>(null)

	let [inicial] = useState(() => abrirDatos(producto))
	let [datos, setDatos] = useState<Datos>(inicial.datos)
	let [modelos, setModelos] = useState<Modelos>(inicial.modelos)
	let [guardado, setGuardado] = useState(() => ({
		resumen: JSON.stringify(resumir(inicial.datos, inicial.modelos)),
		existe: producto !== null,
		publicado: producto?.publicado ?? false,
		slug: producto?.slug ?? ""
	}))
	// Desde que guardás, lo último es lo que hay acá.
	let [guardadaAca, setGuardadaAca] = useState(false)
	let [mirando, setMirando] = useState("")

	let [trayendo, setTrayendo] = useState(inicial.datos.partes.length > 0)
	let [leyendo, setLeyendo] = useState("")
	let [versiones, setVersiones] = useState<Versiones | null>(null)
	let [elegida, setElegida] = useState<"liviana" | "fiel">("liviana")
	let [problemaDelStl, setProblemaDelStl] = useState("")

	// Vacío es que no se está guardando.
	let [paso, setPaso] = useState("")
	let [problema, setProblema] = useState<Aviso | null>(null)
	let [exito, setExito] = useState(() => avisoAlAbrir)

	let taller = useRef<Taller>(null)
	let enTaller = useRef(new Set<string>())
	let idNuevo = useRef("")
	// Lo que ya está subido no se vuelve a subir, aunque después se haya cortado el guardado.
	let subidos = useRef(new WeakMap<Blob, string>())
	let fotos = useRef(new Map<string, string | Blob>(inicial.fotos))

	useEffect(() => () => {
		taller.current?.cerrar()
		// En desarrollo React monta dos veces: que la segunda abra uno nuevo.
		taller.current = null
	}, [])

	// Los modelos ya guardados llegan después: mientras tanto se puede ir escribiendo.
	useEffect(() => {
		let guardados = Object.entries(inicial.modelos)
		if (guardados.length === 0) return
		let vigente = true
		let traer = async () => {
			let { cargarModelo, medirGeometria } = await import("./motor")
			let traidos = Object.fromEntries(await Promise.all(guardados.map(async ([clave, modelo]) => {
				let geometria = await cargarModelo(urlDeArchivo(modelo.id))
				return [clave, { ...modelo, geometria, tamanio: medirGeometria(geometria) }] as const
			})))
			if (!vigente) return
			setModelos(traidos)
			setDatos(previos => ({ ...previos, partes: reconocerApiladas(previos.partes, traidos) }))
		}
		traer()
			.catch(() => vigente && setProblemaDelStl("No pude traer los modelos guardados. Fijate la conexión y recargá la página."))
			.finally(() => vigente && setTrayendo(false))
		return () => { vigente = false }
	}, [inicial])

	let { nombre, frase, precio, precioAnterior, textos, partes, combinaciones, reales } = datos
	let resumen = resumir(datos, modelos)
	let sucio = JSON.stringify(resumen) !== guardado.resumen
	let ocupado = paso !== "" || leyendo !== "" || trayendo
	useAlDia(producto, !guardadaAca && !sucio && !paso && !leyendo)

	let cambiar = (cambios: Partial<Datos>) => {
		setExito("")
		setDatos(previos => ({ ...previos, ...cambios }))
	}
	let cambiarPartes = (nuevas: ParteDeFicha[]) => cambiar({ partes: acomodar(nuevas, modelos) })

	// Para el visor: solo cambia cuando cambia la forma, no con cada letra que escribís.
	let ubicacion = JSON.stringify(partes.map(({ clave, giro, altura }) => [clave, giro, leerNumero(altura) ?? 0]))
	let piezas = useMemo(() => {
		let ubicadas = (JSON.parse(ubicacion) as [string, Terna, number][]).flatMap(([clave, giro, altura]) => {
			let geometria = modelos[clave]?.geometria
			return geometria ? [{ geometria, giro, altura }] : []
		})
		return ubicadas.length === JSON.parse(ubicacion).length ? ubicadas : []
	}, [ubicacion, modelos])

	let medidas = medidasDe(partes, modelos) ?? producto?.medidas ?? null
	let vista = combinaciones.find(({ clave }) => clave === mirando) ?? combinaciones[0]
	let colores = vista ? coloresDe(vista, partes) : partes.map((): Color => NEUTRO)

	// ---------- STL ----------

	let versionPuesta = (version: Version, base: Modelos, claves: string[], armar: typeof import("./motor")["armarGeometria"]): Modelos => {
		let nuevos = { ...base }
		version.partes.forEach(({ malla, glb }, i) => {
			let anterior = base[claves[i]]
			// Si a una que ya estaba guardada no hubo que sacarle nada, queda como está y no se vuelve a subir.
			if (anterior.ruta && malla.indice.length === anterior.geometria?.getIndex()?.count) return
			nuevos[claves[i]] = {
				...anterior,
				huella: `${anterior.id}:${version.triangulos}`,
				geometria: armar(malla),
				glb: new Blob([glb], { type: "model/gltf-binary" }),
				ruta: null
			}
		})
		return nuevos
	}

	// Reparte el presupuesto entre todas las partes, empezando siempre por el original de cada una.
	let repartir = async (lista: ParteDeFicha[], base: Modelos): Promise<Modelos> => {
		let claves = lista.map(({ clave }) => clave)
		let ids = claves.map(clave => base[clave].id)
		for (let clave of claves) {
			let { id, geometria } = base[clave]
			if (enTaller.current.has(id)) continue
			if (!geometria) throw new Error("Falta el modelo de una parte que ya estaba guardada. Recargá la página y probá de nuevo.")
			let indice = geometria.getIndex()?.array as Uint32Array | Uint16Array | undefined
			await taller.current!.sumar(id, geometria.getAttribute("position").array as Float32Array, indice)
			enTaller.current.add(id)
		}
		let nuevas = await taller.current!.aligerar(ids)
		enTaller.current = new Set(ids)
		let { armarGeometria } = await import("./motor")
		setVersiones(nuevas)
		setElegida("liviana")
		return versionPuesta(nuevas.liviana, base, claves, armarGeometria)
	}

	// Si algo falla no cambia nada: la pieza queda como estaba.
	let conStl = async (archivos: File[], clave?: string) => {
		setProblemaDelStl("")
		setProblema(null)
		setExito("")
		try {
			if (!clave && partes.length + archivos.length > MAXIMO.partes) throw new Error(`Un producto puede tener hasta ${MAXIMO.partes} partes.`)
			taller.current ??= abrirTaller()
			let lista = partes
			let base = { ...modelos }
			for (let archivo of archivos) {
				setLeyendo(`Leyendo ${archivo.name}…`)
				let id = crypto.randomUUID()
				let medida = await taller.current.abrir(id, archivo)
				enTaller.current.add(id)
				let destino = clave ?? id
				base[destino] = { id, huella: id, ...medida, geometria: null, ruta: null, glb: null }
				lista = clave
					? lista.map(parte => parte.clave === clave ? { ...parte, archivo: archivo.name } : parte)
					: [...lista, { clave: destino, nombre: nombreDeArchivo(archivo.name), giro: [0, 0, 0], altura: "0", apilada: true, archivo: archivo.name }]
			}
			setLeyendo("Alivianando la pieza para la web…")
			let nuevos = await repartir(lista, base)
			setModelos(nuevos)
			setDatos(previos => {
				let conNeutro = previos.combinaciones.map(combinacion => ({
					...combinacion,
					colores: { ...Object.fromEntries(lista.map(parte => [parte.clave, NEUTRO])), ...combinacion.colores }
				}))
				return {
					...previos,
					partes: acomodar(lista, nuevos),
					combinaciones: conNeutro.length > 0 ? conNeutro : [nuevaCombinacion("primera", { partes: lista, combinaciones: [] }, nuevos, disponibles)]
				}
			})
		} catch (error) {
			setProblemaDelStl((error as Error).message)
		} finally {
			setLeyendo("")
		}
	}

	let elegirVersion = async (cual: "liviana" | "fiel") => {
		let { armarGeometria } = await import("./motor")
		let version = versiones?.[cual]
		if (!version) return
		setElegida(cual)
		setModelos(versionPuesta(version, modelos, partes.map(({ clave }) => clave), armarGeometria))
	}

	let sacarParte = async (clave: string) => {
		let quedan = partes.filter(parte => parte.clave !== clave)
		cambiar({ partes: acomodar(quedan, modelos), combinaciones: quedan.length > 0 ? combinaciones : [] })
		setVersiones(null)
		// Lo que libera se lo quedan las demás. Las que ya estaban guardadas no se tocan.
		if (!quedan.some(parte => modelos[parte.clave].glb)) return
		setLeyendo("Alivianando la pieza para la web…")
		try {
			setModelos(await repartir(quedan, modelos))
		} catch (error) {
			setProblemaDelStl((error as Error).message)
		} finally {
			setLeyendo("")
		}
	}

	// ---------- Guardar ----------

	let mostrar = (aviso: Aviso) => {
		setProblema(aviso)
		let lugar = aviso.campo && formulario.current?.querySelector<HTMLElement>(`[data-campo="${aviso.campo}"]`)
		if (lugar) (lugar.querySelector("input") ?? lugar).focus()
	}

	let guardar = async (publicado: boolean) => {
		if (ocupado) return
		setProblema(null)
		setExito("")

		let encontrado = revisarProducto({ ...resumen, publicado })
		if (encontrado) return mostrar(encontrado)
		if (publicado && !hayWhatsapp) return mostrar(FALTA_WHATSAPP)

		try {
			setPaso("Preparando todo…")
			let firmas = combinaciones.map(combinacion => firmaDeFoto(partes, modelos, coloresDe(combinacion, partes)))
			let faltan = [...new Set(firmas)].filter(firma => !fotos.current.has(firma))
			if (faltan.length > 0) {
				if (piezas.length === 0) throw new ErrorDelPanel("Falta traer el modelo para sacarle las fotos. Recargá la página y probá de nuevo.")
				let { sacarFotos } = await import("./motor")
				let nuevas = await sacarFotos(
					piezas,
					faltan.map(firma => (JSON.parse(firma) as [unknown, Color[]])[1]),
					hechas => setPaso(`Sacando la foto ${hechas + 1} de ${faltan.length}…`)
				).catch((error: Error) => {
					throw new ErrorDelPanel(error.message.startsWith("Este navegador") ? error.message : "No pude sacar las fotos porque este navegador no muestra el 3D. Probá con Chrome y la aceleración gráfica prendida.")
				})
				nuevas.forEach((foto, i) => fotos.current.set(faltan[i], foto))
			}

			idNuevo.current ||= producto?.id ?? crypto.randomUUID()
			let id = idNuevo.current
			let glbs = partes.flatMap(({ clave }) => modelos[clave].glb ?? [])
			let imagenes = [
				...[...new Set(firmas)].map(firma => fotos.current.get(firma)!).filter(foto => foto instanceof Blob),
				...reales.flatMap(({ ruta, imagen }) => ruta || !imagen ? [] : [imagen])
			]
			let porSubir = [glbs, imagenes].map(archivos => archivos.filter(archivo => !subidos.current.has(archivo)))
			let cuantos = porSubir.flat().length
			if (cuantos > 0) {
				setPaso("Subiendo…")
				let { error, permisos } = await pedirPermisos(id, porSubir[0].length, porSubir[1].length)
				if (error) throw new ErrorDelPanel(error)
				let listos = 0
				// Si uno falla, los otros terminan igual: es lo que no hay que volver a subir en el reintento.
				let subidas = await Promise.allSettled(porSubir.flat().map(async (archivo, i) => {
					await subirArchivo(permisos[i], archivo)
					subidos.current.set(archivo, permisos[i].ruta)
					setPaso(`Subiendo… ${++listos} de ${cuantos}`)
				}))
				let fallada = subidas.find(subida => subida.status === "rejected")
				if (fallada) throw fallada.reason
			}

			setPaso("Guardando…")
			let rutaDe = (archivo: string | Blob) => typeof archivo === "string" ? archivo : subidos.current.get(archivo)!
			let rutas = partes.map(({ clave }) => modelos[clave].ruta ?? rutaDe(modelos[clave].glb!))
			let subidas = reales.map(real => ({ ...real, ruta: real.ruta ?? rutaDe(real.imagen!) }))
			let resultado = await guardarProducto({
				id,
				...resumen,
				publicado,
				medidas,
				partes: resumen.partes.map(({ nombre, giro, altura }, i) => ({
					nombre,
					giro,
					altura,
					modelo: rutas[i],
					superficie: modelos[partes[i].clave].superficie
				})),
				combinaciones: resumen.combinaciones.map((combinacion, i) => ({ ...combinacion, foto: rutaDe(fotos.current.get(firmas[i])!) })),
				fotos: subidas.map(({ ruta, ancho, alto }) => ({ archivo: ruta, ancho, alto }))
			})
			if (resultado.error !== null) {
				if (resultado.faltanArchivos) subidos.current = new WeakMap()
				return mostrar({ mensaje: resultado.error, campo: resultado.campo })
			}

			let mensaje = publicado ? guardado.publicado ? "Guardado. Ya se ve en la web." : "Publicado. Ya se ve en la web." : guardado.publicado ? "Pasó a borrador. En la web ya no está." : "Guardado como borrador."
			setModelos(previos => ({ ...previos, ...Object.fromEntries(partes.map(({ clave }, i) => [clave, { ...previos[clave], ruta: rutas[i], glb: null }])) }))
			setDatos(previos => ({ ...previos, reales: previos.reales.map(real => subidas.find(({ clave }) => clave === real.clave) ?? real) }))
			// Las fotos de combinaciones que ya no están se borraron del bucket.
			fotos.current = new Map(firmas.map(firma => [firma, rutaDe(fotos.current.get(firma)!)]))
			setGuardadaAca(true)
			setGuardado({ resumen: JSON.stringify(resumen), existe: true, publicado, slug: resultado.slug })
			setExito(mensaje)
			if (!producto) {
				avisarAlAbrir(mensaje)
				router.replace(`/admin/catalogo/productos/${id}`)
			}
		} catch (error) {
			unstable_rethrow(error)
			mostrar({ mensaje: error instanceof ErrorDelPanel ? error.message : SE_CORTO })
		} finally {
			setPaso("")
		}
	}

	let borrar = async () => {
		setProblema(null)
		setPaso("Borrando…")
		// Lo que quedó sin guardar ya no importa.
		setGuardado(previo => ({ ...previo, resumen: JSON.stringify(resumen) }))
		try {
			let { error } = await borrarProducto(producto!.id)
			mostrar({ mensaje: error! })
		} catch (error) {
			unstable_rethrow(error)
			mostrar({ mensaje: "No se pudo borrar. Fijate la conexión y probá de nuevo." })
		} finally {
			setPaso("")
		}
	}

	let enviar = (evento: FormEvent) => {
		evento.preventDefault()
		guardar(guardado.publicado)
	}

	// Lo que sale en la web si el texto queda vacío.
	let ejemplos = textosDe({
		textos: { cerca: "", partes: "", medidas: "", colores: "" },
		partes
	})
	let version = versiones?.[elegida]
	let pasada = version && !versiones?.fiel && (version.peso > PRESUPUESTO.peso * 1.05 || version.triangulos > PRESUPUESTO.triangulos * 1.05)
	let estado = paso || leyendo || exito || (sucio ? "Hay cambios sin guardar." : "")

	return (
		<form ref={formulario} className={styles.ficha} onSubmit={enviar} aria-label="Ficha del producto" noValidate>
			<div className={styles.columnas}>
				<div className={styles.vidriera}>
					<Visor
						partes={piezas}
						colores={colores}
						espera={trayendo ? "Trayendo la pieza…" : leyendo || (partes.length > 0 ? "No pude traer la pieza." : "Subí un STL y aparece acá.")}
						titulo={(
							<>
								{nombre && <p className={styles.titular}>{nombre}</p>}
								{frase && <p className={styles.bajada}>{frase}</p>}
							</>
						)}
						pie={vista && partes.length > 0 && (
							<p className={styles.leyenda}>
								<strong>{nombreDe(vista, partes, modelos)}</strong>
								{medidas && <span>{centimetros(medidas.ancho)} de ancho, {centimetros(medidas.alto)} de alto</span>}
							</p>
						)}
					/>
				</div>

				<div className={styles.datos}>
					<div className={styles.campos}>
						<Campo grande campo="nombre" etiqueta="Nombre" largo={LARGO.nombre} valor={nombre} ejemplo="Lámpara Hongo" mal={problema?.campo === "nombre"} alCambiar={valor => cambiar({ nombre: valor })} />
						<Campo campo="frase" etiqueta="Frase" largo={LARGO.frase} valor={frase} ejemplo="De día es un hongo. De noche es el velador." mal={problema?.campo === "frase"} alCambiar={valor => cambiar({ frase: valor })} />
						<div data-campo="precio">
							<CampoNumero nombre="precio" etiqueta="Precio" antes="$" valor={precio} alCambiar={valor => cambiar({ precio: valor })} ayuda="Vacío dice “Consultanos el precio”." />
						</div>
						<div data-campo="precioAnterior">
							<CampoNumero nombre="precioAnterior" etiqueta="Precio anterior" antes="$" valor={precioAnterior} alCambiar={valor => cambiar({ precioAnterior: valor })} ayuda="Para una oferta: sale tachado al lado del precio." />
						</div>
					</div>

					<section aria-labelledby="titulo-partes">
						<h2 id="titulo-partes">Partes</h2>
						<p>Una por color. Se apilan en orden: la de abajo de la lista es la base.</p>
						<ElegirArchivo
							varios
							acepta=".stl"
							campo="partes"
							className={partes.length > 0 ? boton.secundario : boton.boton}
							deshabilitado={ocupado}
							alElegir={archivos => conStl(archivos)}
						>
							{partes.length > 0 ? "Sumar otra parte" : "Subir el STL"}
						</ElegirArchivo>
						{problemaDelStl && <p role="alert" className={styles.problema}>{problemaDelStl}</p>}

						{versiones?.fiel && (
							<fieldset className={styles.decision} disabled={ocupado}>
								<legend>Tiene mucho detalle y para que cargue rápido hay que simplificarla. ¿Cuál dejamos?</legend>
								{(["liviana", "fiel"] as const).map(cual => (
									<label key={cual}>
										<input type="radio" name="version" checked={elegida === cual} onChange={() => elegirVersion(cual)} />
										<span>
											<strong>{cual === "liviana" ? "La liviana" : "La fiel"}</strong>
											{" "}pesa {enMegas(versiones[cual]!.peso)} y se aparta hasta {DECIMAL.format(versiones[cual]!.desvio)} mm del original{cual === "fiel" && ". Tarda más en cargar"}.
										</span>
									</label>
								))}
							</fieldset>
						)}
						{pasada && <p className={styles.nota}>Quedó en {enMegas(version!.peso)}, más de lo ideal para el celu ({enMegas(PRESUPUESTO.peso)}). Se puede publicar igual, pero va a tardar más en cargar.</p>}

						{partes.length > 0 && (
							<fieldset disabled={ocupado} className={styles.grupo}>
								<legend className="oculto">Las partes, de arriba para abajo</legend>
								<Partes
									partes={partes}
									modelos={modelos}
									mal={problema?.campo}
									alCambiar={cambiarPartes}
									alSacar={sacarParte}
									alCambiarStl={(clave, archivo) => conStl([archivo], clave)}
								/>
							</fieldset>
						)}
					</section>

					<section aria-labelledby="titulo-combinaciones">
						<h2 id="titulo-combinaciones">Combinaciones</h2>
						<p>{partes.length > 0 ? "Son las que se ven en la home, con su foto; la primera es la que abre el producto. En su página se puede elegir cualquier color que haya. Si no les ponés nombre, va el que se ve en gris." : "Primero subí la pieza y después elegís sus colores."}</p>
						{partes.length > 0 && (
							<>
								<fieldset disabled={paso !== ""} className={styles.grupo}>
									<legend className="oculto">Las combinaciones</legend>
									<Combinaciones
										combinaciones={combinaciones}
										partes={partes}
										modelos={modelos}
										disponibles={disponibles}
										mal={problema?.campo}
										alCambiar={nuevas => cambiar({ combinaciones: nuevas })}
										alMirar={setMirando}
									/>
								</fieldset>
								<button
									type="button"
									className={boton.secundario}
									data-campo="combinaciones"
									disabled={paso !== "" || combinaciones.length >= MAXIMO.combinaciones}
									onClick={() => {
										let nueva = nuevaCombinacion(crypto.randomUUID(), datos, modelos, disponibles)
										cambiar({ combinaciones: [...combinaciones, nueva] })
										setMirando(nueva.clave)
									}}
								>
									Sumar combinación
								</button>
							</>
						)}
					</section>

					<section aria-labelledby="titulo-fotos">
						<h2 id="titulo-fotos">Fotos reales</h2>
						<p>Las que sacás vos. Van al final de la página del producto, en “Ver fotos reales”. Sin fotos, esa parte no aparece.</p>
						<FotosReales
							fotos={reales}
							ocupado={paso !== ""}
							alCambiar={cambio => { setExito(""); setDatos(previos => ({ ...previos, reales: cambio(previos.reales) })) }}
						/>
					</section>

					<section aria-labelledby="titulo-textos">
						<h2 id="titulo-textos">Textos</h2>
						<p>Uno por cada momento de la página. Si dejás alguno vacío, sale el que se ve en gris.</p>
						<div className={styles.campos}>
							{TEXTOS.map(clave => (
								<Campo
									key={clave}
									parrafo
									campo={`texto-${clave}`}
									etiqueta={QUE_CUENTA[clave]}
									largo={LARGO.texto}
									valor={textos[clave]}
									ejemplo={ejemplos[clave].texto}
									mal={problema?.campo === `texto-${clave}`}
									alCambiar={valor => cambiar({ textos: { ...textos, [clave]: valor } })}
								/>
							))}
						</div>
					</section>

					{producto && (
						<button type="button" className={`${boton.texto} ${styles.borrar}`} disabled={ocupado} onClick={() => porBorrar.current?.showModal()}>
							Borrar producto
						</button>
					)}
				</div>
			</div>

			<div className={styles.barra} data-barra>
				{problema && (
					<p role="alert" className={styles.problema}>
						{problema.mensaje} {problema.enlace && <Link href={problema.enlace.href}>{problema.enlace.texto}</Link>}
					</p>
				)}
				<div className={styles.acciones}>
					<button type="submit" className={boton.boton} disabled={ocupado}>Guardar</button>
					<button type="button" className={boton.texto} disabled={ocupado} onClick={() => guardar(!guardado.publicado)}>
						{guardado.publicado ? "Pasar a borrador" : "Publicar"}
					</button>
					{guardado.existe && producto && <Link href={`/admin/vista/${producto.id}`} className={`${boton.texto} ${styles.enlace}`}>Vista previa</Link>}
					<p role="status" className={styles.estado}>{estado}</p>
				</div>
			</div>

			<SinGuardar activo={sucio} />
			{producto && (
				<Dialogo ref={porBorrar} titulo={`¿Borrar ${producto.nombre}?`} cancelar="No, dejalo" accion="Sí, borralo" alAceptar={borrar}>
					Se va con sus fotos y sus modelos, y no se puede deshacer.{guardado.publicado && " Quien tenga el link va a ver que ya no existe."}
				</Dialogo>
			)}
		</form>
	)
}

export default Ficha
