import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { PedidoProvider } from "@/components/catalogo/Pedido"
import Sitio from "@/components/catalogo/Sitio"
import PaginaDeProducto from "@/components/producto/PaginaDeProducto"
import { traerAjustes, traerProductoDelPanel, traerPublicados } from "@/lib/catalogo/datos"
import { esUuid } from "@/lib/catalogo/panel"
import { exigirAdmin } from "@/lib/datos"
import styles from "./page.module.css"

type Props = PageProps<"/admin/vista/[id]">

export const metadata: Metadata = { title: "Vista previa", robots: { index: false, follow: false } }

const Vista = async ({ params }: Pick<Props, "params">) => {
	let { id } = await params
	await exigirAdmin()
	if (!esUuid(id)) notFound()

	let [producto, publicados, ajustes] = await Promise.all([traerProductoDelPanel(id), traerPublicados(), traerAjustes()])
	if (!producto) notFound()

	return (
		<PedidoProvider><Sitio>
			<nav aria-label="Vista previa">
				<Link href={`/admin/catalogo/productos/${id}`} className={styles.volver}>Volver a la ficha</Link>
			</nav>
			<PaginaDeProducto producto={producto} otros={publicados.filter(otro => otro.id !== id)} ajustes={ajustes} />
		</Sitio></PedidoProvider>
	)
}

const VistaPage = ({ params }: Props) => (
	<Suspense fallback={<p className={styles.espera}>Armando la vista previa…</p>}>
		<Vista params={params} />
	</Suspense>
)

export default VistaPage
