// El precio siempre termina en un número redondo, para arriba.
const REDONDEO = 100

export type Pieza = {
	gramos: number
	horas: number
	minutosDeMano: number
	extras: number
	gananciaPct: number
}

export type Costos = {
	precioKilo: number | null
	precioKwh: number | null
	valorHora: number | null
	precioMaquina: number
	vidaUtilHoras: number
	consumoWatts: number
	fallasPct: number
	comisionPct: number
}

export type IdCapa = "filamento" | "maquina" | "fallas" | "tiempo" | "extras" | "comision" | "ganancia"

export type Capa = {
	id: IdCapa
	nombre: string
	monto: number
}

export type Cotizacion = {
	precio: number
	costo: number
	ganancia: number
	// De abajo para arriba, como se imprime. La suma da exactamente el precio.
	capas: Capa[]
}

export const cotizar = (pieza: Pieza, costos: Costos): Cotizacion => {
	let filamento = Math.round((pieza.gramos * (costos.precioKilo ?? 0)) / 1000)

	// La hora de máquina es luz más desgaste: lo que salió la impresora repartido en su vida útil.
	let luz = (costos.consumoWatts / 1000) * (costos.precioKwh ?? 0)
	let desgaste = costos.precioMaquina / costos.vidaUtilHoras
	let maquina = Math.round(pieza.horas * (luz + desgaste))

	// Lo que sale mal gasta plástico y máquina, no tu tiempo ni la caja.
	let fallas = Math.round((filamento + maquina) * (costos.fallasPct / 100))
	let tiempo = Math.round((pieza.minutosDeMano / 60) * (costos.valorHora ?? 0))
	let extras = Math.round(pieza.extras)
	let costo = filamento + maquina + fallas + tiempo + extras

	// La comisión se cobra sobre el precio final, por eso divide en vez de sumar.
	let objetivo = (costo * (1 + pieza.gananciaPct / 100)) / (1 - costos.comisionPct / 100)
	// El toFixed evita que un 1000,0000001 salte a 1100.
	let precio = Math.ceil(Number((objetivo / REDONDEO).toFixed(6))) * REDONDEO
	let comision = Math.round(precio * (costos.comisionPct / 100))
	let ganancia = precio - costo - comision

	return {
		precio,
		costo,
		ganancia,
		capas: [
			{ id: "filamento", nombre: "Filamento", monto: filamento },
			{ id: "maquina", nombre: "Máquina y luz", monto: maquina },
			{ id: "fallas", nombre: "Fallas", monto: fallas },
			{ id: "tiempo", nombre: "Tu tiempo", monto: tiempo },
			{ id: "extras", nombre: "Extras", monto: extras },
			{ id: "comision", nombre: "Comisión", monto: comision },
			{ id: "ganancia", nombre: "Ganancia", monto: ganancia }
		]
	}
}
