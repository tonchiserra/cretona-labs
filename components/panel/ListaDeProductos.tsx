"use client"

import Image from "next/image"
import Link from "next/link"
import { startTransition, useOptimistic, useState, ViewTransition } from "react"
import { moverProducto } from "@/app/admin/(panel)/catalogo/acciones"
import type { Producto } from "@/lib/catalogo/tipos"
import { pesos } from "@/lib/numeros"
import styles from "./ListaDeProductos.module.css"

type Hacia = "arriba" | "abajo"

export type ProductoEnLista = Pick<Producto, "id" | "nombre" | "precio" | "publicado"> & { foto: string | null }

const mover = (productos: ProductoEnLista[], { id, hacia }: { id: string, hacia: Hacia }) => {
	let desde = productos.findIndex(producto => producto.id === id)
	let hasta = hacia === "arriba" ? desde - 1 : desde + 1
	return desde >= 0 && productos[hasta] ? productos.with(desde, productos[hasta]).with(hasta, productos[desde]) : productos
}

const ListaDeProductos = ({ productos }: { productos: ProductoEnLista[] }) => {
	// Se mueve al toque y después lo confirma el servidor. Si falla, vuelve a su lugar.
	let [enOrden, moverYa] = useOptimistic(productos, mover)
	let [aviso, setAviso] = useState("")
	let [error, setError] = useState("")

	let alMover = (id: string, hacia: Hacia) => {
		let nuevos = mover(enOrden, { id, hacia })
		if (nuevos === enOrden) return
		let lugar = nuevos.findIndex(producto => producto.id === id)
		setError("")
		setAviso(`${nuevos[lugar].nombre} quedó en el lugar ${lugar + 1} de ${nuevos.length}.`)
		startTransition(async () => {
			moverYa({ id, hacia })
			let resultado = await moverProducto(id, hacia).catch(() => ({ error: "No pude conectarme. Fijate la conexión y probá de nuevo." }))
			if (resultado.error) {
				setAviso("")
				setError(resultado.error)
			}
		})
	}

	return (
		<>
			{error && <p role="alert" className={styles.error}>{error}</p>}
			<ol className={styles.lista}>
				{enOrden.map(({ id, nombre, precio, publicado, foto }, i) => (
					<ViewTransition key={id} update="fila" default="none">
						<li className={styles.fila}>
							<Link href={`/admin/catalogo/productos/${id}`} className={styles.ficha}>
								<span className={styles.foto}>{foto && <Image src={foto} alt="" width={64} height={80} unoptimized />}</span>
								<span className={styles.textos}>
									<strong>{nombre}</strong>
									<span>{precio === null ? "Sin precio" : pesos(precio)}</span>
								</span>
								<span className={styles.estado} data-publicado={publicado}>{publicado ? "Publicado" : "Borrador"}</span>
							</Link>
							{/* No se deshabilitan en las puntas: el foco se perdería justo al llegar. */}
							<span className={styles.orden}>
								<button type="button" aria-disabled={i === 0} onClick={() => alMover(id, "arriba")}>
									Subir<span className="oculto"> {nombre}</span>
								</button>
								<button type="button" aria-disabled={i === enOrden.length - 1} onClick={() => alMover(id, "abajo")}>
									Bajar<span className="oculto"> {nombre}</span>
								</button>
							</span>
						</li>
					</ViewTransition>
				))}
			</ol>
			<p role="status" className="oculto">{aviso}</p>
		</>
	)
}

export default ListaDeProductos
