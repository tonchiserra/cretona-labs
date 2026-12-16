// Siluetas de las piezas impresas. Cada tramo es una curva de Bézier del lado derecho, de arriba
// para abajo: [x, y] por punto. De acá salen el dibujo plano y la pieza en 3D.
type Punto = [number, number]
type Tramo = [Punto, Punto, Punto, Punto]

export type Corte = { radio: number, y: number }

export const ANCHO = 240
export const ALTO = 320

const CENTRO = ANCHO / 2
const PASOS = 60

const bezier = (a: number, b: number, c: number, d: number, t: number): number => {
	let u = 1 - t
	return u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d
}

const crearForma = (lado: Tramo[]) => {
	let espejo = ([x, y]: Punto): string => `${ANCHO - x} ${y}`
	let punto = ([x, y]: Punto): string => `${x} ${y}`

	// El lado derecho baja y el izquierdo, espejado, vuelve a subir.
	let silueta = [
		`M${punto(lado[0][0])}`,
		...lado.map(([, b, c, d]) => `C${punto(b)} ${punto(c)} ${punto(d)}`),
		`L${espejo(lado[lado.length - 1][3])}`,
		...lado.toReversed().map(([a, b, c]) => `C${espejo(c)} ${espejo(b)} ${espejo(a)}`),
		"Z"
	].join("")

	// De la base a la punta, que es como se imprime.
	let perfil: Corte[] = lado.flatMap(([a, b, c, d], tramo) => Array.from({ length: PASOS + 1 }, (_, i) => ({
		radio: bezier(a[0], b[0], c[0], d[0], i / PASOS) - CENTRO,
		y: bezier(a[1], b[1], c[1], d[1], i / PASOS)
	})).slice(tramo === 0 ? 0 : 1)).toReversed()

	let area = 0
	let areas = perfil.map(({ radio, y }, i) => {
		let previo = perfil[i - 1]
		if (previo) area += (previo.radio + radio) * (previo.y - y)
		return area
	})

	// Altura a la que llega la pieza cuando se imprimió esa proporción (0 a 1).
	// Va por área y no por alto: si no, las partes anchas parecerían valer menos de lo que valen.
	let alturaPara = (proporcion: number): number => {
		let buscada = Math.min(Math.max(proporcion, 0), 1) * area
		let i = areas.findIndex(acumulada => acumulada >= buscada)
		if (i === 0) return perfil[0].y
		if (i === -1) return perfil[perfil.length - 1].y

		let tramo = areas[i] - areas[i - 1]
		let avance = tramo === 0 ? 0 : (buscada - areas[i - 1]) / tramo
		return perfil[i - 1].y + (perfil[i].y - perfil[i - 1].y) * avance
	}

	return { silueta, perfil, alturaPara }
}

// El florero Onda del manual de marca.
export const FLORERO = crearForma([
	[[176, 8], [176, 44], [144, 56], [144, 90]],
	[[144, 90], [144, 126], [212, 138], [212, 198]],
	[[212, 198], [212, 252], [166, 262], [166, 312]]
])

// Lámpara hongo de los 70: pantalla, cuello y pie.
export const LAMPARA = crearForma([
	[[120, 14], [196, 14], [228, 70], [230, 124]],
	[[230, 124], [230.5, 135], [226, 139], [214, 140]],
	[[214, 140], [190, 141.5], [168, 142.5], [146, 144]],
	[[146, 144], [141, 180], [141, 214], [148, 240]],
	[[148, 240], [154, 262], [182, 268], [184, 298]],
	[[184, 298], [184.5, 308], [180, 312], [170, 312]]
])

// Donde termina el pie y empieza la pantalla.
export const BORDE_DE_PANTALLA = 144
