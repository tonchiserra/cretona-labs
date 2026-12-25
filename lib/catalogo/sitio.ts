// Con productos de ejemplo no conviene aparecer en Google. Cuando estén los de verdad, pasalo a true.
export const INDEXAR = false

// La dirección pública, para los links que salen de la web: WhatsApp, vista previa y sitemap.
export const SITIO = process.env.VERCEL_PROJECT_PRODUCTION_URL
	? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
	: "http://localhost:3000"

export const urlDeProducto = (slug: string): string => `${SITIO}/productos/${slug}`
