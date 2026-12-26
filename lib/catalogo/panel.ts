// Las reglas de lo que se carga en el panel. Las usan el formulario, para avisar antes de subir nada, y las
// acciones del servidor, que no confían en lo que mandó el navegador.
import { esColor, FILAMENTOS, LARGO_DE_COMBINACION, type Color } from "./colores.ts"
import { MAXIMO_EN_PORTADA, ORIENTACIONES, type Contorno, type PiezaEnPortada } from "./portada.ts"
import type { Ajustes, Banner, Foto, LugarDeBanner, Medidas, Textos } from "./tipos"

export type ProductoParaGuardar = {
	id: string
	nombre: string
	frase: string
	precio: number | null
	precioAnterior: number | null
	publicado: boolean
	textos: Textos
	medidas: Medidas | null
	partes: { nombre: string, modelo: string, giro: [number, number, number], altura: number, superficie: number }[]
	combinaciones: { nombre: string, colores: Color[], foto: string }[]
	fotos: Foto[]
}

export type BannerParaGuardar = Omit<Banner, "imagen"> & {
	lugar: LugarDeBanner
	// La ruta adentro del bucket. Vacía es sin imagen.
	imagen: string
}

export const LARGO = {
	nombre: 60,
	frase: 120,
	texto: 280,
	parte: 40,
	combinacion: LARGO_DE_COMBINACION,
	titulo: 60,
	acento: 60,
	boton: 30,
	enlace: 300,
	alt: 160,
	demora: 80
}
export const MAXIMO = { partes: 10, combinaciones: 20, fotos: 20, precio: 999_999_999, altura: 2000 }

export const TEXTOS = ["cerca", "partes", "medidas", "colores"] as const satisfies (keyof Textos)[]
const LUGARES: LugarDeBanner[] = ["principal", "secundario"]

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const ARCHIVO = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(glb|webp)$/
const IMAGEN_DE_BANNER = /^banners\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/
// Una dirección de esta web o https. Nunca "//otro-sitio" ni "javascript:". Es la misma regla que la base.
const ENLACE = /^(\/([^/\\\s]\S*)?|https:\/\/\S+)$/

export const esUuid = (valor: unknown): valor is string => typeof valor === "string" && UUID.test(valor)

// ---------- Producto ----------

// "campo" dice a qué parte del formulario hay que ir a arreglarlo.
export type Problema = { campo: string, mensaje: string }

type ParaRevisar = Pick<ProductoParaGuardar, "nombre" | "frase" | "precio" | "precioAnterior" | "publicado" | "textos"> & {
	partes: Pick<ProductoParaGuardar["partes"][number], "nombre" | "altura">[]
	combinaciones: Pick<ProductoParaGuardar["combinaciones"][number], "nombre" | "colores">[]
	fotos: unknown[]
}

const hasta = (texto: string, largo: number) => texto.length <= largo

const ANTERIOR_MAYOR = "El precio anterior tiene que ser mayor que el precio. Si no hay oferta, dejalo vacío."

export const revisarProducto = ({ nombre, frase, precio, precioAnterior, publicado, textos, partes, combinaciones, fotos }: ParaRevisar): Problema | null => {
	if (!nombre || !hasta(nombre, LARGO.nombre)) return { campo: "nombre", mensaje: `Ponele un nombre, de hasta ${LARGO.nombre} letras.` }
	if (!hasta(frase, LARGO.frase)) return { campo: "frase", mensaje: `La frase va en hasta ${LARGO.frase} letras. Acortala un poco.` }
	if (precio !== null && !(precio > 0 && precio <= MAXIMO.precio)) {
		return { campo: "precio", mensaje: "El precio tiene que ser mayor a cero. Si todavía no lo sabés, dejalo vacío." }
	}
	if (precioAnterior !== null && !(precio !== null && precioAnterior > precio && precioAnterior <= MAXIMO.precio)) {
		return { campo: "precioAnterior", mensaje: ANTERIOR_MAYOR }
	}
	let largo = TEXTOS.find(clave => !hasta(textos[clave], LARGO.texto))
	if (largo) return { campo: `texto-${largo}`, mensaje: `Cada texto va en hasta ${LARGO.texto} letras. Acortalo un poco.` }

	if (partes.length > MAXIMO.partes) return { campo: "partes", mensaje: `Un producto puede tener hasta ${MAXIMO.partes} partes.` }
	for (let [i, parte] of partes.entries()) {
		if (!parte.nombre || !hasta(parte.nombre, LARGO.parte)) return { campo: `parte-${i}`, mensaje: `Ponele un nombre a cada parte, de hasta ${LARGO.parte} letras.` }
		if (!(parte.altura >= 0 && parte.altura <= MAXIMO.altura)) return { campo: `altura-${i}`, mensaje: "Revisá la altura: va en milímetros, de 0 para arriba." }
	}

	if (combinaciones.length > MAXIMO.combinaciones) return { campo: "combinaciones", mensaje: `Un producto puede tener hasta ${MAXIMO.combinaciones} combinaciones.` }
	for (let [i, { nombre: deLaCombinacion, colores }] of combinaciones.entries()) {
		if (!deLaCombinacion || !hasta(deLaCombinacion, LARGO.combinacion)) return { campo: `combinacion-${i}`, mensaje: `El nombre de la combinación va en hasta ${LARGO.combinacion} letras.` }
		if (colores.length !== partes.length || colores.length === 0) return { campo: `combinacion-${i}`, mensaje: "Cada combinación necesita un color por parte." }
	}

	if (fotos.length > MAXIMO.fotos) return { campo: "fotos", mensaje: `Un producto puede tener hasta ${MAXIMO.fotos} fotos reales. Sacá alguna.` }

	if (!publicado) return null
	if (partes.length === 0) return { campo: "partes", mensaje: "Para publicarlo falta la pieza. Subí el STL." }
	if (combinaciones.length === 0) return { campo: "combinaciones", mensaje: "Para publicarlo falta al menos una combinación de colores." }
	return null
}

const esObjeto = (valor: unknown): valor is Record<string, unknown> => typeof valor === "object" && valor !== null && !Array.isArray(valor)
const esTexto = (valor: unknown): valor is string => typeof valor === "string"
const esNumero = (valor: unknown): valor is number => typeof valor === "number" && Number.isFinite(valor)
const redondear = (valor: number, decimales: number) => Number(valor.toFixed(decimales))

// Una dirección de archivo solo vale si es de este producto: si no, al guardar uno se podrían tocar los de otro.
const esArchivoDe = (id: string, valor: unknown, extension: string): valor is string => {
	if (!esTexto(valor)) return false
	let carpeta = `productos/${id}/`
	return valor.startsWith(carpeta) && ARCHIVO.test(valor.slice(carpeta.length)) && valor.endsWith(`.${extension}`)
}

const leerParte = (id: string) => (dato: unknown): ProductoParaGuardar["partes"] => {
	if (!esObjeto(dato)) return []
	let { nombre, modelo, giro, altura, superficie } = dato
	if (!esTexto(nombre) || !esArchivoDe(id, modelo, "glb") || !esNumero(altura) || !esNumero(superficie) || superficie <= 0 || superficie >= 1e11) return []
	if (!Array.isArray(giro) || giro.length !== 3 || !giro.every(vuelta => [0, 1, 2, 3].includes(vuelta))) return []
	let [x, y, z] = giro
	// Lo mínimo que guarda la base es un decimal, y una superficie en cero la rechaza.
	return [{ nombre: nombre.trim(), modelo, giro: [x, y, z], altura: redondear(altura, 1), superficie: Math.max(redondear(superficie, 1), 0.1) }]
}

const leerCombinacion = (id: string) => (dato: unknown): ProductoParaGuardar["combinaciones"] => {
	if (!esObjeto(dato)) return []
	let { nombre, colores, foto } = dato
	if (!esTexto(nombre) || !esArchivoDe(id, foto, "webp")) return []
	if (!Array.isArray(colores) || !colores.every(esColor)) return []
	return [{ nombre: nombre.trim(), colores, foto }]
}

const esLado = (valor: unknown): valor is number => Number.isInteger(valor) && Number(valor) > 0 && Number(valor) <= 10_000

const leerFoto = (id: string) => (dato: unknown): Foto[] => {
	if (!esObjeto(dato)) return []
	let { archivo, ancho, alto } = dato
	return esArchivoDe(id, archivo, "webp") && esLado(ancho) && esLado(alto) ? [{ archivo, ancho, alto }] : []
}

const leerMedidas = (dato: unknown): Medidas | null => {
	if (!esObjeto(dato)) return null
	let { ancho, alto, profundo } = dato
	if (!esNumero(ancho) || !esNumero(alto) || !esNumero(profundo)) return null
	let medidas = { ancho: redondear(ancho, 1), alto: redondear(alto, 1), profundo: redondear(profundo, 1) }
	return Object.values(medidas).every(medida => medida > 0 && medida < 100_000) ? medidas : null
}

// Lo que llega del navegador puede ser cualquier cosa. Devuelve null si no tiene la forma de un producto.
export const leerProducto = (dato: unknown): ProductoParaGuardar | null => {
	if (!esObjeto(dato)) return null
	let { id, nombre, frase, precio, precioAnterior, publicado, textos, medidas, partes, combinaciones, fotos } = dato
	if (!esUuid(id) || !esTexto(nombre) || !esTexto(frase) || typeof publicado !== "boolean") return null
	if (precio !== null && !esNumero(precio)) return null
	if (precioAnterior !== null && !esNumero(precioAnterior)) return null
	if (!esObjeto(textos) || !TEXTOS.every(clave => esTexto(textos[clave]))) return null
	if (!Array.isArray(partes) || !Array.isArray(combinaciones) || !Array.isArray(fotos)) return null
	if (partes.length > MAXIMO.partes || combinaciones.length > MAXIMO.combinaciones || fotos.length > MAXIMO.fotos) return null

	let producto: ProductoParaGuardar = {
		id,
		nombre: nombre.trim(),
		frase: frase.trim(),
		precio: precio === null ? null : redondear(precio, 2),
		precioAnterior: precioAnterior === null ? null : redondear(precioAnterior, 2),
		publicado,
		textos: {
			cerca: String(textos.cerca).trim(),
			partes: String(textos.partes).trim(),
			medidas: String(textos.medidas).trim(),
			colores: String(textos.colores).trim()
		},
		medidas: leerMedidas(medidas),
		partes: partes.flatMap(leerParte(id)),
		combinaciones: combinaciones.flatMap(leerCombinacion(id)),
		fotos: fotos.flatMap(leerFoto(id))
	}
	let completo = producto.partes.length === partes.length && producto.combinaciones.length === combinaciones.length && producto.fotos.length === fotos.length
	return completo && (partes.length === 0 || producto.medidas) ? producto : null
}

// ---------- Portada ----------

export type PortadaParaGuardar = { carpeta: string, firma: string, piezas: PiezaEnPortada[] }

const FIRMA = /^[0-9a-f]{64}$/
const MAXIMO_DE_PUNTOS = 1500

export const esFirma = (valor: unknown): valor is string => esTexto(valor) && FIRMA.test(valor)

const esPorciento = (valor: unknown): valor is number => esNumero(valor) && valor >= 0 && valor <= 100

const leerContorno = (dato: unknown): Contorno | null => (
	Array.isArray(dato) && dato.length <= MAXIMO_DE_PUNTOS && dato.every(punto => Array.isArray(punto) && punto.length === 2 && punto.every(esPorciento))
		? dato.map(([x, y]) => [x, y])
		: null
)

// Las siluetas terminan en el CSS de la home: acá se asegura que sean solo números. La usan el panel al guardar y
// la web al leer.
export const leerPiezas = (dato: unknown): PiezaEnPortada[] | null => {
	if (!Array.isArray(dato) || dato.length > MAXIMO_EN_PORTADA) return null
	let piezas = dato.flatMap(pieza => {
		if (!esObjeto(pieza) || !esUuid(pieza.producto)) return []
		let [ancho, angosto] = ORIENTACIONES.map(orientacion => leerContorno(pieza[orientacion]))
		return ancho && angosto ? [{ producto: pieza.producto, ancho, angosto }] : []
	})
	return piezas.length === dato.length ? piezas : null
}

export const leerPortada = (dato: unknown): PortadaParaGuardar | null => {
	if (!esObjeto(dato)) return null
	let { carpeta, firma } = dato
	let piezas = leerPiezas(dato.piezas)
	return esUuid(carpeta) && esFirma(firma) && piezas ? { carpeta, firma, piezas } : null
}

// ---------- Banners ----------

export const revisarBanner = ({ titulo, acento, texto, boton, enlace, imagenAlt }: Omit<BannerParaGuardar, "lugar" | "imagen">): Problema | null => {
	if (!titulo || !hasta(titulo, LARGO.titulo)) return { campo: "titulo", mensaje: `Falta el título. Va en hasta ${LARGO.titulo} letras.` }
	if (!hasta(acento, LARGO.acento)) return { campo: "acento", mensaje: `El segundo renglón va en hasta ${LARGO.acento} letras.` }
	if (!hasta(texto, LARGO.texto)) return { campo: "texto", mensaje: `El texto va en hasta ${LARGO.texto} letras.` }
	if (!hasta(boton, LARGO.boton)) return { campo: "boton", mensaje: `El botón va en hasta ${LARGO.boton} letras.` }
	if (boton && !enlace) return { campo: "enlace", mensaje: "Falta a dónde lleva el botón. Si no querés botón, borrá su texto." }
	if (enlace && !boton) return { campo: "boton", mensaje: "Falta qué dice el botón. Si no querés botón, borrá el enlace." }
	if (enlace && (!ENLACE.test(enlace) || !hasta(enlace, LARGO.enlace))) {
		return { campo: "enlace", mensaje: "El enlace empieza con / si es de esta web, como /#productos, o con https:// si es de otra. Sin espacios." }
	}
	if (!hasta(imagenAlt, LARGO.alt)) return { campo: "imagenAlt", mensaje: `La descripción va en hasta ${LARGO.alt} letras.` }
	return null
}

export const leerBanner = (dato: unknown): BannerParaGuardar | null => {
	if (!esObjeto(dato)) return null
	let { lugar, titulo, acento, texto, boton, enlace, imagen, imagenAlt } = dato
	let encontrado = LUGARES.find(posible => posible === lugar)
	if (!encontrado || !esTexto(titulo) || !esTexto(acento) || !esTexto(texto) || !esTexto(boton)) return null
	if (!esTexto(enlace) || !esTexto(imagen) || !esTexto(imagenAlt)) return null
	if (imagen && !IMAGEN_DE_BANNER.test(imagen)) return null
	return {
		lugar: encontrado,
		titulo: titulo.trim(),
		acento: acento.trim(),
		texto: texto.trim(),
		boton: boton.trim(),
		enlace: enlace.trim(),
		imagen,
		// Sin imagen no hay nada que describir.
		imagenAlt: imagen ? imagenAlt.trim() : ""
	}
}

// ---------- Ajustes ----------

// Entiende el número como lo escribe cualquiera ("03476 15 12-3456", "+54 9 341…") y devuelve lo que pide wa.me:
// código de país, 9, área y número. Null si no parece un celular.
export const leerWhatsapp = (texto: string): string | null => {
	let digitos = texto.replace(/\D/g, "").replace(/^00/, "")
	if (!digitos) return texto.trim() ? null : ""
	// De otro país: solo si vino con el +.
	if (/^\s*(\+|00)/.test(texto) && !digitos.startsWith("54")) return /^\d{10,15}$/.test(digitos) ? digitos : null

	let nacional = digitos.replace(/^54(?=\d{10,})/, "").replace(/^9(?=\d{10})/, "").replace(/^0/, "")
	if (nacional.length === 12) {
		// El 15 va después del área, que tiene de dos a cuatro números.
		let area = nacional.startsWith("1115") ? 2 : [3, 4].find(largo => nacional.startsWith("15", largo))
		if (area) nacional = nacional.slice(0, area) + nacional.slice(area + 2)
	}
	return /^[1-9]\d{9}$/.test(nacional) ? `549${nacional}` : null
}

// "+54 9 3476123456". El área no se separa porque puede tener dos, tres o cuatro números.
export const mostrarWhatsapp = (numero: string): string => numero && `+${numero.replace(/^549(?=\d{10}$)/, "54 9 ")}`

// Acepta el usuario, con o sin arroba, o el link entero.
export const leerInstagram = (texto: string): string | null => {
	let usuario = texto.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "")
	return /^[A-Za-z0-9._]{0,30}$/.test(usuario) ? usuario : null
}

export const leerAjustes = (dato: unknown): { ajustes: Ajustes, problema: null } | { ajustes: null, problema: Problema } => {
	let { whatsapp, instagram, demora, colores } = esObjeto(dato) ? dato : {}
	let numero = esTexto(whatsapp) ? leerWhatsapp(whatsapp) : null
	if (numero === null) {
		return { ajustes: null, problema: { campo: "whatsapp", mensaje: "Ese número no parece un celular. Poné el código de área y el número, por ejemplo 3476 123456." } }
	}
	let usuario = esTexto(instagram) ? leerInstagram(instagram) : null
	if (usuario === null) {
		return { ajustes: null, problema: { campo: "instagram", mensaje: "Ese usuario no puede ser de Instagram. Copialo como figura en tu perfil, por ejemplo cretonalabs." } }
	}
	if (!esTexto(demora) || !hasta(demora.trim(), LARGO.demora)) {
		return { ajustes: null, problema: { campo: "demora", mensaje: `La demora va en hasta ${LARGO.demora} letras.` } }
	}
	let marcados = Array.isArray(colores) ? colores : null
	if (!marcados?.every(color => FILAMENTOS.some(filamento => filamento.color === color))) {
		return { ajustes: null, problema: { campo: "colores", mensaje: "Uno de los colores no está en la lista. Recargá la página y marcalos de nuevo." } }
	}
	// Siempre en el orden de la lista y sin repetir.
	let hay = FILAMENTOS.map(({ color }) => color).filter(color => marcados.includes(color))
	return { ajustes: { whatsapp: numero, instagram: usuario, demora: demora.trim(), colores: hay }, problema: null }
}

// ---------- Errores de la base ----------

export const NO_SE_GUARDO = "No se pudo guardar. Fijate la conexión y probá de nuevo."

// Lo que dicen guardar_producto y las reglas de la migración, en criollo.
const EXPLICACIONES: [string, string][] = [
	["un_color_por_parte", "Cada combinación necesita un color por parte. Revisá los colores y volvé a guardar."],
	["faltan_partes", "Para publicarlo falta la pieza. Subí el STL."],
	["faltan_combinaciones", "Para publicarlo falta al menos una combinación de colores."],
	["falta_whatsapp", "Para publicar falta tu WhatsApp, que es a donde escriben para pedir. Cargalo en Ajustes."],
	["falta_id", NO_SE_GUARDO],
	["productos_nombre_largo", `El nombre va en hasta ${LARGO.nombre} letras.`],
	["productos_frase_larga", `La frase va en hasta ${LARGO.frase} letras.`],
	["productos_textos_largos", `Cada texto va en hasta ${LARGO.texto} letras.`],
	["productos_precio_positivo", "El precio tiene que ser mayor a cero. Si todavía no lo sabés, dejalo vacío."],
	["productos_precio_anterior_mayor", ANTERIOR_MAYOR],
	["productos_medidas_positivas", "No pude medir la pieza. Volvé a subir el STL."],
	["productos_publicado_completo", "Para publicarlo faltan las medidas de la pieza. Volvé a subir el STL."],
	["productos_slug", "Ya hay otro producto con esa dirección. Cambiale un poco el nombre."],
	["partes_nombre_largo", `El nombre de cada parte va en hasta ${LARGO.parte} letras.`],
	["partes_modelo_valido", "No encontré el modelo de una parte. Volvé a subir el STL."],
	["partes_", "No pude guardar una de las partes. Volvé a subir su STL."],
	["combinaciones_colores_validos", "Uno de los colores no se entiende. Elegilo de nuevo."],
	["combinaciones_nombre_largo", `El nombre de la combinación va en hasta ${LARGO.combinacion} letras.`],
	["combinaciones_", "No pude guardar una combinación. Revisá sus colores y volvé a guardar."],
	["fotos_", "No pude guardar una de las fotos reales. Sacala y volvé a subirla."],
	["banners_enlace_valido", "El enlace empieza con / si es de esta web o con https:// si es de otra."],
	["banners_boton_con_enlace", "El botón y el enlace van juntos: completá los dos o dejá los dos vacíos."],
	["banners_", "Hay un texto del banner demasiado largo. Acortalo y volvé a guardar."],
	["ajustes_whatsapp_valido", "Ese número no parece un celular. Poné el código de área y el número."],
	["ajustes_", "Revisá los ajustes: hay un dato con una forma que no va."]
]

export const explicarError = ({ message }: { message: string }): string => (
	EXPLICACIONES.find(([clave]) => message.includes(clave))?.[1] ?? NO_SE_GUARDO
)
