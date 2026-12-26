import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { notFound, redirect } from "next/navigation"
import type { Costos } from "./cotizador"
import { esAdmin } from "./supabase/rol"
import { crearCliente } from "./supabase/servidor"

const MAX_MOVIMIENTOS = 200

export const TAG_COSTOS = "costos"

export type Movimiento = {
	id: string
	tipo: "ingreso" | "egreso"
	monto: number
	detalle: string
	fecha: string
}

export type CostosGuardados = Costos & { gananciaPct: number }

// Verifica la sesión y devuelve el cliente. Todo lo que lee o escribe datos pasa por acá.
export const exigirSesion = async () => {
	let supabase = await crearCliente()
	let { data } = await supabase.auth.getClaims()
	if (!data?.claims) redirect("/login")
	return { supabase, userId: data.claims.sub, admin: esAdmin(data.claims) }
}

// Lo mismo, para lo que toca el catálogo.
export const exigirAdmin = async () => {
	let sesion = await exigirSesion()
	if (!sesion.admin) notFound()
	return sesion
}

export const traerBalance = async () => {
	let { supabase } = await exigirSesion()
	let { data, error } = await supabase.from("balance").select("ingresos, egresos").maybeSingle()
	if (error) throw new Error("No pude traer el balance", { cause: error })
	// Sin movimientos la vista no devuelve ninguna fila.
	return { ingresos: data?.ingresos ?? 0, egresos: data?.egresos ?? 0 }
}

export const traerMovimientos = async () => {
	let { supabase } = await exigirSesion()
	let { data, error, count } = await supabase
		.from("movimientos")
		.select("id, tipo, monto, detalle, fecha", { count: "exact" })
		.order("fecha", { ascending: false })
		.order("creado_en", { ascending: false })
		.limit(MAX_MOVIMIENTOS)
	if (error || !data) throw new Error("No pude traer los movimientos", { cause: error })
	return { movimientos: data as Movimiento[], total: count ?? data.length }
}

// Privada: queda solo en el navegador de quien entró, nunca en el servidor. Así los costos ya
// están cuando tocás "Cotizador" y el bloque hace un solo viaje. Dice de quién son para no mezclar cuentas.
export const traerCostos = async (): Promise<{ userId: string, guardados: CostosGuardados }> => {
	"use cache: private"
	cacheTag(TAG_COSTOS)
	cacheLife("minutes")

	let { supabase, userId } = await exigirSesion()
	let { data, error } = await supabase.from("costos").select().single()
	if (error || !data) throw new Error("No pude traer los costos", { cause: error })
	return {
		userId,
		guardados: {
			precioKilo: data.precio_kilo,
			precioKwh: data.precio_kwh,
			valorHora: data.valor_hora,
			precioMaquina: data.precio_maquina,
			vidaUtilHoras: data.vida_util_horas,
			consumoWatts: data.consumo_watts,
			fallasPct: data.fallas_pct,
			comisionPct: data.comision_pct,
			gananciaPct: data.ganancia_pct
		}
	}
}
