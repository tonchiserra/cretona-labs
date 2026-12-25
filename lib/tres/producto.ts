// La pieza de un producto en 3D. La usan la página pública, que la mueve con el scroll, y el panel, que la
// muestra mientras cargás el STL y le saca las fotos. Se carga aparte, después de que la página ya se ve.
import {
	Box3,
	Color as ColorDeTres,
	DoubleSide,
	Group,
	LatheGeometry,
	Mesh,
	MeshDepthMaterial,
	MeshStandardMaterial,
	NeutralToneMapping,
	PCFShadowMap,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShadowMaterial,
	Vector2,
	Vector3,
	WebGLRenderer,
	type BufferGeometry
} from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { chocan, HEX, type Color } from "../catalogo/colores"
import { FOTO, POSE, SEPARACION, type Estado } from "../catalogo/guion"
import type { Medidas, Parte } from "../catalogo/tipos"
import { ponerLuces } from "./luces"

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
export const AIRE = 1.22
// Alto de cada capa dibujada, en mm. Las de verdad son de 0,2 y no se verían: están exageradas a propósito.
export const CAPA = 1.2
// Cuánta pieza entra a lo alto cuando se mira de cerca, en mm.
const DE_CERCA = 30
// Más que esto no se nota y a una pantalla grande le cuesta.
const PIXELES = 4_500_000
const QUIETO = 0.0004
const VELOCIDAD = 9
// Cuánto tarda en cambiar de color, en segundos.
const PINTAR = 0.75

export const cargarModelo = async (url: string): Promise<BufferGeometry> => {
	let { scene } = await new GLTFLoader().loadAsync(url)
	return (scene.children[0] as Mesh).geometry
}

// Una copia girada, centrada y apoyada a su altura.
export const acomodar = ({ geometria, giro: [x, y, z], altura }: ParteEnEscena): BufferGeometry => {
	let propia = geometria.clone()
	propia.rotateX(x * Math.PI / 2).rotateY(y * Math.PI / 2).rotateZ(z * Math.PI / 2)
	propia.computeBoundingBox()
	let { min, max } = propia.boundingBox!
	return propia.translate(-(min.x + max.x) / 2, altura - min.y, -(min.z + max.z) / 2)
}

type Uniforme<T> = { value: T }

type Uniformes = {
	corte: Uniforme<number>
	cerca: Uniforme<number>
	// Hasta qué altura llegó el color nuevo. De ahí para arriba sigue el de antes.
	pintado: Uniforme<number>
	antes: Uniforme<ColorDeTres>
}

const crearMaterial = ({ corte, cerca, pintado, antes }: Uniformes) => {
	let material = new MeshStandardMaterial({ roughness: 0.62, side: DoubleSide })
	material.onBeforeCompile = shader => {
		shader.uniforms.uCorte = corte
		shader.uniforms.uCerca = cerca
		shader.uniforms.uPintado = pintado
		shader.uniforms.uAntes = antes
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPieza = position;")
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;\nuniform float uCorte;\nuniform float uCerca;\nuniform float uPintado;\nuniform vec3 uAntes;")
			.replace("#include <color_fragment>", "#include <color_fragment>\nif (vPieza.y > uPintado) diffuseColor.rgb = uAntes;")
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
				// De cerca se ve la ranura entre una capa y la otra, donde no llega la luz. De lejos no está.
				outgoingLight *= 1.0 - 0.42 * uCerca * nitidez * pow(0.5 - 0.5 * cos(capas * 6.28318530718), 7.0);
				#include <opaque_fragment>
			`)
	}
	return material
}

// La sombra también crece capa por capa: sin esto, se vería la de la pieza entera antes de imprimirla.
const crearMaterialDeSombra = (corte: { value: number }) => {
	let material = new MeshDepthMaterial({ side: DoubleSide })
	material.onBeforeCompile = shader => {
		shader.uniforms.uCorte = corte
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying float vAlto;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlto = position.y;")
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying float vAlto;\nuniform float uCorte;")
			.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vAlto > uCorte) discard;")
	}
	return material
}

const FRANJAS = 60

// El radio de la pieza a cada altura, de la base a la punta. Una pared recta solo tiene puntos en las puntas:
// las franjas vacías se completan con las de al lado.
const medirRadios = (geometrias: BufferGeometry[], alto: number): number[] => {
	let radios = Array.from({ length: FRANJAS }, () => 0)
	geometrias.forEach(geometria => {
		let puntos = geometria.getAttribute("position")
		for (let i = 0; i < puntos.count; i++) {
			let franja = Math.min(FRANJAS - 1, Math.max(0, Math.floor((puntos.getY(i) / alto) * FRANJAS)))
			radios[franja] = Math.max(radios[franja], Math.hypot(puntos.getX(i), puntos.getZ(i)))
		}
	})
	return radios.map((radio, i) => {
		if (radio > 0) return radio
		let antes = radios.findLastIndex((otro, j) => j < i && otro > 0)
		let despues = radios.findIndex((otro, j) => j > i && otro > 0)
		if (antes < 0 || despues < 0) return radios[Math.max(antes, despues)] ?? 0
		return radios[antes] + (radios[despues] - radios[antes]) * ((i - antes) / (despues - antes))
	})
}

// La punta de la impresora, en mm y apoyada en el origen. Está agrandada: la de verdad casi no se vería.
const PUNTA = [[0, 0], [0.9, 0], [5.2, 5], [5.2, 10.5], [3.4, 10.5], [3.4, 19], [0, 19]].map(([radio, y]) => new Vector2(radio, y))
// Vueltas que da la punta mientras se imprime la pieza entera. Una por capa sería un borrón.
const VUELTAS_DE_PUNTA = 22

// Hasta dónde llega la pared a una altura y mirando para un lado. Corta los triángulos que pasan por ahí con un
// rayo que sale del eje, y se queda con el más lejano.
const crearContorno = (geometrias: BufferGeometry[]) => {
	let mallas = geometrias.map(geometria => {
		let puntos = geometria.getAttribute("position").array
		let indice = geometria.getIndex()?.array ?? Uint32Array.from({ length: puntos.length / 3 }, (_, i) => i)
		return { puntos, indice }
	})
	return (altura: number, angulo: number): number => {
		let [seno, coseno] = [Math.sin(angulo), Math.cos(angulo)]
		let lejos = 0
		for (let { puntos, indice } of mallas) {
			for (let i = 0; i < indice.length; i += 3) {
				let arriba = 0
				for (let j = 0; j < 3; j++) if (puntos[indice[i + j] * 3 + 1] > altura) arriba++
				if (arriba === 0 || arriba === 3) continue

				// Los dos puntos donde el plano corta al triángulo: a lo largo del rayo y de costado.
				let largos: number[] = []
				let costados: number[] = []
				for (let j = 0; j < 3; j++) {
					let [a, b] = [indice[i + j] * 3, indice[i + ((j + 1) % 3)] * 3]
					let [ya, yb] = [puntos[a + 1], puntos[b + 1]]
					if (ya > altura === yb > altura) continue
					let parte = (altura - ya) / (yb - ya)
					let x = puntos[a] + (puntos[b] - puntos[a]) * parte
					let z = puntos[a + 2] + (puntos[b + 2] - puntos[a + 2]) * parte
					largos.push(x * seno + z * coseno)
					costados.push(x * coseno - z * seno)
				}
				let [u, v] = costados
				if (u > 0 === v > 0) continue
				lejos = Math.max(lejos, largos[0] + (largos[1] - largos[0]) * (u / (u - v)))
			}
		}
		return lejos
	}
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

	// De las partes acomodadas en más, todo se mide en mm.
	let corte = { value: Infinity }
	let cerca = { value: 0 }
	let pintado = { value: Infinity }
	let anteriores = partes.map(() => ({ value: new ColorDeTres() }))
	let mallas = partes.map((parte, i) => {
		let malla = new Mesh(acomodar(parte), crearMaterial({ corte, cerca, pintado, antes: anteriores[i] }))
		malla.customDepthMaterial = crearMaterialDeSombra(corte)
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

	// De cerca entran unos 3 cm: se elige la altura donde ese pedazo de pared es más ancho, para que llene el cuadro.
	let radios = medirRadios(mallas.map(({ geometry }) => geometry), medida.y)
	let ventana = Math.min(FRANJAS / 2 - 1, Math.ceil((DE_CERCA * 0.7 / medida.y) * FRANJAS))
	let masAngosto = (centro: number) => Math.min(...radios.slice(centro - ventana, centro + ventana + 1))
	let centros = Array.from({ length: FRANJAS - 2 * ventana }, (_, i) => i + ventana)
	let panza = (centros.reduce((mejor, centro) => masAngosto(centro) > masAngosto(mejor) ? centro : mejor) + 0.5) / FRANJAS

	let contornoEn = crearContorno(mallas.map(({ geometry }) => geometry))
	let punta = new Mesh(new LatheGeometry(PUNTA, 32), new MeshStandardMaterial({ roughness: 0.5, side: DoubleSide }))
	punta.castShadow = true
	punta.visible = false
	pieza.add(punta)
	// El tamaño de la punta, de 0 (guardada) a 1: aparece y se va creciendo.
	let salida = 0
	let imprimiendo = false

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
	let puestos: Color[] = mallas.map(() => "hueso")
	let tonos = mallas.map(() => new ColorDeTres(HEX.hueso))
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
		let { acercamiento, foco, altura, x, y, escala: zoom } = actual
		let lejos = (TAMANIO * AIRE) / 2 / Math.tan((CAMPO * Math.PI) / 360)
		let cerca = Math.min(lejos, (DE_CERCA * escala) / 2 / Math.tan((CAMPO * Math.PI) / 360))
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
		mallas.forEach((malla, i) => { malla.position.y = (i - (mallas.length - 1) / 2) * medida.y * SEPARACION * actual.separacion })
		// Sin nada impreso no hay ni base: si no, quedaría dibujado el contorno contra el piso.
		pieza.visible = actual.impresa > 0.001
		corte.value = actual.impresa >= 1 ? Infinity : actual.impresa * medida.y
		cerca.value = actual.acercamiento
		punta.visible = salida > 0.01 && actual.impresa > 0 && actual.impresa < 1
		if (punta.visible) {
			let angulo = actual.impresa * VUELTAS_DE_PUNTA * Math.PI * 2
			let altura = actual.impresa * medida.y
			let radio = contornoEn(altura, angulo)
			punta.position.set(Math.sin(angulo) * radio, altura, Math.cos(angulo) * radio)
			// En una pieza chica, más chica.
			punta.scale.setScalar(salida * Math.min(1.25, 0.0072 * Math.max(medida.y, diagonal)))
		}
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
		let tamanio = imprimiendo ? 1 : 0
		salida = Math.abs(tamanio - salida) < 0.01 ? tamanio : salida + (tamanio - salida) * suave
		falta = Math.max(falta, Math.abs(tamanio - salida))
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
		// La altura que conviene mirar de cerca, de 0 (la base) a 1 (la punta).
		panza,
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
			let nuevos = mallas.map((_, i) => colores[i] ?? "hueso")
			// Petróleo y berenjena no se pueden tocar ni de pasada: ahí un color se funde en el otro.
			let seTocan = nuevos.some(nuevo => puestos.some(puesto => chocan(nuevo, puesto)))
			puestos = nuevos
			tonos.forEach((tono, i) => tono.set(HEX[nuevos[i]]))
			if (!yaMismo && seTocan) return despertar()
			// Si no, el color nuevo sube como si se imprimiera de nuevo.
			mallas.forEach(({ material }, i) => {
				anteriores[i].value.copy(material.color)
				material.color.copy(tonos[i])
			})
			pintura = yaMismo ? 1 : 0
			pintado.value = yaMismo ? Infinity : 0
			if (yaMismo) dibujar()
			else despertar()
		},
		// Muestra la punta de la impresora recorriendo el borde de lo que va impreso. Con null se guarda.
		imprimir: (color: Color | null) => {
			if (color) punta.material.color.set(HEX[color])
			if (imprimiendo === Boolean(color)) return
			imprimiendo = Boolean(color)
			despertar()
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
		// Una foto por combinación, en la pose de siempre y con fondo transparente.
		fotografiar: async (colores: Color[]): Promise<Blob> => {
			let previo = { ancho, altoDeCuadro, densidad, propio, pintado: pintado.value, actual: { ...actual }, tonos: mallas.map(({ material }) => material.color.clone()) }
			cancelAnimationFrame(cuadro)
			cuadro = 0
			Object.assign(actual, POSE)
			propio = 0
			pintado.value = Infinity
			ancho = FOTO.ancho
			altoDeCuadro = FOTO.alto
			mallas.forEach(({ material }, i) => material.color.set(HEX[colores[i] ?? "hueso"]))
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
			mallas.forEach(({ geometry, material, customDepthMaterial }) => {
				geometry.dispose()
				material.dispose()
				customDepthMaterial?.dispose()
			})
			punta.geometry.dispose()
			punta.material.dispose()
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
