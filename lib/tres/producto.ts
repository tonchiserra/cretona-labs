// La pieza de un producto en 3D. La usan la página pública, que la mueve con el scroll, y el panel, que la
// muestra mientras cargás el STL y le saca las fotos. Se carga aparte, después de que la página ya se ve.
import {
	Box3,
	BufferAttribute,
	BufferGeometry,
	Color as ColorDeTres,
	DoubleSide,
	Group,
	Mesh,
	MeshStandardMaterial,
	NeutralToneMapping,
	PCFShadowMap,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShadowMaterial,
	Vector3,
	WebGLRenderer
} from "three"
import { NEUTRO, type Color } from "../catalogo/colores"
import { FOTO, POSE, separar, type Estado } from "../catalogo/guion"
import type { Tablet } from "../catalogo/enUso"
import type { Medidas, Parte } from "../catalogo/tipos"
import { leerGlb, type Eje, type Malla } from "./glb"
import { ponerLucesDeEstudio } from "./luces"
import { crearTablet } from "./tablet"

export type ParteEnEscena = Pick<Parte, "giro" | "altura"> & {
	// En mm, con Y para arriba. En el panel sale del STL recién leído; en la web, del GLB.
	geometria: BufferGeometry
}

// Viven en el guion, que no depende de Three.js: así la página las puede usar antes de que cargue el 3D.
export { FOTO, POSE, type Estado }

const PROPORCION = FOTO.ancho / FOTO.alto
export const CAMPO = 22
// Alto de la pieza en la escena, para el que están pensadas las luces.
export const TAMANIO = 3
// Cuánto aire queda alrededor en la foto.
export const AIRE = 1.32
// Más que esto no se nota y a una pantalla grande le cuesta.
const PIXELES = 4_500_000
const QUIETO = 0.0004
const VELOCIDAD = 9
// Desde qué altura baja la tablet, en mm: afuera del cuadro, también en un celular.
const DESDE_ARRIBA = 480
// Cuánto tarda en cambiar de color, en segundos.
const PINTAR = 0.75

// Un blanco puro devuelve toda la luz y se pierden las curvas: en la pieza va apenas más bajo. Y un poco frío, porque
// la luz del estudio es cálida y si no parece crema.
const tonoDe = (color: Color): string => color === "#ffffff" ? "#e9eaec" : color

export const armarGeometria = ({ posiciones, normales, indice, eje }: Malla): BufferGeometry => {
	let geometria = new BufferGeometry()
		.setAttribute("position", new BufferAttribute(posiciones, 3))
		.setAttribute("normal", new BufferAttribute(normales, 3))
		.setIndex(new BufferAttribute(indice, 1))
	geometria.userData = { eje }
	return geometria
}

// Lo contrario, para volver a alivianarla.
export const desarmarGeometria = (geometria: BufferGeometry): Malla => ({
	posiciones: geometria.getAttribute("position").array as Float32Array,
	normales: geometria.getAttribute("normal").array as Float32Array,
	indice: geometria.getIndex()!.array as Uint32Array,
	eje: geometria.userData.eje
})

export const cargarModelo = async (url: string): Promise<BufferGeometry> => {
	let respuesta = await fetch(url)
	if (!respuesta.ok) throw new Error(`No pude bajar el modelo: ${respuesta.status}`)
	return armarGeometria(leerGlb(await respuesta.arrayBuffer()))
}

// Una copia girada, centrada y apoyada a su altura. La que trae su eje se queda corrida, como va en la pieza armada.
export const acomodar = ({ geometria, giro: [x, y, z], altura }: ParteEnEscena): BufferGeometry => {
	let propia = geometria.clone()
	let eje: Eje | undefined = geometria.userData.eje
	if (eje) propia.translate(-eje[0], 0, -eje[1])
	propia.rotateX(x * Math.PI / 2).rotateY(y * Math.PI / 2).rotateZ(z * Math.PI / 2)
	propia.computeBoundingBox()
	let { min, max } = propia.boundingBox!
	return propia.translate(eje ? 0 : -(min.x + max.x) / 2, altura - min.y, eje ? 0 : -(min.z + max.z) / 2)
}

type Uniforme<T> = { value: T }

type Uniformes = {
	// Hasta qué altura llegó el color nuevo. De ahí para arriba sigue el de antes.
	pintado: Uniforme<number>
	antes: Uniforme<ColorDeTres>
}

const crearMaterial = ({ pintado, antes }: Uniformes) => {
	let material = new MeshStandardMaterial({ roughness: 0.62, side: DoubleSide })
	material.onBeforeCompile = shader => {
		shader.uniforms.uPintado = pintado
		shader.uniforms.uAntes = antes
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPieza = position;")
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;\nuniform float uPintado;\nuniform vec3 uAntes;")
			.replace("#include <color_fragment>", "#include <color_fragment>\nif (vPieza.y > uPintado) diffuseColor.rgb = uAntes;")
			// El revés de una pared va parejo y más oscuro.
			.replace("#include <opaque_fragment>", "if (!gl_FrontFacing) outgoingLight = diffuseColor.rgb * 0.55;\n#include <opaque_fragment>")
	}
	return material
}

export const crearEscenaDeProducto = (partes: ParteEnEscena[], tablet: Tablet | null = null) => {
	let canvas = document.createElement("canvas")
	let render = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" })
	render.toneMapping = NeutralToneMapping
	render.toneMappingExposure = 1.02
	render.shadowMap.enabled = true
	render.shadowMap.type = PCFShadowMap

	let escena = new Scene()
	let camara = new PerspectiveCamera(CAMPO, 1, 0.1, 80)
	ponerLucesDeEstudio(escena)

	// De las partes acomodadas en más, todo se mide en mm.
	let pintado = { value: Infinity }
	let anteriores = partes.map(() => ({ value: new ColorDeTres() }))
	let mallas = partes.map((parte, i) => {
		let malla = new Mesh(acomodar(parte), crearMaterial({ pintado, antes: anteriores[i] }))
		malla.castShadow = true
		malla.receiveShadow = true
		return malla
	})
	let pieza = new Group()
	if (mallas.length > 0) pieza.add(...mallas)
	// Gira con la pieza, pero no cuenta para las medidas ni para el encuadre.
	let puesta = tablet && crearTablet(tablet)
	if (puesta) pieza.add(puesta.grupo)
	let recostada = ((tablet?.inclinacion ?? 0) * Math.PI) / 180
	escena.add(pieza)

	let caja = new Box3()
	mallas.forEach(({ geometry }) => {
		geometry.computeBoundingBox()
		caja.union(geometry.boundingBox!)
	})
	let medida = caja.isEmpty() ? new Vector3(1, 1, 1) : caja.getSize(new Vector3())
	let medidas: Medidas = { ancho: medida.x, alto: medida.y, profundo: medida.z }
	let separadas = separar(mallas.map(({ geometry }) => ({ desde: geometry.boundingBox!.min.y, hasta: geometry.boundingBox!.max.y })), medida.y)
	// Al girar ocupa el ancho de su diagonal.
	let diagonal = Math.hypot(medida.x, medida.z)
	let escala = TAMANIO / Math.max(medida.y, diagonal / PROPORCION)
	pieza.scale.setScalar(escala)
	let alto = medida.y * escala

	let sombra = new ShadowMaterial({ color: "#15161a", opacity: 0.2 })
	// Se desvanece antes de llegar al borde de la foto: si no, quedaría cortada.
	sombra.onBeforeCompile = shader => {
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec2 vPiso;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPiso = position.xy;")
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying vec2 vPiso;")
			.replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(0.5, 1.45, length(vPiso));")
	}
	let piso = new Mesh(new PlaneGeometry(30, 30), sombra)
	piso.rotation.x = -Math.PI / 2
	piso.receiveShadow = true
	escena.add(piso)

	let actual = { ...POSE }
	let objetivo = { ...POSE }
	let tonos = mallas.map(() => new ColorDeTres(tonoDe(NEUTRO)))
	// Cuánto subió el cambio de color, de 0 a 1.
	let pintura = 1
	let ancho = 1
	let altoDeCuadro = 1
	let densidad = 1
	let cuadro = 0
	let antes = 0
	let lentos = 0
	// Lo que la persona la giró con el dedo, aparte de lo que manda el scroll.
	let propio = 0
	let impulso = 0
	let alDibujar: (() => void) | null = null

	let encuadrar = () => {
		let { altura, x, y, escala: zoom } = actual
		let distancia = (TAMANIO * AIRE) / 2 / Math.tan((CAMPO * Math.PI) / 360)
		camara.position.set(0, alto / 2 + Math.sin(altura) * distancia, Math.cos(altura) * distancia)
		camara.lookAt(0, alto / 2, 0)
		let proporcion = ancho / altoDeCuadro
		camara.aspect = proporcion
		// Más angosto que la foto: se abre el campo para que entre igual, sin mover la cámara ni cambiar la perspectiva.
		let abrir = Math.max(1, PROPORCION / proporcion) / zoom
		camara.fov = (Math.atan(Math.tan((CAMPO * Math.PI) / 360) * abrir) * 360) / Math.PI
		camara.setViewOffset(ancho, altoDeCuadro, -x * ancho, y * altoDeCuadro, ancho, altoDeCuadro)
		camara.updateProjectionMatrix()
		camara.updateMatrixWorld()
	}

	let dibujar = () => {
		pieza.rotation.y = actual.giro + propio
		mallas.forEach((malla, i) => { malla.position.y = separadas[i] * actual.separacion })
		if (tablet && puesta) {
			// Baja siguiendo el respaldo, así no atraviesa nada.
			let falta = (1 - actual.puesta) * DESDE_ARRIBA
			let [x, y, z] = tablet.centro
			puesta.grupo.visible = actual.puesta > 0.001
			puesta.grupo.position.set(x, y + Math.cos(recostada) * falta, z - Math.sin(recostada) * falta)
			puesta.grupo.rotation.x = -recostada
		}
		piso.visible = actual.separacion < 0.98
		sombra.opacity = 0.2 * (1 - actual.separacion)
		encuadrar()
		render.render(escena, camara)
		alDibujar?.()
	}

	// Dibuja solo mientras algo cambia: quieta no gasta batería.
	let avanzar = (ahora: number) => {
		let paso = ahora - antes
		antes = ahora
		// Si el equipo no da abasto, menos definición y más fluidez.
		lentos = paso > 26 ? lentos + 1 : Math.max(0, lentos - 1)
		if (lentos > 24 && densidad > 1) {
			densidad = Math.max(1, densidad * 0.75)
			lentos = 0
			render.setPixelRatio(densidad)
		}

		let segundos = Math.min(paso / 1000, 0.05)
		let suave = 1 - Math.exp(-segundos * VELOCIDAD)
		let falta = 0
		;(Object.keys(actual) as (keyof Estado)[]).forEach(clave => {
			let distancia = objetivo[clave] - actual[clave]
			actual[clave] = Math.abs(distancia) < QUIETO ? objetivo[clave] : actual[clave] + distancia * suave
			falta = Math.max(falta, Math.abs(distancia))
		})
		mallas.forEach(({ material }, i) => {
			let { r, g, b } = material.color
			falta = Math.max(falta, Math.abs(tonos[i].r - r), Math.abs(tonos[i].g - g), Math.abs(tonos[i].b - b))
			material.color.lerp(tonos[i], 1 - Math.exp(-segundos * 6))
		})
		if (pintura < 1) {
			pintura = Math.min(1, pintura + segundos / PINTAR)
			// Arranca y frena de a poco.
			pintado.value = pintura < 1 ? medida.y * pintura ** 2 * (3 - 2 * pintura) : Infinity
			falta = 1
		}
		propio += impulso * segundos
		impulso *= Math.exp(-segundos * 2.6)
		dibujar()
		cuadro = Math.max(falta, Math.abs(impulso) * 0.05) > QUIETO ? requestAnimationFrame(avanzar) : 0
	}

	let despertar = () => {
		if (cuadro) return
		antes = performance.now()
		cuadro = requestAnimationFrame(avanzar)
	}

	return {
		canvas,
		medidas,
		// Compila sin trabar la página. Esperala antes de mostrar el canvas.
		preparacion: render.compileAsync(escena, camara),
		medir: (nuevoAncho: number, nuevoAlto: number) => {
			if (!nuevoAncho || !nuevoAlto) return
			ancho = nuevoAncho
			altoDeCuadro = nuevoAlto
			densidad = Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(PIXELES / (ancho * altoDeCuadro))))
			render.setPixelRatio(densidad)
			render.setSize(ancho, altoDeCuadro, false)
			dibujar()
		},
		// Lleva la pieza a ese estado. Con yaMismo no hay animación: para la primera vez, o al volver con "atrás".
		poner: (estado: Partial<Estado>, yaMismo = false) => {
			Object.assign(objetivo, estado)
			if (!yaMismo) return despertar()
			Object.assign(actual, objetivo)
			dibujar()
		},
		colorear: (colores: Color[], yaMismo = false) => {
			tonos.forEach((tono, i) => tono.set(tonoDe(colores[i] ?? NEUTRO)))
			// El color nuevo sube de la base a la punta.
			mallas.forEach(({ material }, i) => {
				anteriores[i].value.copy(material.color)
				material.color.copy(tonos[i])
			})
			pintura = yaMismo ? 1 : 0
			pintado.value = yaMismo ? Infinity : 0
			if (yaMismo) dibujar()
			else despertar()
		},
		// Girarla con el dedo o el mouse. "cuanto" son los píxeles que se movió.
		empujar: (cuanto: number) => {
			propio += cuanto * 0.012
			impulso = cuanto * 0.012 * 32
			despertar()
		},
		// Vuelve de a poco a donde manda el scroll, por el camino más corto.
		soltarGiro: () => {
			if (propio === 0) return
			impulso = 0
			actual.giro += propio - Math.round(propio / (Math.PI * 2)) * Math.PI * 2
			propio = 0
			despertar()
		},
		// Dónde cae en el canvas un punto de la pieza, en px. En mm: X a la derecha, Y desde la base, Z al frente.
		// Acompaña el giro. "cerca" crece cuanto más cerca de la cámara está.
		proyectar: (x: number, y: number, z = 0) => {
			let punto = new Vector3(x, y, z).multiplyScalar(escala).applyEuler(pieza.rotation)
			let cerca = punto.z
			punto.project(camara)
			return { x: ((punto.x + 1) / 2) * ancho, y: ((1 - punto.y) / 2) * altoDeCuadro, cerca }
		},
		// Lo mismo para una parte, siguiéndola cuando se separa: sus dos costados y el medio a lo alto.
		proyectarParte: (i: number) => {
			let { geometry, position } = mallas[i]
			let { min, max } = geometry.boundingBox!
			let medio = (min.y + max.y) / 2 + position.y
			let [izquierda, derecha] = [-1, 1].map(lado => (
				new Vector3((lado * Math.max(max.x - min.x, max.z - min.z)) / 2, medio, 0).multiplyScalar(escala).project(camara)
			))
			return {
				izquierda: ((izquierda.x + 1) / 2) * ancho,
				derecha: ((derecha.x + 1) / 2) * ancho,
				y: ((1 - derecha.y) / 2) * altoDeCuadro
			}
		},
		// Cómo está en este instante, que con la inercia no es lo mismo que lo último que se pidió.
		ver: (): Readonly<Estado> => actual,
		// Avisa después de cada dibujo, por ejemplo para mover las líneas de las medidas.
		cuandoDibuje: (aviso: (() => void) | null) => { alDibujar = aviso },
		// En la pose de siempre y con fondo transparente.
		fotografiar: async (colores: Color[]): Promise<Blob> => {
			let previo = { ancho, altoDeCuadro, densidad, propio, pintado: pintado.value, actual: { ...actual }, tonos: mallas.map(({ material }) => material.color.clone()) }
			cancelAnimationFrame(cuadro)
			cuadro = 0
			Object.assign(actual, POSE)
			propio = 0
			pintado.value = Infinity
			ancho = FOTO.ancho
			altoDeCuadro = FOTO.alto
			mallas.forEach(({ material }, i) => material.color.set(tonoDe(colores[i] ?? NEUTRO)))
			render.setPixelRatio(1)
			render.setSize(ancho, altoDeCuadro, false)
			dibujar()
			let foto = await new Promise<Blob | null>(lista => { canvas.toBlob(lista, "image/webp", 0.9) })

			;({ ancho, altoDeCuadro, densidad, propio } = previo)
			Object.assign(actual, previo.actual)
			pintado.value = previo.pintado
			mallas.forEach(({ material }, i) => material.color.copy(previo.tonos[i]))
			render.setPixelRatio(densidad)
			render.setSize(ancho, altoDeCuadro, false)
			despertar()
			if (!foto) throw new Error("El navegador no pudo sacar la foto")
			return foto
		},
		destruir: () => {
			cancelAnimationFrame(cuadro)
			alDibujar = null
			mallas.forEach(({ geometry, material }) => {
				geometry.dispose()
				material.dispose()
			})
			puesta?.destruir()
			piso.geometry.dispose()
			sombra.dispose()
			render.dispose()
			// El navegador permite pocos a la vez y tarda en soltarlos solo.
			render.forceContextLoss()
			canvas.remove()
		}
	}
}

export type EscenaDeProducto = ReturnType<typeof crearEscenaDeProducto>
