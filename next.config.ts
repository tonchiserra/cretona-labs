import type { NextConfig } from "next"

const SUPABASE = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin

const SEGURIDAD = [
	// Nadie puede meter la app adentro de otro sitio para que toques "Borrar" sin darte cuenta.
	"frame-ancestors 'none'",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	// La página solo habla con esta web y con Supabase. Lo de blob y data son las vistas previas del panel.
	`connect-src 'self' ${SUPABASE}`,
	`img-src 'self' blob: data: ${SUPABASE}`
]

const ENCABEZADOS = [
	{ key: "Content-Security-Policy", value: SEGURIDAD.join("; ") },
	{ key: "X-Frame-Options", value: "DENY" },
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }
]

const nextConfig: NextConfig = {
	cacheComponents: true,
	partialPrefetching: true,
	poweredByHeader: false,
	images: {
		// Los banners que sube el panel.
		remotePatterns: [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/catalogo/**`)]
	},
	// Por si quedó guardada en favoritos.
	redirects: async () => [{ source: "/cotizador", destination: "/admin/cotizador", permanent: false }],
	headers: async () => [
		{ source: "/:ruta*", headers: ENCABEZADOS },
		// Vercel deja que el navegador se guarde el panel. Después de salir, con "atrás" se veía el balance.
		{ source: "/admin/:ruta*", headers: [{ key: "Cache-Control", value: "private, no-store" }] }
	]
}

export default nextConfig
