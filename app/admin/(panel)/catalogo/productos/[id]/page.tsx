import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import Pagina from "@/components/Pagina"
import DeNuevo from "@/components/panel/DeNuevo"
import Ficha from "@/components/panel/Ficha"
import { traerAjustes, traerProductoDelPanel } from "@/lib/catalogo/datos"
import { esUuid } from "@/lib/catalogo/panel"
import { exigirAdmin } from "@/lib/datos"
import styles from "./page.module.css"

type Props = PageProps<"/admin/catalogo/productos/[id]">

export const metadata: Metadata = { title: "Ficha" }

// El menú marca la sección con la dirección, que acá se conoce recién con el pedido: Next pide aceptarlo a mano.
export const instant = false

const FichaCargada = async ({ params }: Pick<Props, "params">) => {
	let { id } = await params
	await exigirAdmin()
	if (id !== "nuevo" && !esUuid(id)) notFound()

	let [producto, { whatsapp, colores }] = await Promise.all([id === "nuevo" ? null : traerProductoDelPanel(id), traerAjustes()])
	if (id !== "nuevo" && !producto) notFound()

	return (
		<>
			<h1 className="oculto">{producto ? `Ficha de ${producto.nombre}` : "Nuevo producto"}</h1>
			<DeNuevo><Ficha producto={producto} hayWhatsapp={whatsapp !== ""} disponibles={colores} /></DeNuevo>
		</>
	)
}

const FichaPage = ({ params }: Props) => (
	<Pagina>
		<main>
			<Link href="/admin/catalogo" className={styles.volver}>Volver al catálogo</Link>
			<Suspense fallback={<p>Abriendo la ficha…</p>}>
				<FichaCargada params={params} />
			</Suspense>
		</main>
	</Pagina>
)

export default FichaPage
