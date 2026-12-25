import type { MetadataRoute } from "next"
import { traerPublicados } from "@/lib/catalogo/datos"
import { INDEXAR, SITIO, urlDeProducto } from "@/lib/catalogo/sitio"

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
	if (!INDEXAR) return []
	let productos = await traerPublicados()
	return [{ url: SITIO }, ...productos.map(({ slug }) => ({ url: urlDeProducto(slug) }))]
}

export default sitemap
