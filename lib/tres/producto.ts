// La pieza de un producto en 3D. La usan la página pública, que la mueve con el scroll, y el panel, que la
// muestra mientras cargás el STL y le saca las fotos. Se carga aparte, después de que la página ya se ve.
import {
	Box3,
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
	WebGLRenderer,
	type BufferGeometry
} from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { HEX, type Color } from "../catalogo/colores"
import type { Medidas, Parte } from "../catalogo/tipos"
import { ponerLuces } from "./luces"

export type ParteEnEscena = Pick<Parte, "giro" | "altura"> & {
	// En mm, con Y para arriba. En el panel sale del STL recién leído; en la web, del GLB.
	geometria: BufferGeometry
}

// Cómo está la pieza en un momento. Todo es continuo, para poder atarlo al scroll.
export type Estado = {
	// Vueltas alrededor del eje, en radianes. No tiene límite: 2π es una vuelta entera.
	giro: number
	// Cuánto mira la cámara desde arriba, en radianes. 0 es de frente.
	altura: number
	// Hasta dónde está impresa, de 0 (nada) a 1 (entera).
	impresa: number
	// Cuánto se separan las partes, de 0 (armada) a 1.
	separacion: number
	// 0 es la pieza entera; 1, tan cerca que se cuentan las capas.
	acercamiento: number
	// A qué parte de la pieza se acerca, de 0 (la base) a 1 (la punta).
	foco: number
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
	impresa: 1,
	separacion: 0,
	acercamiento: 0,
	foco: 0.5,
	x: 0,
	y: 0,
	escala: 1
}

// Tamaño de las fotos, 4:5. En un cuadro de otra proporción la pieza se ve como la foto con object-fit: contain.
export const FOTO = { ancho: 960, alto: 1200 }

const PROPORCION = FOTO.ancho / FOTO.alto
const CAMPO = 22
// Alto de la pieza en la escena, para el que están pensadas las luces.
const TAMANIO = 3
// Cuánto aire queda alrededor en la foto.
const AIRE = 1.22
// Alto de cada capa dibujada, en mm. Las de verdad son de 0,2 y no se verían: están exageradas a propósito.
const CAPA = 1.2
const QUIETO = 0.0004
const VELOCIDAD = 9

export const cargarModelo = async (url: string): Promise<BufferGeometry> => {
	let { scene } = await new GLTFLoader().loadAsync(url)
	return (scene.children[0] as Mesh).geometry
}

const crearMaterial = (corte: { value: number }) => {
	let material = new MeshStandardMaterial({ roughness: 0.62, side: DoubleSide })
	material.onBeforeCompile = shader => {
		shader.uniforms.uCorte = corte
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPieza = position;")
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;\nuniform float uCorte;")
			// Lo que todavía no se imprimió no existe.
			.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vPieza.y > uCorte) discard;")
			// Cada capa es un cordoncito redondeado. De lejos se apagan, para no hacer moiré.
			.replace("#include <normal_fragment_maps>", `
				float capas = vPieza.y / ${CAPA.toFixed(2)};
				float nitidez = 1.0 - smoothstep(0.25, 0.6, fwidth(capas));
				vec3 arriba = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
				normal = normalize(normal + arriba * sin(capas * 6.28318530718) * 0.26 * nitidez);
			`)
			// Por el corte se ve el revés de las paredes: pintado parejo parece la capa que se está imprimiendo.
			.replace("#include <opaque_fragment>", `
				if (!gl_FrontFacing) outgoingLight = diffuseColor.rgb * 0.55;
				#include <opaque_fragment>
			`)
	}
	return material
}

export const crearEscenaDeProducto = (partes: ParteEnEscena[]) => {
	let canvas = document.createElement("canvas")
	let render = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" })
	render.toneMapping = NeutralToneMapping
	render.toneMappingExposure = 1.02
	render.shadowMap.enabled = true
	render.shadowMap.type = PCFShadowMap

	let escena = new Scene()
	let camara = new PerspectiveCamera(CAMPO, 1, 0.1, 80)
	ponerLuces(escena)

	// Cada parte queda girada, centrada y apoyada a su altura. De ahí en más, todo se mide en mm.
	let corte = { value: Infinity }
	let mallas = partes.map(({ geometria, giro: [x, y, z], altura }) => {
		let propia = geometria.clone()
		propia.rotateX(x * Math.PI / 2).rotateY(y * Math.PI / 2).rotateZ(z * Math.PI / 2)
		propia.computeBoundingBox()
		let { min, max } = propia.boundingBox!
		propia.translate(-(min.x + max.x) / 2, altura - min.y, -(min.z + max.z) / 2)
		let malla = new Mesh(propia, crearMaterial(corte))
		malla.castShadow = true
		malla.receiveShadow = true
		return malla
	})
	let pieza = new Group()
	if (mallas.length > 0) pieza.add(...mallas)
	escena.add(pieza)

	let caja = new Box3()
	mallas.forEach(({ geometry }) => {
		geometry.computeBoundingBox()
		caja.union(geometry.boundingBox!)
	})
	let medida = caja.isEmpty() ? new Vector3(1, 1, 1) : caja.getSize(new Vector3())
	let medidas: Medidas = { ancho: medida.x, alto: medida.y, profundo: medida.z }
	// Al girar ocupa el ancho de su diagonal.
	let diagonal = Math.hypot(medida.x, medida.z)
	let escala = TAMANIO / Math.max(medida.y, diagonal / PROPORCION)
	pieza.scale.setScalar(escala)
	let alto = medida.y * escala

	let sombra = new ShadowMaterial({ color: "#1a0d10", opacity: 0.2 })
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
	let tonos = mallas.map(() => new ColorDeTres(HEX.hueso))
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
		let { acercamiento, foco, altura, x, y, escala: zoom } = actual
		let lejos = (TAMANIO * AIRE) / 2 / Math.tan((CAMPO * Math.PI) / 360)
		// De cerca entran unos 3 cm de pieza.
		let cerca = Math.min(lejos, (30 * escala) / 2 / Math.tan((CAMPO * Math.PI) / 360))
		// Exponencial, para que acercarse se sienta parejo de punta a punta.
		let distancia = lejos * (cerca / lejos) ** acercamiento
		let desde = alto / 2 + (alto * foco - alto / 2) * acercamiento
		// De cerca apunta a la superficie y no al eje, que quedaría detrás.
		let superficie = (Math.min(medida.x, medida.z) / 2) * escala * acercamiento
		camara.position.set(0, desde + Math.sin(altura) * distancia, Math.cos(altura) * distancia + superficie)
		camara.lookAt(0, desde, superficie)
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
		// Se abren hacia arriba y abajo desde el medio, para que la pieza no se vaya del cuadro.
		mallas.forEach((malla, i) => { malla.position.y = (i - (mallas.length - 1) / 2) * medida.y * 0.32 * actual.separacion })
		corte.value = actual.impresa >= 1 ? Infinity : actual.impresa * medida.y
		piso.visible = actual.separacion < 0.98 && actual.acercamiento < 0.98
		sombra.opacity = 0.2 * (1 - actual.separacion) * (1 - actual.acercamiento)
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
			densidad = 1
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
			densidad = Math.min(devicePixelRatio, 2)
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
			tonos.forEach((tono, i) => tono.set(HEX[colores[i] ?? "hueso"]))
			if (!yaMismo) return despertar()
			mallas.forEach(({ material }, i) => material.color.copy(tonos[i]))
			dibujar()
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
		// No acompaña el giro, porque sirve para las líneas de las medidas.
		proyectar: (x: number, y: number, z = 0) => {
			let punto = new Vector3(x, y, z).multiplyScalar(escala).project(camara)
			return { x: ((punto.x + 1) / 2) * ancho, y: ((1 - punto.y) / 2) * altoDeCuadro }
		},
		// Avisa después de cada dibujo, por ejemplo para mover las líneas de las medidas.
		cuandoDibuje: (aviso: (() => void) | null) => { alDibujar = aviso },
		// Una foto por combinación, en la pose de siempre y con fondo transparente.
		fotografiar: async (colores: Color[]): Promise<Blob> => {
			let previo = { ancho, altoDeCuadro, densidad, propio, actual: { ...actual }, tonos: mallas.map(({ material }) => material.color.clone()) }
			cancelAnimationFrame(cuadro)
			cuadro = 0
			Object.assign(actual, POSE)
			propio = 0
			ancho = FOTO.ancho
			altoDeCuadro = FOTO.alto
			mallas.forEach(({ material }, i) => material.color.set(HEX[colores[i] ?? "hueso"]))
			render.setPixelRatio(1)
			render.setSize(ancho, altoDeCuadro, false)
			dibujar()
			let foto = await new Promise<Blob | null>(lista => { canvas.toBlob(lista, "image/webp", 0.9) })

			;({ ancho, altoDeCuadro, densidad, propio } = previo)
			Object.assign(actual, previo.actual)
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
			piso.geometry.dispose()
			sombra.dispose()
			render.dispose()
			canvas.remove()
		}
	}
}

export type EscenaDeProducto = ReturnType<typeof crearEscenaDeProducto>
