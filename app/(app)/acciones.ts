"use server"

import { refresh, updateTag } from "next/cache"
import { exigirSesion, TAG_COSTOS } from "@/lib/datos"
import { leerNumero } from "@/lib/numeros"
import { crearCliente } from "@/lib/supabase/servidor"

export type Resultado = { error: string | null }

const MONTO_MAXIMO = 999_999_999_999
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const NO_SE_GUARDO = "No se pudo guardar. Fijate la conexión y probá de nuevo."

const CAMPOS_DE_COSTOS = {
	precioKilo: "el precio del filamento",
	precioKwh: "el precio de la luz",
	valorHora: "el valor de tu trabajo",
	precioMaquina: "el precio de la impresora",
	vidaUtilHoras: "la vida útil",
	consumoWatts: "el consumo",
	fallasPct: "las fallas",
	comisionPct: "la comisión",
	gananciaPct: "la ganancia"
}

const OK: Resultado = { error: null }

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim()

export const guardarMovimiento = async (datos: FormData): Promise<Resultado> => {
	let { supabase } = await exigirSesion()

	let id = texto(datos, "id")
	let tipo = texto(datos, "tipo")
	let monto = leerNumero(texto(datos, "monto"))
	let detalle = texto(datos, "detalle")
	let fecha = texto(datos, "fecha")

	if (tipo !== "ingreso" && tipo !== "egreso") return { error: "Elegí si la plata entró o salió." }
	if (!monto || monto > MONTO_MAXIMO) return { error: "Poné un monto mayor a cero, por ejemplo 12.500." }
	if (!detalle || detalle.length > 120) return { error: "Contá en qué fue, en hasta 120 letras." }
	if (!FECHA.test(fecha) || Number.isNaN(Date.parse(fecha))) return { error: "Revisá la fecha." }
	if (id && !UUID.test(id)) return { error: NO_SE_GUARDO }

	let fila = { tipo, monto, detalle, fecha }
	// El select confirma que la fila existía: un update que no encuentra nada no da error.
	let { error } = id
		? await supabase.from("movimientos").update(fila).eq("id", id).select("id").single()
		: await supabase.from("movimientos").insert(fila)
	if (error) return { error: NO_SE_GUARDO }

	refresh()
	return OK
}

export const borrarMovimiento = async (id: string): Promise<Resultado> => {
	let { supabase } = await exigirSesion()
	if (!UUID.test(id)) return { error: "No se pudo borrar. Probá de nuevo." }

	let { error } = await supabase.from("movimientos").delete().eq("id", id)
	if (error) return { error: "No se pudo borrar. Fijate la conexión y probá de nuevo." }

	refresh()
	return OK
}

export const guardarCostos = async (datos: FormData): Promise<Resultado> => {
	let { supabase, userId } = await exigirSesion()

	// Vacío es "todavía no lo sé"; ilegible es un error. Si se guardara como vacío borraría lo que había.
	let ilegible = Object.entries(CAMPOS_DE_COSTOS).find(([campo]) => texto(datos, campo) && leerNumero(texto(datos, campo)) === null)
	if (ilegible) return { error: `Revisá ${ilegible[1]}: poné solo números, por ejemplo 1.250,50.` }

	let numero = (campo: string) => leerNumero(texto(datos, campo))
	let fila = {
		precio_kilo: numero("precioKilo"),
		precio_kwh: numero("precioKwh"),
		valor_hora: numero("valorHora"),
		precio_maquina: numero("precioMaquina") ?? 0,
		vida_util_horas: Math.round(numero("vidaUtilHoras") ?? 0),
		consumo_watts: Math.round(numero("consumoWatts") ?? 0),
		fallas_pct: numero("fallasPct") ?? 0,
		comision_pct: numero("comisionPct") ?? 0,
		ganancia_pct: numero("gananciaPct") ?? 0,
		actualizado_en: new Date().toISOString()
	}

	if (fila.vida_util_horas < 1) return { error: "La vida útil tiene que ser de al menos una hora." }
	if (fila.fallas_pct > 100) return { error: "Las fallas van de 0 a 100 %." }
	if (fila.comision_pct >= 100) return { error: "La comisión tiene que ser menor al 100 %." }

	let { error } = await supabase.from("costos").upsert({ user_id: userId, ...fila })
	if (error) return { error: NO_SE_GUARDO }

	updateTag(TAG_COSTOS)
	return OK
}

export const salir = async () => {
	let supabase = await crearCliente()
	// Solo en este dispositivo: las otras sesiones siguen abiertas.
	await supabase.auth.signOut({ scope: "local" })
}
