import type { MetadataRoute } from "next"
import { INDEXAR, SITIO } from "@/lib/catalogo/sitio"

// Lo que no va a Google lo dice cada página con noindex. Acá no se bloquea nada a propósito: si un buscador no
// puede entrar, tampoco lee el noindex, y WhatsApp se queda sin la imagen al compartir.
const robots = (): MetadataRoute.Robots => ({
	rules: { userAgent: "*", allow: "/" },
	sitemap: INDEXAR ? `${SITIO}/sitemap.xml` : undefined
})

export default robots
