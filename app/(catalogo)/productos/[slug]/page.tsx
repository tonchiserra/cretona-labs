import type { Metadata } from "next"
import { notFound } from "next/navigation"
import PaginaDeProducto from "@/components/producto/PaginaDeProducto"
import { descripcionDe } from "@/components/producto/textos"
import { traerAjustes, traerPublicados } from "@/lib/catalogo/datos"
import { INDEXAR, SITIO } from "@/lib/catalogo/sitio"

// La página llega entera de una vez: la pieza solo viaja desde la grilla si ya está cuando cambia la pantalla, y
// lo que no existe tiene que responder 404 de verdad. Es estática, así que igual sale al toque.
export const instant = false

// Next no compila si la lista está vacía. Ningún producto puede llamarse así, y responde 404.
const RELLENO = "_"

export const generateStaticParams = async () => {
	let productos = await traerPublicados()
	return productos.length > 0 ? productos.map(({ slug }) => ({ slug })) : [{ slug: RELLENO }]
}

export const generateMetadata = async ({ params }: PageProps<"/productos/[slug]">): Promise<Metadata> => {
	let { slug } = await params
	let [productos, { colores }] = await Promise.all([traerPublicados(), traerAjustes()])
	let producto = productos.find(otro => otro.slug === slug)
	if (!producto) return { title: "Esta página no existe", robots: { index: false } }

	let descripcion = descripcionDe(producto, colores)
	return {
		metadataBase: new URL(SITIO),
		title: producto.nombre,
		description: descripcion,
		alternates: { canonical: `/productos/${slug}` },
		openGraph: { title: producto.nombre, description: descripcion, url: `/productos/${slug}`, siteName: "Cretona Labs", locale: "es_AR", type: "website" },
		twitter: { card: "summary_large_image" },
		robots: { index: INDEXAR, follow: INDEXAR }
	}
}

const ProductoPage = async ({ params }: PageProps<"/productos/[slug]">) => {
	let [{ slug }, productos, ajustes] = await Promise.all([params, traerPublicados(), traerAjustes()])
	let i = productos.findIndex(producto => producto.slug === slug)
	if (i < 0) notFound()

	// Las que siguen en la lista, y de la última se vuelve a la primera.
	let otros = [...productos.slice(i + 1), ...productos.slice(0, i)].slice(0, 3)
	return <PaginaDeProducto producto={productos[i]} otros={otros} ajustes={ajustes} />
}

export default ProductoPage
