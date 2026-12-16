import type { IdCapa } from "./cotizador"

// Un color por costo, en el orden en que se imprimen. Hueso, berenjena y coral son de la marca; los
// otros cuatro existen solo para el florero. Elegidos para que cualquier par se distinga, también con
// daltonismo: si cambiás uno, volvé a comprobarlos todos contra todos.
export const COLOR_DE_CAPA: Record<IdCapa, string> = {
	filamento: "#f3ecdd",
	maquina: "#2a1640",
	fallas: "#f9abc8",
	tiempo: "#a02c48",
	extras: "#2fa39a",
	comision: "#f9b931",
	ganancia: "#f2735e"
}
