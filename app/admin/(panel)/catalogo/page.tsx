import type { Metadata } from "next"
import Image from "next/image"
import { Suspense } from "react"
import Pagina from "@/components/Pagina"
import { traerProductosDelPanel } from "@/lib/catalogo/datos"
import { pesos } from "@/lib/numeros"
import styles from "./page.module.css"

export const metadata: Metadata = { title: "Catálogo" }

const Lista = async () => {
	let productos = await traerProductosDelPanel()
	if (productos.length === 0) return <p>Todavía no cargaste ningún producto.</p>

	return (
		<ul className={styles.lista}>
			{productos.map(({ id, nombre, precio, publicado, combinaciones: [primera] }) => (
				<li key={id} className={styles.fila}>
					<div className={styles.foto}>
						{primera && <Image src={primera.foto} alt="" width={61} height={96} unoptimized />}
					</div>
					<div className={styles.textos}>
						<strong>{nombre}</strong>
						<span>{precio === null ? "Sin precio" : pesos(precio)}</span>
					</div>
					<span className={styles.estado}>{publicado ? "Publicado" : "Borrador"}</span>
				</li>
			))}
		</ul>
	)
}

const CatalogoPage = () => (
	<Pagina>
		<main className={styles.main}>
			<h1 className={styles.titulo}>Catálogo</h1>
			<Suspense fallback={<p>Buscando los productos…</p>}>
				<Lista />
			</Suspense>
		</main>
	</Pagina>
)

export default CatalogoPage
