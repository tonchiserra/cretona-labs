// Saca las fotos de las piezas que se ven mientras carga el 3D. Correlo con `pnpm dev` prendido
// cada vez que cambie la forma, el color o la luz en lib/escena.ts.
import { writeFileSync, mkdirSync } from "node:fs"
import { chromium } from "@playwright/test"

const ANCHO = 915
const COMPLETO = 0
const VACIO = 312
const SIETE = capa => Array(7).fill(capa)

// El alto sale del encuadre de cada pieza (components/Foto.tsx).
const FOTOS = [
	{ nombre: "lampara-sin-imprimir", tipo: "lampara", alto: 1440, estado: { cortes: [VACIO] } },
	{ nombre: "lampara-impresa", tipo: "lampara", alto: 1440, estado: { cortes: [COMPLETO] } },
	{ nombre: "lampara-prendida", tipo: "lampara", alto: 1440, estado: { cortes: [COMPLETO], prendida: true } },
	{ nombre: "florero-sin-imprimir", tipo: "florero", alto: 1275, estado: { cortes: SIETE(VACIO) } }
]

let navegador = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] })
let page = await navegador.newPage({ deviceScaleFactor: 1 })
await page.goto("http://localhost:3000/login")
await page.waitForFunction(() => "pedirEscena" in window)
mkdirSync("public/piezas", { recursive: true })

for (let { nombre, tipo, alto, estado } of FOTOS) {
	let datos = await page.evaluate(async ({ tipo, ancho, alto, estado }) => {
		let escena = window.pedirEscena(tipo)
		await escena.preparacion
		escena.medir(ancho, alto)
		escena.poner({ ...estado, yaMismo: true })
		return escena.fotografiar()
	}, { tipo, ancho: ANCHO, alto, estado })
	let archivo = Buffer.from(datos.split(",")[1], "base64")
	writeFileSync(`public/piezas/${nombre}.webp`, archivo)
	console.log(`${nombre}: ${Math.round(archivo.length / 1024)} KB`)
}

await navegador.close()
