// Del STL que se imprime al GLB liviano que va a la web. Todo son cuentas sobre arrays, sin navegador:
// en el panel corre adentro de un worker (stl.worker.ts) y en las pruebas, en Node.
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js"
import { escribirGlb, type Malla } from "./glb.ts"
import { PRESUPUESTO, type Terna } from "./stl-armado.ts"

// En mm y con Y para arriba. Cada punto está una sola vez.
export type MallaUnida = { posiciones: Float32Array, indice: Uint32Array }

export type Aligerada = {
	partes: { malla: Malla, glb: Uint8Array<ArrayBuffer> }[]
	triangulos: number
	// En bytes, sumando todas las partes.
	peso: number
	// Cuánto se aparta del original donde más se aparta, en mm.
	desvio: number
}

export const PESO_MAXIMO_DEL_STL = 100 * 1024 * 1024
// Hasta acá la diferencia no se nota ni de cerca. Pasado esto, que decida Tonchi.
export const DESVIO_TOLERABLE = 0.3
// Lo que acepta el bucket por archivo, con un poco de aire.
const PESO_MAXIMO_DEL_GLB = 5_100_000

const ENCABEZADO = 84
const POR_TRIANGULO = 50
// Dos puntos a menos de un micrón son el mismo.
const PRECISION = 1000
// Las caras que se encuentran en más de este ángulo siempre conservan el canto.
const CANTO = Math.cos((40 * Math.PI) / 180)
// Con menos ángulo también, si son anchas: es lo que una cara plana se aparta de la curva que la reemplazaría, en mm.
// Desde acá se ve en la pieza de verdad, como en una maceta facetada. Un programa que arma una curva se aparta menos.
const FACETA = 0.05

// Cuántas veces se repite cada punto, en promedio, cuando no hay más que cantos. Un cubo da 3 y una curva, 1.
const RUIDO = 2.5

// Los mensajes se le muestran a la persona tal cual: dicen qué pasó y cómo se arregla.
export class ErrorDeStl extends Error {}

const EXPORTALO_DE_NUEVO = "Exportalo de nuevo desde Bambu Studio y volvé a subirlo."

const leerBinario = (vista: DataView, cuantos: number): Float32Array => {
	let puntos = new Float32Array(cuantos * 9)
	for (let i = 0, desde = ENCABEZADO; i < puntos.length; desde += POR_TRIANGULO) {
		// Se saltea la normal: muchos programas la escriben mal, y sale de los tres puntos.
		for (let donde = desde + 12; donde < desde + 48; donde += 4) puntos[i++] = vista.getFloat32(donde, true)
	}
	return puntos
}

const leerTexto = (archivo: ArrayBuffer): Float32Array => {
	let texto = new TextDecoder("latin1").decode(archivo)
	if (!/endsolid/i.test(texto.slice(-2000))) throw new ErrorDeStl(`Este STL está cortado: le falta el final. ${EXPORTALO_DE_NUEVO}`)
	let numeros: number[] = []
	for (let [, x, y, z] of texto.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi)) numeros.push(Number(x), Number(y), Number(z))
	if (numeros.length % 9 !== 0) throw new ErrorDeStl(`Este STL está roto: tiene triángulos sin terminar. ${EXPORTALO_DE_NUEVO}`)
	return new Float32Array(numeros)
}

// Devuelve los triángulos sueltos, tres puntos cada uno, con Z para arriba como en el archivo.
export const leerStl = (archivo: ArrayBuffer): Float32Array => {
	if (archivo.byteLength > PESO_MAXIMO_DEL_STL) {
		throw new ErrorDeStl("Este STL pesa más de 100 MB. Abrilo en Bambu Studio, simplificalo (clic derecho, Simplificar modelo) y exportalo de nuevo.")
	}
	if (archivo.byteLength === 0) throw new ErrorDeStl(`Este archivo está vacío. ${EXPORTALO_DE_NUEVO}`)

	let vista = new DataView(archivo)
	let comienzo = new TextDecoder("latin1").decode(archivo.slice(0, 1000)).trimStart().toLowerCase()
	let dice = archivo.byteLength >= ENCABEZADO ? vista.getUint32(80, true) : 0
	let hacenFalta = ENCABEZADO + dice * POR_TRIANGULO
	// Algunos binarios también empiezan con "solid", así que primero manda el largo.
	let exacto = archivo.byteLength >= ENCABEZADO && hacenFalta === archivo.byteLength
	let enTexto = !exacto && comienzo.startsWith("solid") && (comienzo.includes("facet") || comienzo.includes("endsolid"))

	// Un 3MF es un zip, y todos los zip empiezan así.
	if (comienzo.startsWith("pk\x03\x04")) throw new ErrorDeStl("Esto parece un 3MF. En Bambu Studio usá Archivo, Exportar, Exportar como STL y subí ese archivo.")
	if (!enTexto && archivo.byteLength < ENCABEZADO) throw new ErrorDeStl("Esto no es un STL. Elegí el archivo .stl que exporta Bambu Studio.")
	if (!enTexto && hacenFalta > archivo.byteLength) {
		throw new ErrorDeStl(`Este STL está cortado o no es un STL: faltan datos. ${EXPORTALO_DE_NUEVO}`)
	}

	let puntos = enTexto ? leerTexto(archivo) : leerBinario(vista, dice)
	if (puntos.length === 0) throw new ErrorDeStl(`Este STL está vacío: no tiene ningún triángulo. ${EXPORTALO_DE_NUEVO}`)
	if (!puntos.every(Number.isFinite)) throw new ErrorDeStl(`Este STL está roto: tiene medidas que no son números. ${EXPORTALO_DE_NUEVO}`)
	return puntos
}

// Los slicers tienen Z para arriba y la web, Y. Es un cuarto de vuelta, así que no espeja la pieza.
export const pararla = (puntos: Float32Array): Float32Array => {
	let parados = new Float32Array(puntos.length)
	for (let i = 0; i < puntos.length; i += 3) {
		parados[i] = puntos[i]
		parados[i + 1] = puntos[i + 2]
		parados[i + 2] = -puntos[i + 1]
	}
	return parados
}

// En un STL cada triángulo repite sus puntos, y así no se puede simplificar: hay que saber quién toca a quién.
// Una tabla de hash con las coordenadas en micrones; mergeVertices de Three.js arma textos y tarda mucho más.
export const unirVertices = (puntos: Float32Array): MallaUnida => {
	let cuantos = puntos.length / 3
	let lugares = 2 ** Math.ceil(Math.log2(Math.max(cuantos, 4) * 1.5))
	let tabla = new Int32Array(lugares).fill(-1)
	let enMicrones = new Int32Array(puntos.length)
	let unidos = new Uint32Array(cuantos)
	let total = 0

	for (let i = 0; i < cuantos; i++) {
		let x = Math.round(puntos[i * 3] * PRECISION)
		let y = Math.round(puntos[i * 3 + 1] * PRECISION)
		let z = Math.round(puntos[i * 3 + 2] * PRECISION)
		let hash = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)
		hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
		let lugar = (hash ^ (hash >>> 13)) & (lugares - 1)
		while (tabla[lugar] >= 0) {
			let otro = tabla[lugar] * 3
			if (enMicrones[otro] === x && enMicrones[otro + 1] === y && enMicrones[otro + 2] === z) break
			lugar = (lugar + 1) & (lugares - 1)
		}
		if (tabla[lugar] < 0) {
			tabla[lugar] = total
			enMicrones.set([x, y, z], total * 3)
			total++
		}
		unidos[i] = tabla[lugar]
	}

	let indice = new Uint32Array(cuantos)
	let largo = 0
	for (let i = 0; i < cuantos; i += 3) {
		let [a, b, c] = [unidos[i], unidos[i + 1], unidos[i + 2]]
		// Los que quedaron sin superficie sobran.
		if (a === b || b === c || a === c) continue
		indice[largo++] = a
		indice[largo++] = b
		indice[largo++] = c
	}

	let posiciones = new Float32Array(total * 3)
	for (let i = 0; i < posiciones.length; i++) posiciones[i] = enMicrones[i] / PRECISION
	return { posiciones, indice: indice.slice(0, largo) }
}

// La normal de cada cara, sin normalizar: mide el doble de la superficie.
const medirCaras = ({ posiciones: p, indice }: MallaUnida): Float32Array => {
	let caras = new Float32Array(indice.length)
	for (let i = 0; i < indice.length; i += 3) {
		let a = indice[i] * 3
		let b = indice[i + 1] * 3
		let c = indice[i + 2] * 3
		let ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
		let vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
		caras[i] = uy * vz - uz * vy
		caras[i + 1] = uz * vx - ux * vz
		caras[i + 2] = ux * vy - uy * vx
	}
	return caras
}

// En mm².
export const superficieDe = (malla: MallaUnida): number => {
	let caras = medirCaras(malla)
	let total = 0
	for (let i = 0; i < caras.length; i += 3) total += Math.hypot(caras[i], caras[i + 1], caras[i + 2]) / 2
	return total
}

// Ancho, alto y profundo, en mm.
export const tamanioDe = ({ posiciones, indice }: MallaUnida): Terna => {
	let min = [Infinity, Infinity, Infinity]
	let max = [-Infinity, -Infinity, -Infinity]
	for (let vertice of indice) {
		for (let eje = 0; eje < 3; eje++) {
			let valor = posiciones[vertice * 3 + eje]
			if (valor < min[eje]) min[eje] = valor
			if (valor > max[eje]) max[eje] = valor
		}
	}
	return [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
}

// Con el volumen negativo las caras miran para adentro y la pieza se vería oscura, como del revés.
const darVuelta = ({ posiciones: p, indice }: MallaUnida) => {
	let volumen = 0
	for (let i = 0; i < indice.length; i += 3) {
		let a = indice[i] * 3
		let b = indice[i + 1] * 3
		let c = indice[i + 2] * 3
		volumen += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1])
			- p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
			+ p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])
	}
	if (volumen >= 0) return
	for (let i = 0; i < indice.length; i += 3) [indice[i + 1], indice[i + 2]] = [indice[i + 2], indice[i + 1]]
}

// Del archivo a una malla lista para simplificar. Lanza un ErrorDeStl si no sirve.
export const abrirStl = (archivo: ArrayBuffer): MallaUnida => {
	let malla = unirVertices(pararla(leerStl(archivo)))
	if (malla.indice.length === 0) throw new ErrorDeStl(`Este STL está vacío: sus triángulos no tienen superficie. ${EXPORTALO_DE_NUEVO}`)
	let tamanio = tamanioDe(malla)
	if (Math.max(...tamanio) < 1) throw new ErrorDeStl("Esta pieza mide menos de 1 mm. Seguro se exportó en otra unidad: exportala en milímetros.")
	if (Math.max(...tamanio) > 2000) throw new ErrorDeStl("Esta pieza mide más de 2 metros. Seguro se exportó en otra unidad: exportala en milímetros.")
	if (Math.min(...tamanio) < 0.1) throw new ErrorDeStl("Esta pieza no tiene volumen: es una lámina sin espesor. Revisala en el programa donde la diseñaste.")
	darVuelta(malla)
	return malla
}

// La porción del resultado que es de esta malla, solo con los puntos que todavía usa.
const recortar = (malla: Malla, resultado: Uint32Array, desde: number): Malla => {
	let hasta = desde + malla.posiciones.length / 3
	let nuevos = new Int32Array(hasta - desde).fill(-1)
	let indice: number[] = []
	let puntos: number[] = []
	let normales: number[] = []
	for (let vertice of resultado) {
		if (vertice < desde || vertice >= hasta) continue
		let viejo = vertice - desde
		if (nuevos[viejo] < 0) {
			nuevos[viejo] = puntos.length / 3
			puntos.push(malla.posiciones[viejo * 3], malla.posiciones[viejo * 3 + 1], malla.posiciones[viejo * 3 + 2])
			normales.push(malla.normales[viejo * 3], malla.normales[viejo * 3 + 1], malla.normales[viejo * 3 + 2])
		}
		indice.push(nuevos[viejo])
	}
	return { ...malla, posiciones: new Float32Array(puntos), normales: new Float32Array(normales), indice: new Uint32Array(indice) }
}

// Las simplifica juntas y no una por una: así los triángulos van a donde hay detalle, esté en la parte que esté.
// Cada punto que queda conserva la normal que tenía en la pieza entera, y los cantos no se tocan: un relieve bajito casi
// no cambia la forma, y si las normales se calcularan de nuevo desaparecería.
export const simplificar = async (mallas: Malla[], triangulos: number, desvioMaximo = Infinity): Promise<{ mallas: Malla[], desvio: number }> => {
	await MeshoptSimplifier.ready

	let vertices = mallas.reduce((total, { posiciones }) => total + posiciones.length / 3, 0)
	let esquinas = mallas.reduce((total, { indice }) => total + indice.length, 0)
	let posiciones = new Float32Array(vertices * 3)
	let indice = new Uint32Array(esquinas)
	let desdeVertice = 0
	let desdeEsquina = 0
	let corrimiento = 0
	// Una al lado de la otra: si dos partes compartieran un punto, el simplificador las tomaría por una sola.
	let comienzos = mallas.map(malla => {
		let comienzo = desdeVertice
		let min = Infinity
		let max = -Infinity
		for (let i = 0; i < malla.posiciones.length; i += 3) {
			min = Math.min(min, malla.posiciones[i])
			max = Math.max(max, malla.posiciones[i])
		}
		posiciones.set(malla.posiciones, desdeVertice * 3)
		for (let i = desdeVertice * 3; i < desdeVertice * 3 + malla.posiciones.length; i += 3) posiciones[i] += corrimiento - min
		for (let i = 0; i < malla.indice.length; i++) indice[desdeEsquina + i] = malla.indice[i] + desdeVertice
		desdeVertice += malla.posiciones.length / 3
		desdeEsquina += malla.indice.length
		corrimiento += max - min + 10
		return comienzo
	})

	let correr = (podar: boolean) => {
		let [resultado, desvio] = MeshoptSimplifier.simplify(
			indice,
			posiciones,
			3,
			Math.min(triangulos * 3, indice.length),
			Math.min(desvioMaximo, 1e6),
			podar ? ["ErrorAbsolute", "Prune"] : ["ErrorAbsolute"]
		)
		return { desvio, mallas: mallas.map((malla, i) => recortar(malla, resultado, comienzos[i])) }
	}

	// Podar saca lo suelto que ni se ve, como una viruta. Pero nunca una parte entera.
	let podada = correr(true)
	return podada.mallas.some(({ indice }) => indice.length === 0) ? correr(false) : podada
}

// Las caras vecinas que forman una curva comparten normal; en un canto vivo el punto se repite, uno por lado.
export const calcularNormales = (malla: MallaUnida): Malla => {
	let { posiciones, indice } = malla
	let caras = medirCaras(malla)
	let vertices = posiciones.length / 3
	let largos = new Float32Array(indice.length / 3)
	for (let t = 0; t < largos.length; t++) largos[t] = Math.hypot(caras[t * 3], caras[t * 3 + 1], caras[t * 3 + 2])

	// Qué esquinas caen en cada vértice, todas en una sola lista.
	let desde = new Uint32Array(vertices + 1)
	for (let vertice of indice) desde[vertice + 1]++
	for (let i = 0; i < vertices; i++) desde[i + 1] += desde[i]
	let lugar = desde.slice()
	let esquinas = new Uint32Array(indice.length)
	for (let esquina = 0; esquina < indice.length; esquina++) esquinas[lugar[indice[esquina]]++] = esquina

	let distancia = (a: number, b: number) => Math.hypot(
		posiciones[a * 3] - posiciones[b * 3],
		posiciones[a * 3 + 1] - posiciones[b * 3 + 1],
		posiciones[a * 3 + 2] - posiciones[b * 3 + 2]
	)
	// "borde" es lo que mide el lado que comparten.
	let esCurva = (a: number, b: number, borde: number) => {
		let largo = largos[a] * largos[b]
		if (largo === 0 || borde === 0) return true
		let coseno = (caras[a * 3] * caras[b * 3] + caras[a * 3 + 1] * caras[b * 3 + 1] + caras[a * 3 + 2] * caras[b * 3 + 2]) / largo
		if (coseno < CANTO) return false
		let ancho = Math.min(largos[a], largos[b]) / borde
		return (ancho * Math.acos(Math.min(1, coseno))) / 8 < FACETA
	}

	// Cada grupo de esquinas que se ven como una curva apunta a una misma.
	let jefes = new Uint32Array(indice.length).map((_, i) => i)
	let jefeDe = (esquina: number): number => {
		while (jefes[esquina] !== esquina) {
			jefes[esquina] = jefes[jefes[esquina]]
			esquina = jefes[esquina]
		}
		return esquina
	}

	let ultima = new Int32Array(vertices).fill(-1)
	let vecinos = (esquina: number) => {
		let t = esquina - (esquina % 3)
		return [indice[t + ((esquina + 1) % 3)], indice[t + ((esquina + 2) % 3)]]
	}
	for (let vertice = 0; vertice < vertices; vertice++) {
		let suyas = esquinas.subarray(desde[vertice], desde[vertice + 1])
		for (let esquina of suyas) {
			for (let vecino of vecinos(esquina)) {
				let otra = ultima[vecino]
				if (otra >= 0 && esCurva(Math.floor(esquina / 3), Math.floor(otra / 3), distancia(vertice, vecino))) jefes[jefeDe(esquina)] = jefeDe(otra)
				ultima[vecino] = esquina
			}
		}
		for (let esquina of suyas) for (let vecino of vecinos(esquina)) ultima[vecino] = -1
	}

	let nuevos = new Int32Array(indice.length).fill(-1)
	let origen: number[] = []
	let suma: number[] = []
	let final = new Uint32Array(indice.length)
	for (let esquina = 0; esquina < indice.length; esquina++) {
		let jefe = jefeDe(esquina)
		if (nuevos[jefe] < 0) {
			nuevos[jefe] = origen.length
			origen.push(indice[esquina])
			suma.push(0, 0, 0)
		}
		let nuevo = nuevos[jefe]
		let cara = esquina - (esquina % 3)
		// Sin normalizar: las caras grandes pesan más y los planos quedan planos.
		for (let eje = 0; eje < 3; eje++) suma[nuevo * 3 + eje] += caras[cara + eje]
		final[esquina] = nuevo
	}

	let puntos = new Float32Array(origen.length * 3)
	let normales = new Float32Array(origen.length * 3)
	for (let i = 0; i < origen.length; i++) {
		let largo = Math.hypot(suma[i * 3], suma[i * 3 + 1], suma[i * 3 + 2])
		for (let eje = 0; eje < 3; eje++) {
			puntos[i * 3 + eje] = posiciones[origen[i] * 3 + eje]
			normales[i * 3 + eje] = largo > 0 ? suma[i * 3 + eje] / largo : Number(eje === 1)
		}
	}
	return { posiciones: puntos, normales, indice: final }
}

const contar = (mallas: Malla[]): number => mallas.reduce((total, { indice }) => total + indice.length / 3, 0)

// Junta los puntos que estaban repetidos por los cantos.
const sinCantos = (malla: Malla): Malla => {
	let sueltos = new Float32Array(malla.indice.length * 3)
	malla.indice.forEach((vertice, i) => sueltos.set(malla.posiciones.subarray(vertice * 3, vertice * 3 + 3), i * 3))
	return { ...malla, ...unirVertices(sueltos) }
}

const puntosDe = (mallas: Malla[]): number => mallas.reduce((total, { posiciones }) => total + posiciones.length / 3, 0)

const terminar = (mallas: Malla[], desvio: number): Aligerada => {
	let partes = mallas.map(malla => ({ malla, glb: escribirGlb(malla) }))
	return { partes, triangulos: contar(mallas), peso: partes.reduce((total, { glb }) => total + glb.length, 0), desvio }
}

// Simplifica hasta entrar en los triángulos y en el peso. Una pieza con muchos cantos pesa más con los mismos
// triángulos, así que a veces hay que bajar otro poco.
const hastaQueEntre = async (mallas: Malla[], triangulos: number, sobra: (hecha: Aligerada) => number, desvioMaximo?: number): Promise<Aligerada> => {
	let hecha: Aligerada | null = null
	// Con cantos en casi todos los puntos lo que hay es ruido, y no dejan achicarla: se la simplifica sin ellos y se los
	// busca en la que queda.
	let sueltas = mallas.map(sinCantos)
	let ruidosa = puntosDe(mallas) > puntosDe(sueltas) * RUIDO
	for (let intento = 0; intento < 5; intento++) {
		if (!hecha && contar(mallas) <= triangulos) hecha = terminar(mallas, 0)
		else {
			let limite = hecha ? undefined : desvioMaximo
			let simple = await simplificar(ruidosa ? sueltas : mallas, triangulos, limite)
			if (!ruidosa && !limite && contar(simple.mallas) > triangulos * 1.02) {
				ruidosa = true
				simple = await simplificar(sueltas, triangulos)
			}
			hecha = terminar(ruidosa ? simple.mallas.map(malla => ({ ...malla, ...calcularNormales(malla) })) : simple.mallas, simple.desvio)
		}
		let exceso = sobra(hecha)
		if (exceso <= 1) break
		triangulos = Math.floor((hecha.triangulos / exceso) * 0.96)
	}
	return hecha!
}

// La versión que entra en el presupuesto y, si para llegar se deforma demasiado, otra más fiel y más pesada.
export const aligerar = async (mallas: Malla[]): Promise<{ liviana: Aligerada, fiel: Aligerada | null }> => {
	let liviana = await hastaQueEntre(mallas, PRESUPUESTO.triangulos, ({ peso }) => peso / PRESUPUESTO.peso)
	if (liviana.partes.some(({ malla }) => malla.indice.length === 0)) {
		throw new ErrorDeStl("Esta pieza tiene demasiadas partecitas sueltas para mostrarla en la web. Unilas en el programa donde la diseñaste y exportala de nuevo.")
	}
	if (liviana.partes.some(({ glb }) => glb.length > PESO_MAXIMO_DEL_GLB)) {
		throw new ErrorDeStl("No pude alivianar esta pieza lo suficiente. Simplificala en Bambu Studio (clic derecho, Simplificar modelo) y exportala de nuevo.")
	}
	if (liviana.desvio <= DESVIO_TOLERABLE) return { liviana, fiel: null }

	let fiel = await hastaQueEntre(
		mallas,
		0,
		({ partes }) => Math.max(...partes.map(({ glb }) => glb.length)) / PESO_MAXIMO_DEL_GLB,
		DESVIO_TOLERABLE
	)
	// Si no gana nada, no hay qué decidir.
	return { liviana, fiel: fiel.desvio < liviana.desvio * 0.8 ? fiel : null }
}
