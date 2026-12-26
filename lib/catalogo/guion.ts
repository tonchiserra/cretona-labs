// Qué hace la pieza en cada escena de la página de producto. Son datos y funciones puras: acá no hay ni
// navegador ni Three.js. Del scroll sale un momento, y del momento sale cómo está la pieza.

// Cómo está la pieza en un momento. Todo es continuo, para poder atarlo al scroll.
export type Estado = {
	// Vueltas alrededor del eje, en radianes. No tiene límite: 2π es una vuelta entera.
	giro: number
	// Cuánto mira la cámara desde arriba, en radianes. 0 es de frente.
	altura: number
	// Cuánto se separan las partes, de 0 (armada) a 1.
	separacion: number
	// Cuánto bajó lo que se le pone encima, de 0 (afuera del cuadro) a 1 (apoyado).
	puesta: number
	// Dónde va en el cuadro, en fracciones del ancho y del alto. 0 es el centro; 0.25, un cuarto a la derecha o arriba.
	x: number
	y: number
	// Tamaño en el cuadro. 1 es el de la foto.
	escala: number
}

// La pose de las fotos. La portada arranca igual, y por eso el 3D reemplaza a la foto sin que se note.
export const POSE: Estado = {
	giro: -0.55,
	altura: 0.17,
	separacion: 0,
	puesta: 0,
	x: 0,
	y: 0,
	escala: 1
}

// Tamaño de las fotos, 4:5. En un cuadro de otra proporción la pieza se ve como la foto con object-fit: contain.
export const FOTO = { ancho: 960, alto: 1200 }

// Cuánto se corre cada parte de la de al lado cuando se separan, en promedio y en altos de la pieza.
export const SEPARACION = 0.32

// A dónde va cada parte cuando se separan, de abajo para arriba. Entre todas se reparten siempre lo mismo, y la que está
// metida en la de abajo se corre más: así queda el mismo aire entre una y otra. Se abren desde el medio, para que la
// pieza no se vaya del cuadro.
export const separar = (partes: { desde: number, hasta: number }[], alto: number): number[] => {
	let total = alto * SEPARACION * Math.max(partes.length - 1, 0)
	let metidas = partes.slice(1).map(({ desde }, i) => Math.max(0, partes[i].hasta - desde))
	let suma = metidas.reduce((previas, metida) => previas + metida, 0)
	let lugar = -total / 2
	return [lugar, ...metidas.map(metida => (
		lugar += suma > total ? (total * metida) / suma : metida + (total - suma) / metidas.length
	))]
}

export type IdDeEscena = "portada" | "cerca" | "uso" | "partes" | "medidas" | "colores" | "cierre"

// El marco de la foto en la pantalla: su centro y su tamaño, en fracciones. La foto fija usa el mismo.
export type Caja = { x: number, y: number, ancho: number, alto: number }

type Postura = Omit<Estado, "x" | "y" | "escala"> & {
	// Achica o agranda la pieza adentro de su caja.
	tamanio: number
}

export type Toma = Postura & {
	// En qué parte de la escena pasa, de 0 a 1.
	en: number
	// Llega sin frenar ni arrancar de a poco. Para lo que tiene que ir a la par del dedo.
	pareja?: boolean
}

export type Escena = {
	id: IdDeEscena
	// Cuántas pantallas de scroll se queda, además de la que tarda en llegar.
	dura: number
	// De qué lado va la pieza en pantalla ancha. Se alterna con el texto.
	lado: "derecha" | "izquierda"
	ancha: Caja
	angosta: Caja
	tomas: Toma[]
}

type Boceto = Pick<Escena, "id" | "dura" | "angosta"> & { ancha?: Partial<Caja>, tomas: (Partial<Toma> & { en: number })[] }

const VUELTA = Math.PI * 2
const QUIETA: Postura = { ...POSE, tamanio: 1 }

// En pantalla ancha la pieza va a la derecha; en las escenas impares se espeja.
const AL_COSTADO: Caja = { x: 0.735, y: 0.51, ancho: 0.62, alto: 1.06 }

export type DatosDelGuion = {
	partes: number
	// Si se muestra con algo puesto, como un soporte con su tablet.
	enUso?: boolean
	conMedidas: boolean
	conColores: boolean
}

export const armarGuion = ({ partes, enUso = false, conMedidas, conColores }: DatosDelGuion): Escena[] => {
	let bocetos: (Boceto | false)[] = [
		{
			id: "portada",
			dura: 0,
			ancha: { x: 0.75, y: 0.505, ancho: 0.66, alto: 1.1 },
			angosta: { x: 0.5, y: 0.55, ancho: 1.22, alto: 0.64 },
			tomas: [{ en: 0 }]
		},
		partes > 0 && {
			id: "cerca",
			dura: 1.6,
			angosta: { x: 0.5, y: 0.67, ancho: 1.2, alto: 0.7 },
			// Da una vuelta entera a la par del scroll, mientras se acerca y se la mira un poco de arriba.
			tomas: [
				{ en: 0, giro: 0.3, altura: 0.12 },
				{ en: 0.5, giro: 3.5, altura: 0.4, tamanio: 1.12, pareja: true },
				{ en: 1, giro: 6.7, altura: 0.14, tamanio: 1, pareja: true }
			]
		},
		partes > 0 && enUso && {
			id: "uso",
			dura: 1.1,
			// Con lo de arriba puesto es más alta: va más chica y más abajo.
			ancha: { y: 0.59 },
			angosta: { x: 0.5, y: 0.75, ancho: 1.2, alto: 0.7 },
			// Baja mientras llega la escena y se va con ella: así nunca cruza por atrás del texto. En el medio gira
			// de a poco, de casi de frente a casi de perfil, para que se vea cómo queda apoyada.
			tomas: [
				{ en: 0, giro: 0.42, altura: 0.12, tamanio: 0.84, puesta: 1 },
				{ en: 1, giro: 0.95, altura: 0.16, pareja: true }
			]
		},
		partes > 1 && {
			id: "partes",
			dura: 1.3,
			// Un poco al medio: a la derecha van los nombres de las partes.
			ancha: { x: 0.71 },
			angosta: { x: 0.36, y: 0.68, ancho: 1.12, alto: 0.72 },
			tomas: [
				{ en: 0, giro: 3 },
				// Separadas ocupan más alto: se achica lo justo para que entren todas.
				{ en: 0.34, giro: 3.7, altura: 0.1, separacion: 1, tamanio: 1.08 / (1 + SEPARACION * (partes - 1)) },
				{ en: 0.72, giro: 4.2, pareja: true },
				{ en: 1, giro: 5, altura: 0.17, separacion: 0, tamanio: 1 }
			]
		},
		conMedidas && {
			id: "medidas",
			dura: 0.6,
			ancha: { x: 0.7, y: 0.5, ancho: 0.5, alto: 0.98 },
			// Con lugar a los costados para las líneas y sus números.
			angosta: { x: 0.49, y: 0.64, ancho: 0.95, alto: 0.6 },
			// De costado y un poco desde arriba: así se ven los tres lados que se miden.
			tomas: [{ en: 0, giro: POSE.giro, altura: 0.32 }]
		},
		conColores && {
			id: "colores",
			dura: 0.6,
			// Entre el texto y los colores, que ocupan todo el renglón de abajo.
			angosta: { x: 0.5, y: 0.5, ancho: 1.1, alto: 0.52 },
			tomas: [{ en: 0, giro: POSE.giro, altura: POSE.altura }]
		},
		{
			id: "cierre",
			// Acá está el botón para pedir: se queda quieto un rato.
			dura: 0.6,
			angosta: { x: 0.5, y: 0.775, ancho: 1.1, alto: 0.52 },
			tomas: [{ en: 0, giro: POSE.giro, altura: POSE.altura }]
		}
	]

	let anterior = -Infinity
	return bocetos.filter(boceto => boceto !== false).map(({ tomas, ancha, ...boceto }, i): Escena => {
		let lado = i % 2 === 0 ? "derecha" as const : "izquierda" as const
		let caja = { ...AL_COSTADO, ...ancha }
		let previa: Toma = { ...QUIETA, en: 0 }
		return {
			...boceto,
			lado,
			ancha: lado === "derecha" ? caja : { ...caja, x: 1 - caja.x },
			// Cada toma arranca de la anterior: en la lista solo está lo que cambia.
			tomas: tomas.map(({ pareja = false, ...toma }) => {
				previa = { ...previa, ...toma, pareja }
				// Siempre gira para el mismo lado, también al pasar de escena.
				while (previa.giro < anterior) previa.giro += VUELTA
				anterior = previa.giro
				return previa
			})
		}
	})
}

// Entre qué puntos del scroll cada escena ocupa toda la pantalla. De uno al siguiente, va llegando la próxima.
export type Tramo = { desde: number, hasta: number }

export type Momento = {
	escena: number
	// Cuánto se recorrió de la escena, de 0 a 1.
	avance: number
	// Cuánto entró la que sigue, de 0 a 1.
	salida: number
}

const entre = (valor: number, minimo: number, maximo: number) => Math.min(maximo, Math.max(minimo, valor))

export const momentoEn = (scroll: number, tramos: Tramo[]): Momento => {
	let escena = Math.max(0, tramos.findLastIndex(({ desde }) => desde <= scroll))
	let { desde, hasta } = tramos[escena]
	let proxima = tramos[escena + 1]
	return {
		escena,
		avance: hasta > desde ? entre((scroll - desde) / (hasta - desde), 0, 1) : 0,
		salida: proxima ? entre((scroll - hasta) / (proxima.desde - hasta), 0, 1) : 0
	}
}

// Arranca y frena de a poco.
const suave = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2

const mezclar = <T extends Record<string, number>>(a: T, b: T, cuanto: number): T => (
	Object.fromEntries(Object.keys(a).map(clave => [clave, a[clave] + (b[clave] - a[clave]) * cuanto])) as T
)

const soloPostura = ({ giro, altura, separacion, puesta, tamanio }: Toma): Postura => (
	{ giro, altura, separacion, puesta, tamanio }
)

const posturaEn = ({ tomas }: Escena, avance: number): Postura => {
	let i = Math.max(0, tomas.findLastIndex(({ en }) => en <= avance))
	let toma = tomas[i]
	let proxima = tomas[i + 1]
	if (!proxima) return soloPostura(toma)
	let parte = (avance - toma.en) / (proxima.en - toma.en)
	return mezclar(soloPostura(toma), soloPostura(proxima), proxima.pareja ? parte : suave(parte))
}

export type Pantalla = {
	ancho: number
	// Lo que se ve siempre, aunque el celular muestre la barra de direcciones.
	alto: number
	// El alto del canvas, que llega hasta abajo cuando la barra se esconde.
	lienzo: number
	angosta: boolean
}

const PROPORCION = FOTO.ancho / FOTO.alto

// De la caja en la pantalla a la posición y el tamaño adentro del canvas.
const encuadrar = (caja: Caja, { ancho, alto, lienzo }: Pantalla): Pick<Estado, "x" | "y" | "escala"> => ({
	x: caja.x - 0.5,
	y: 0.5 - (caja.y * alto) / lienzo,
	escala: Math.min(caja.alto * alto, (caja.ancho * ancho) / PROPORCION) / Math.min(lienzo, ancho / PROPORCION)
})

export const estadoEn = (guion: Escena[], { escena, avance, salida }: Momento, pantalla: Pantalla): Estado => {
	let en = (i: number, cuanto: number) => {
		let { tamanio, ...postura } = posturaEn(guion[i], cuanto)
		let { escala, ...lugar } = encuadrar(pantalla.angosta ? guion[i].angosta : guion[i].ancha, pantalla)
		return { ...postura, ...lugar, escala: escala * tamanio }
	}
	let actual = en(escena, avance)
	return salida > 0 && escena < guion.length - 1 ? mezclar(actual, en(escena + 1, 0), suave(salida)) : actual
}
