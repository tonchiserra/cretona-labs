import assert from "node:assert/strict"
import { test } from "node:test"
import { cotizar, type Costos, type Pieza } from "./cotizador.ts"
import { FLORERO, LAMPARA } from "./formas.ts"
import { leerNumero, paraCampo, pesos, restarPlata } from "./numeros.ts"

const COSTOS: Costos = {
	precioKilo: 20000,
	precioKwh: 200,
	valorHora: 6000,
	precioMaquina: 851900,
	vidaUtilHoras: 4000,
	consumoWatts: 100,
	fallasPct: 10,
	comisionPct: 0
}

const PIEZA: Pieza = { gramos: 100, horas: 4, minutosDeMano: 15, extras: 500, gananciaPct: 100 }

const montoDe = (id: string, pieza = PIEZA, costos = COSTOS) => {
	return cotizar(pieza, costos).capas.find(capa => capa.id === id)?.monto
}

test("leerNumero entiende el formato de acá", () => {
	assert.equal(leerNumero("851.900"), 851900)
	assert.equal(leerNumero("$ 1.250,50"), 1250.5)
	assert.equal(leerNumero("1.234.567"), 1234567)
	assert.equal(leerNumero("12,5"), 12.5)
	assert.equal(leerNumero("12.5"), 12.5)
	assert.equal(leerNumero("0.500"), 0.5)
	assert.equal(leerNumero("0"), 0)
})

test("leerNumero rechaza lo que no es un número", () => {
	for (let texto of ["", "  ", "hola", "-5", "1,2,3", "1.2.3", "."]) {
		assert.equal(leerNumero(texto), null, texto)
	}
})

test("pesos y paraCampo escriben como acá", () => {
	assert.equal(pesos(-851900), "−$851.900")
	assert.equal(pesos(0), "$0")
	assert.equal(pesos(-0.2), "$0")
	assert.equal(paraCampo(851900), "851.900")
	assert.equal(paraCampo(12.5), "12,5")
	assert.equal(paraCampo(null), "")
	assert.equal(leerNumero(paraCampo(1234.56)), 1234.56)
})

test("restarPlata no arrastra errores de coma flotante", () => {
	assert.equal(restarPlata(0.3, 0.1), 0.2)
	assert.equal(restarPlata(0, 851900), -851900)
})

test("cada capa sale de la cuenta que dice", () => {
	assert.equal(montoDe("filamento"), 2000)
	// 4 h × (0,1 kW × $200 + $851.900 / 4000 h)
	assert.equal(montoDe("maquina"), 932)
	assert.equal(montoDe("fallas"), 293)
	assert.equal(montoDe("tiempo"), 1500)
	assert.equal(montoDe("extras"), 500)
	// Costo 5225, al doble 10450, para arriba 10500
	assert.equal(cotizar(PIEZA, COSTOS).precio, 10500)
})

test("las capas siempre suman el precio y la ganancia nunca baja de la pedida", () => {
	for (let gramos of [1, 37, 250, 999]) {
		for (let comisionPct of [0, 6.29, 13, 50]) {
			for (let gananciaPct of [0, 35, 100, 300]) {
				let { capas, costo, ganancia, precio } = cotizar({ ...PIEZA, gramos, gananciaPct }, { ...COSTOS, comisionPct })
				assert.equal(capas.reduce((total, capa) => total + capa.monto, 0), precio)
				assert.equal(precio % 100, 0)
				// Un peso de tolerancia por el redondeo de la comisión.
				assert.ok(ganancia >= costo * (gananciaPct / 100) - 1)
			}
		}
	}
})

test("un precio que ya es redondo no salta al siguiente", () => {
	let gratis = { ...COSTOS, precioMaquina: 0, precioKwh: 0, fallasPct: 0 }
	assert.equal(cotizar({ gramos: 50, horas: 1, minutosDeMano: 0, extras: 0, gananciaPct: 10 }, gratis).precio, 1100)
})

test("las piezas se llenan de abajo para arriba y por área", () => {
	for (let { alturaPara, perfil } of [FLORERO, LAMPARA]) {
		assert.equal(alturaPara(0), 312)
		assert.ok(Math.abs(alturaPara(1) - perfil[perfil.length - 1].y) < 0.01)
		let alturas = Array.from({ length: 21 }, (_, i) => alturaPara(i / 20))
		assert.ok(alturas.every((y, i) => i === 0 || y < alturas[i - 1]))
	}
	// La panza del florero está abajo y la pantalla de la lámpara, arriba.
	assert.ok(FLORERO.alturaPara(0.5) > 160)
	assert.ok(LAMPARA.alturaPara(0.5) < 144)
})
