import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import boton from "@/components/Boton.module.css"
import Pagina from "@/components/Pagina"
import ListaDeProductos from "@/components/panel/ListaDeProductos"
import Subsecciones from "@/components/panel/Subsecciones"
import { traerProductosDelPanel } from "@/lib/catalogo/datos"
import styles from "./page.module.css"

export const metadata: Metadata = { title: "Catálogo" }

const Lista = async () => {
	let productos = await traerProductosDelPanel()
	if (productos.length === 0) return <p>Todavía no hay productos. Con un STL y un nombre ya podés cargar el primero.</p>
	return (
		<>
			<p>La web los muestra en este orden. Los primeros seis publicados son también los de la portada.</p>
			<ListaDeProductos productos={productos.map(({ id, nombre, precio, publicado, combinaciones: [primera] }) => ({ id, nombre, precio, publicado, foto: primera?.foto ?? null }))} />
		</>
	)
}

const CatalogoPage = () => (
	<Pagina>
		<main className={styles.main}>
			<div className={styles.encabezado}>
				<h1 className={styles.titulo}>Catálogo</h1>
				<Link href="/admin/catalogo/productos/nuevo" className={`${boton.boton} ${styles.nuevo}`}>Nuevo producto</Link>
			</div>
			<Subsecciones actual="Productos" />
			<Suspense fallback={<p>Buscando los productos…</p>}>
				<Lista />
			</Suspense>
		</main>
	</Pagina>
)

export default CatalogoPage
