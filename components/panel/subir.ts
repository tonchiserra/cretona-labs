import type { Permiso } from "@/app/admin/(panel)/catalogo/acciones"

// Con mala señal, un archivo de 5 MB puede tardar un par de minutos.
const ESPERA_MAXIMA = 180_000

// Los errores que ya vienen explicados. Cualquier otro se muestra como un problema de conexión.
export class ErrorDelPanel extends Error {}

export const SE_CORTO = "Se cortó la subida. Lo que cargaste sigue acá y el catálogo quedó como estaba. Fijate la conexión y volvé a guardar."

// Directo del navegador a Supabase. Los nombres no se reutilizan, así que se puede guardar en caché para siempre.
export const subirArchivo = async ({ direccion }: Permiso, archivo: Blob): Promise<void> => {
	let respuesta = await fetch(direccion, {
		method: "PUT",
		body: archivo,
		headers: { "Content-Type": archivo.type, "Cache-Control": "max-age=31536000" },
		signal: AbortSignal.timeout(ESPERA_MAXIMA)
	}).catch(() => { throw new ErrorDelPanel(SE_CORTO) })
	if (respuesta.status === 413) throw new ErrorDelPanel("Un archivo pesa más de 5 MB. Elegí la versión liviana o simplificá la pieza en Bambu Studio.")
	if (!respuesta.ok) throw new ErrorDelPanel(SE_CORTO)
}
