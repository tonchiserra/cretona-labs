import type { NextConfig } from "next"

const ENCABEZADOS = [
	// Nadie puede meter la app adentro de otro sitio para que toques "Borrar" sin darte cuenta.
	{ key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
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
	headers: async () => [{ source: "/:ruta*", headers: ENCABEZADOS }]
}

export default nextConfig
