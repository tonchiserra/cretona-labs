// Dibuja la pieza en el servidor, donde no hay placa de video, para la imagen que se ve al compartir el link.
// Las fotos del producto son WebP y next/og no las sabe leer: en vez de sumar una librería, se calcula del modelo,
// con la cámara y las luces de la página.
import { deflateSync } from "node:zlib"
import {
	Box3,
	Color as ColorDeTres,
	DirectionalLight,
	HemisphereLight,
	PerspectiveCamera,
	Scene,
	Vector3,
	type Camera
} from "three"
import type { Color } from "@/lib/catalogo/colores"
import type { Parte } from "@/lib/catalogo/tipos"
import { ponerLucesDeEstudio } from "@/lib/tres/luces"
import { acomodar, AIRE, CAMPO, cargarModelo, POSE, TAMANIO } from "@/lib/tres/producto"

type Medida = { width: number, height: number }

// Se dibuja al doble y se achica: así los bordes quedan suaves.
const DOBLE = 2
const SOMBRA = 1024
const EXPOSICION = 1.02
// Píxeles que se recorren como mucho, contando los que se pisan. La pieza más exigente de hoy usa 50 millones; con
// caras enormes repetidas miles de veces, el servidor quedaría trabado varios minutos.
const TRABAJO_MAXIMO = 400_000_000

type Triangulos = { puntos: Float32Array, normales: Float32Array, indice: Uint32Array }

// Todas las partes en una sola lista, ya giradas y en el tamaño de la escena.
const juntar = (geometrias: ReturnType<typeof acomodar>[]) => {
	let caja = new Box3()
	geometrias.forEach(geometria => {
		geometria.computeBoundingBox()
		caja.union(geometria.boundingBox!)
	})
	let medida = caja.getSize(new Vector3())
	let escala = TAMANIO / Math.max(medida.y, Math.hypot(medida.x, medida.z))

	let vertices = geometrias.reduce((total, geometria) => total + geometria.getAttribute("position").count, 0)
	let puntos = new Float32Array(vertices * 3)
	let normales = new Float32Array(vertices * 3)
	let partes = new Uint8Array(vertices)
	let indice = new Uint32Array(geometrias.reduce((total, geometria) => total + geometria.getIndex()!.count, 0))
	let desde = 0
	let esquina = 0
	geometrias.forEach((geometria, parte) => {
		geometria.scale(escala, escala, escala).rotateY(POSE.giro)
		let posicion = geometria.getAttribute("position")
		puntos.set(posicion.array, desde * 3)
		normales.set(geometria.getAttribute("normal").array, desde * 3)
		partes.fill(parte, desde, desde + posicion.count)
		for (let vertice of geometria.getIndex()!.array) indice[esquina++] = vertice + desde
		desde += posicion.count
	})
	return { puntos, normales, partes, indice, escala, alto: medida.y * escala }
}

// Qué triángulo se ve en cada píxel y a qué profundidad. Null si la pieza da demasiado trabajo.
const proyectar = ({ puntos, indice }: Triangulos, camara: Camera, ancho: number, alto: number) => {
	let pantalla = new Float32Array(puntos.length)
	let punto = new Vector3()
	for (let i = 0; i < puntos.length; i += 3) {
		punto.fromArray(puntos, i).project(camara)
		pantalla.set([(punto.x + 1) / 2 * ancho, (1 - punto.y) / 2 * alto, punto.z], i)
	}

	let profundidad = new Float32Array(ancho * alto).fill(Infinity)
	let triangulo = new Int32Array(ancho * alto).fill(-1)
	let trabajo = 0
	for (let i = 0; i < indice.length; i += 3) {
		let [a, b, c] = [indice[i] * 3, indice[i + 1] * 3, indice[i + 2] * 3]
		let [ax, ay, bx, by, cx, cy] = [pantalla[a], pantalla[a + 1], pantalla[b], pantalla[b + 1], pantalla[c], pantalla[c + 1]]
		let area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
		if (area === 0) continue
		let desdeX = Math.max(0, Math.floor(Math.min(ax, bx, cx)))
		let desdeY = Math.max(0, Math.floor(Math.min(ay, by, cy)))
		let hastaX = Math.min(ancho - 1, Math.floor(Math.max(ax, bx, cx)))
		let hastaY = Math.min(alto - 1, Math.floor(Math.max(ay, by, cy)))
		trabajo += Math.max(0, hastaX - desdeX + 1) * Math.max(0, hastaY - desdeY + 1)
		if (trabajo > TRABAJO_MAXIMO) return null
		for (let y = desdeY; y <= hastaY; y++) {
			for (let x = desdeX; x <= hastaX; x++) {
				let [px, py] = [x + 0.5, y + 0.5]
				let v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area
				let w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area
				if (v < 0 || w < 0 || v + w > 1) continue
				let z = pantalla[a + 2] * (1 - v - w) + pantalla[b + 2] * v + pantalla[c + 2] * w
				let donde = y * ancho + x
				if (z >= profundidad[donde]) continue
				profundidad[donde] = z
				triangulo[donde] = i
			}
		}
	}
	return { profundidad, triangulo, pantalla }
}

// El mismo ajuste de color que hace Three.js con NeutralToneMapping, y de ahí a los valores de pantalla.
const revelar = (color: Vector3): Vector3 => {
	color.multiplyScalar(EXPOSICION)
	let menor = Math.min(color.x, color.y, color.z)
	color.subScalar(menor < 0.08 ? menor - 6.25 * menor * menor : 0.04)
	let pico = Math.max(color.x, color.y, color.z)
	if (pico >= 0.76) {
		let nuevo = 1 - 0.24 ** 2 / (pico + 0.24 - 0.76)
		color.multiplyScalar(nuevo / pico)
		color.lerp(new Vector3(nuevo, nuevo, nuevo), 1 - 1 / (0.15 * (pico - nuevo) + 1))
	}
	let final = new ColorDeTres(color.x, color.y, color.z).convertLinearToSRGB()
	return color.set(final.r, final.g, final.b).multiplyScalar(255)
}

const entre = (desde: number, hasta: number, x: number): number => {
	let t = Math.min(1, Math.max(0, (x - desde) / (hasta - desde)))
	return t * t * (3 - 2 * t)
}

const CRC = Uint32Array.from({ length: 256 }, (_, i) => (
	Array.from({ length: 8 }).reduce<number>(valor => valor & 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1, i) >>> 0
))

const escribirPng = (pixeles: Uint8Array, { width, height }: Medida): Uint8Array<ArrayBuffer> => {
	let bloque = (tipo: string, datos: Uint8Array) => {
		let cuerpo = Buffer.concat([Buffer.from(tipo, "latin1"), datos])
		let largo = Buffer.alloc(4)
		largo.writeUInt32BE(datos.length)
		let control = Buffer.alloc(4)
		control.writeUInt32BE((cuerpo.reduce((crc, byte) => CRC[(crc ^ byte) & 255] ^ (crc >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0)
		return Buffer.concat([largo, cuerpo, control])
	}
	let cabecera = Buffer.alloc(13)
	cabecera.writeUInt32BE(width, 0)
	cabecera.writeUInt32BE(height, 4)
	// 8 bits por canal, RGB.
	cabecera.set([8, 2, 0, 0, 0], 8)

	// Cada renglón guarda la diferencia con el de arriba, que en un color pleno es cero: pesa mucho menos.
	let renglon = width * 3
	let filas = new Uint8Array((renglon + 1) * height)
	for (let y = 0; y < height; y++) {
		filas[y * (renglon + 1)] = 2
		for (let x = 0; x < renglon; x++) {
			filas[y * (renglon + 1) + 1 + x] = pixeles[y * renglon + x] - (y > 0 ? pixeles[(y - 1) * renglon + x] : 0)
		}
	}
	return new Uint8Array(Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		bloque("IHDR", cabecera),
		bloque("IDAT", deflateSync(filas, { level: 9 })),
		bloque("IEND", new Uint8Array())
	]))
}

type Pedido = { partes: Pick<Parte, "modelo" | "giro" | "altura">[], colores: Color[], fondo: Color, medida: Medida }

// Null si la pieza da demasiado trabajo: el link se comparte igual, sin imagen.
export const dibujarPieza = async ({ partes, colores, fondo, medida }: Pedido): Promise<Uint8Array<ArrayBuffer> | null> => {
	let geometrias = await Promise.all(partes.map(async parte => acomodar({ ...parte, geometria: await cargarModelo(parte.modelo) })))
	let pieza = juntar(geometrias)
	let { puntos, normales, indice, alto } = pieza
	let [ancho, altura] = [medida.width * DOBLE, medida.height * DOBLE]

	// La cámara de la foto, para que sea la misma pieza que se ve en la página.
	let distancia = (TAMANIO * AIRE) / 2 / Math.tan((CAMPO * Math.PI) / 360)
	let camara = new PerspectiveCamera(CAMPO, medida.width / medida.height, 0.1, 80)
	camara.position.set(0, alto / 2 + Math.sin(POSE.altura) * distancia, Math.cos(POSE.altura) * distancia)
	camara.lookAt(0, alto / 2, 0)
	camara.updateMatrixWorld()

	let escena = new Scene()
	let { ventana } = ponerLucesDeEstudio(escena)
	escena.updateMatrixWorld()
	let luces = escena.children.filter(luz => luz instanceof DirectionalLight).map(luz => ({
		hacia: luz.position.clone().sub(luz.target.position).normalize(),
		color: new Vector3(...luz.color.toArray()).multiplyScalar(luz.intensity),
		tapada: luz === ventana
	}))
	let cielo = escena.children.find(luz => luz instanceof HemisphereLight)!
	let arriba = new Vector3(...cielo.color.toArray()).multiplyScalar(cielo.intensity)
	let abajo = new Vector3(...cielo.groundColor.toArray()).multiplyScalar(cielo.intensity)

	// Lo que la ventana no ve está en sombra.
	let deLaVentana = ventana.shadow.camera
	deLaVentana.position.copy(ventana.position)
	deLaVentana.lookAt(ventana.target.position)
	deLaVentana.updateProjectionMatrix()
	deLaVentana.updateMatrixWorld()
	let desdeLaVentana = proyectar(pieza, deLaVentana, SOMBRA, SOMBRA)
	let desdeLaCamara = proyectar(pieza, camara, ancho, altura)
	if (!desdeLaVentana || !desdeLaCamara) return null
	let { profundidad: mapa } = desdeLaVentana
	let { triangulo, pantalla } = desdeLaCamara

	let enLuz = new Vector3()
	let sombraEn = (punto: Vector3): number => {
		enLuz.copy(punto).project(deLaVentana)
		let [x, y] = [Math.floor((enLuz.x + 1) / 2 * SOMBRA), Math.floor((1 - enLuz.y) / 2 * SOMBRA)]
		let tapados = 0
		for (let i = -2; i <= 2; i++) {
			for (let j = -2; j <= 2; j++) if (mapa[(y + i * 4) * SOMBRA + x + j * 4] < enLuz.z - 0.001) tapados++
		}
		return tapados / 25
	}

	let tonos = colores.map(color => new Vector3(...new ColorDeTres(color).toArray()))
	let liso = [1, 3, 5].map(i => parseInt(fondo.slice(i, i + 2), 16))
	let negro = [21, 22, 26]

	let punto = new Vector3()
	let normal = new Vector3()
	let mezclar = (destino: Vector3, datos: Float32Array, [a, b, c]: number[], [u, v, w]: number[]) => destino.set(
		datos[a] * u + datos[b] * v + datos[c] * w,
		datos[a + 1] * u + datos[b + 1] * v + datos[c + 1] * w,
		datos[a + 2] * u + datos[b + 2] * v + datos[c + 2] * w
	)

	let pintarPieza = (i: number, px: number, py: number): number[] => {
		let esquinas = [indice[i] * 3, indice[i + 1] * 3, indice[i + 2] * 3]
		let [a, b, c] = esquinas
		let [ax, ay] = [pantalla[a], pantalla[a + 1]]
		let [bx, by, cx, cy] = [pantalla[b] - ax, pantalla[b + 1] - ay, pantalla[c] - ax, pantalla[c + 1] - ay]
		let area = bx * cy - cx * by
		let v = ((px - ax) * cy - cx * (py - ay)) / area
		let w = (bx * (py - ay) - (px - ax) * by) / area
		mezclar(punto, puntos, esquinas, [1 - v - w, v, w])
		mezclar(normal, normales, esquinas, [1 - v - w, v, w]).normalize()
		// Si se ve el revés de una pared, la luz le llega del otro lado.
		if (normal.dot(camara.position) < normal.dot(punto)) normal.negate()

		let luz = abajo.clone().lerp(arriba, normal.y / 2 + 0.5)
		let corrido = punto.addScaledVector(normal, 0.03)
		luces.forEach(({ hacia, color, tapada }) => {
			let frente = normal.dot(hacia)
			if (frente > 0) luz.addScaledVector(color, frente * (tapada ? 1 - sombraEn(corrido) : 1))
		})
		return revelar(luz.multiply(tonos[pieza.partes[indice[i]]] ?? tonos[0]).divideScalar(Math.PI)).toArray()
	}

	let pintarFondo = (px: number, py: number): number[] => {
		// Dónde toca el piso la línea que sale de la cámara y pasa por este píxel.
		punto.set(px / ancho * 2 - 1, 1 - py / altura * 2, 0.5).unproject(camara).sub(camara.position)
		if (punto.y >= 0) return liso
		punto.multiplyScalar(-camara.position.y / punto.y).add(camara.position)
		let lejos = Math.hypot(punto.x, punto.z)
		if (lejos > 1.45) return liso
		let opacidad = 0.2 * sombraEn(punto) * (1 - entre(0.5, 1.45, lejos))
		return liso.map((valor, i) => valor * (1 - opacidad) + negro[i] * opacidad)
	}

	let pixeles = new Uint8Array(medida.width * medida.height * 3)
	for (let y = 0; y < medida.height; y++) {
		for (let x = 0; x < medida.width; x++) {
			let suma = [0, 0, 0]
			for (let i = 0; i < DOBLE * DOBLE; i++) {
				let [px, py] = [x * DOBLE + i % DOBLE, y * DOBLE + Math.floor(i / DOBLE)]
				let cual = triangulo[py * ancho + px]
				let color = cual < 0 ? pintarFondo(px + 0.5, py + 0.5) : pintarPieza(cual, px + 0.5, py + 0.5)
				suma = suma.map((valor, canal) => valor + color[canal])
			}
			pixeles.set(suma.map(valor => Math.min(255, Math.round(valor / DOBLE ** 2))), (y * medida.width + x) * 3)
		}
	}
	return escribirPng(pixeles, medida)
}
