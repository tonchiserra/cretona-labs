// Las fotos de la portada: la misma escena a distintas horas, de la mañana a la noche. Las saca el panel cada vez que
// cambian los primeros productos de la lista, así la web pública solo baja imágenes.
//
// La luz es blanda porque cada foto suma muchas, con la fuente corrida un poco en cada una. Y como la luz se suma, cada
// fuente se calcula una sola vez y las horas salen de mezclarlas: lo único que se mueve en el día es el sol.
import {
	AdditiveBlending,
	BoxGeometry,
	BufferGeometry,
	Color,
	DoubleSide,
	GLSL3,
	Float32BufferAttribute,
	FloatType,
	Group,
	HalfFloatType,
	HemisphereLight,
	Mesh,
	MeshBasicMaterial,
	MeshPhysicalMaterial,
	MeshStandardMaterial,
	NearestFilter,
	NeutralToneMapping,
	NoBlending,
	OrthographicCamera,
	PCFShadowMap,
	PerspectiveCamera,
	PointLight,
	RawShaderMaterial,
	Scene,
	ShaderMaterial,
	SpotLight,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget
} from "three"
import type { Color as ColorDeCatalogo } from "../catalogo/colores"
import type { Tablet } from "../catalogo/enUso"
import { PARED, repartir, SERIES, TOMAS, type Bulto, type Contorno, type Orientacion } from "../catalogo/portada"
import { contornoDe } from "./contorno"
import { acomodar, type ParteEnEscena } from "./producto"
import { crearTablet } from "./tablet"

export type PiezaDePortada = {
	partes: ParteEnEscena[]
	colores: ColorDeCatalogo[]
	tablet: Tablet | null
	// Cuál de las partes se prende de noche. Null si no es una lámpara.
	pantalla: number | null
}

const GIRO = -0.45
// Lo que alumbra algo prendido.
const BRILLO = 1.35
// El sol entra por una ventana que queda fuera de cuadro.
const SOL: [number, number, number] = [-2300, 2050, 2500]
const HACIA: [number, number, number] = [120, 200, -200]
const CIELO = { lugar: [300, 2300, 1500], hacia: [0, 100, -100], ancho: 2600, alto: 1600 } as const
const CALIDAD = { tapa: 0.86, cuadro: 0.8 }
// Sin nada prendido, de noche no se vería ninguna pieza: el día termina un poco antes.
const ULTIMA_HORA_SIN_LUZ = 0.84
// Con cuántos píxeles se sacan las siluetas, del lado más largo.
const LADO_DE_SILUETA = 1600
// Cuántas fotos se suman de cada luz.
const PASADAS = { cielo: 192, rebote: 96, lampara: 48, propia: 16, sol: 64 }

const entre = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t))
const suave = (t: number) => {
	let en = Math.min(1, Math.max(0, t))
	return en * en * (3 - 2 * en)
}

// Repartidos parejo y siempre iguales: con azar de verdad, el grano cambiaría de un cuadro a otro.
const reparto = (i: number, cual = 0): [number, number] => [
	(0.5 + (i + 1) * 0.7548776662466927 + cual * 0.37) % 1,
	(0.5 + (i + 1) * 0.5698402909980532 + cual * 0.61) % 1
]

// Cuánto de cada luz hay a esa hora, de 0 (la mañana) a 1 (la noche).
const mezclaDe = (hora: number) => {
	let sol = 1 - suave((hora - 0.25) / 0.65) * 0.97
	let cielo = entre(5.2, 1.5, suave((hora - 0.2) / 0.8)) / 5.2
	let prendida = suave((hora - 0.58) / 0.3)
	let tonoDelSol = new Color("#fff1e0").lerp(new Color("#ffb27a"), suave(hora / 0.8)).multiplyScalar(sol)
	let tonoDelCielo = new Color("#f3f6ff").lerp(new Color("#b9c8ee"), hora).multiplyScalar(cielo)
	return {
		sol: tonoDelSol,
		cielo: tonoDelCielo,
		// Lo que devuelven la pared y la mesa.
		rebote: tonoDelSol.clone().multiplyScalar(0.28).add(tonoDelCielo.clone().multiplyScalar(0.02)),
		lampara: new Color("#ffb877").multiplyScalar(prendida),
		// La luz que sale de la pantalla misma.
		pantalla: new Color("#ffdcb0").multiplyScalar(prendida),
		propia: prendida,
		tablet: entre(1, 0.7, suave((hora - 0.3) / 0.5))
	}
}

export const crearEscenaDePortada = (piezas: PiezaDePortada[]) => {
	let canvas = document.createElement("canvas")
	let render = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })
	render.shadowMap.enabled = true
	render.shadowMap.type = PCFShadowMap
	render.autoClear = false
	render.toneMapping = NeutralToneMapping
	let descartables: { dispose: () => void }[] = []
	let guardar = <T extends { dispose: () => void }>(cosa: T): T => {
		descartables.push(cosa)
		return cosa
	}

	let escena = new Scene()
	let material = (color: string, roughness = 0.6) => guardar(new MeshStandardMaterial({ color, roughness, side: DoubleSide }))
	let caja = (ancho: number, alto: number, profundo: number, color: string) => {
		let malla = new Mesh(guardar(new BoxGeometry(ancho, alto, profundo)), material(color, 0.88))
		malla.castShadow = malla.receiveShadow = true
		return malla
	}

	// La habitación.
	let mesa = caja(6000, 10, 3000, "#f3f3f1")
	mesa.position.set(0, -5, 0)
	let pared = caja(6000, 3000, 10, "#f3f3f1")
	pared.position.set(0, 1490, PARED - 5)
	escena.add(mesa, pared)

	// El marco de la ventana está entre el sol y la escena: no se ve, pero deja su sombra.
	let marco = new Group()
	let nada = guardar(new MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide }))
	let barra = (ancho: number, alto: number, x: number, y: number) => {
		let malla = new Mesh(guardar(new BoxGeometry(ancho, alto, 8)), nada)
		malla.position.set(x, y, 0)
		malla.castShadow = true
		marco.add(malla)
	}
	barra(3000, 1400, 0, 1220)
	barra(3000, 1400, 0, -1220)
	barra(1400, 1040, -1080, 0)
	barra(1400, 1040, 1080, 0)
	barra(34, 1040, 0, 0)
	barra(760, 34, 0, 170)
	barra(760, 34, 0, -170)
	marco.position.set((SOL[0] + HACIA[0]) / 2, (SOL[1] + HACIA[1]) / 2, (SOL[2] + HACIA[2]) / 2)
	marco.lookAt(...HACIA)
	escena.add(marco)

	let apoyarTablet = (medidas: Tablet) => {
		let { grupo, destruir } = crearTablet(medidas, BRILLO)
		descartables.push({ dispose: destruir })
		grupo.position.set(...medidas.centro)
		grupo.rotation.x = (-medidas.inclinacion * Math.PI) / 180
		// Con el sol de frente, el vidrio común se ve gris.
		grupo.children.forEach(cosa => {
			let malla = cosa as Mesh<BufferGeometry, MeshStandardMaterial>
			let { color, roughness, metalness, emissive, emissiveMap } = malla.material
			malla.material = guardar(new MeshPhysicalMaterial({ color, roughness, metalness, emissive, emissiveMap, specularIntensity: 0.15 }))
		})
		return grupo
	}

	// Las piezas, cada una en su grupo. Las tarimas aparte.
	let tarimas = new Group()
	escena.add(tarimas)
	let armadas = piezas.map(({ partes, colores, tablet, pantalla }) => {
		let grupo = new Group()
		let mallas = partes.map((parte, i) => {
			let malla = new Mesh(guardar(acomodar(parte)), material(colores[i] === "#ffffff" ? "#ecebe7" : colores[i] ?? "#ecebe7", 0.58))
			malla.castShadow = malla.receiveShadow = true
			grupo.add(malla)
			return malla
		})
		grupo.rotation.y = GIRO
		let puesta = tablet && apoyarTablet(tablet)
		if (puesta) grupo.add(puesta)
		grupo.updateMatrixWorld(true)
		let bulto = medir(grupo)
		escena.add(grupo)
		return { grupo, mallas, puesta, pantalla, bulto }
	})

	// ---------- Luces ----------

	let foco = (angulo: number, lado: number, cerca: number, lejos: number, corrimiento: number) => {
		let luz = new SpotLight("#ffffff", 0, 0, angulo, 0, 2)
		luz.castShadow = true
		luz.shadow.mapSize.set(lado, lado)
		luz.shadow.camera.near = cerca
		luz.shadow.camera.far = lejos
		luz.shadow.bias = -0.00015
		luz.shadow.normalBias = corrimiento
		luz.visible = false
		escena.add(luz, luz.target)
		return luz
	}
	let sol = foco(0.37, 4096, 1500, 6500, 1)
	let cielo = foco(0.85, 2048, 900, 5200, 1.6)
	let rebote = foco(0.6, 1024, 1200, 6000, 3)
	let parejo = new HemisphereLight("#ffffff", "#ffffff", 0)
	let velador = new PointLight("#ffffff", 0, 0, 2)
	velador.castShadow = true
	velador.shadow.mapSize.set(1024, 1024)
	velador.shadow.camera.near = 4
	velador.shadow.camera.far = 3500
	velador.shadow.normalBias = 0.6
	velador.shadow.bias = -0.0005
	escena.add(parejo, velador)
	let luces = [sol, cielo, rebote, parejo, velador]
	luces.forEach(luz => { luz.visible = false })
	let prender = (...cuales: typeof luces) => luces.forEach(luz => { luz.visible = cuales.includes(luz) })

	let v = new Vector3()
	let correr = ([x, y, z]: readonly number[], hacia: readonly number[], a: number, b: number) => {
		// Se corre en el plano de la fuente, que mira para donde alumbra.
		let frente = v.set(hacia[0] - x, hacia[1] - y, hacia[2] - z).normalize().clone()
		let costado = new Vector3(0, 1, 0).cross(frente).normalize()
		let arriba = frente.clone().cross(costado)
		return new Vector3(x, y, z).addScaledVector(costado, a).addScaledVector(arriba, b)
	}

	// Las partes con luz propia: cada una se ve solo en su capa.
	let brillos = armadas.flatMap(({ grupo, mallas, pantalla, puesta }) => [
		...(pantalla === null || !mallas[pantalla] ? [] : [{ malla: mallas[pantalla], capa: "propia" as const, grupo }]),
		...(puesta ? puesta.children.filter(malla => ((malla as Mesh).material as MeshStandardMaterial).emissiveMap).map(malla => ({ malla: malla as Mesh, capa: "tablet" as const, grupo })) : [])
	])
	brillos.forEach(({ malla, capa }) => {
		let suyo = malla.material as MeshStandardMaterial
		if (capa === "propia") {
			suyo.emissive = new Color("#ffdcb0")
			// Más clara abajo, cerca de la luz.
			malla.geometry.computeBoundingBox()
			let { min, max } = malla.geometry.boundingBox!
			suyo.onBeforeCompile = shader => {
				shader.vertexShader = shader.vertexShader
					.replace("#include <common>", "#include <common>\nvarying float vAlto, vPliegue;")
					.replace("#include <begin_vertex>", `#include <begin_vertex>\nvPliegue = dot(normalize(normal.xz + 1e-5), normalize(position.xz + 1e-5));\nvAlto = (position.y - ${min.y.toFixed(2)}) / ${Math.max(1, max.y - min.y).toFixed(2)};`)
				shader.fragmentShader = shader.fragmentShader
					.replace("#include <common>", "#include <common>\nvarying float vAlto, vPliegue;")
					.replace("#include <emissivemap_fragment>", "float brillo = (0.72 + 0.28 * exp(-pow((vAlto - 0.3) / 0.5, 2.0))) * mix(0.7, 1.0, smoothstep(0.3, 1.0, vPliegue));\ntotalEmissiveRadiance *= vec3(brillo, pow(brillo, 1.25), pow(brillo, 1.6));")
			}
		}
		suyo.emissiveIntensity = 0
	})

	// ---------- Sumar pasadas ----------

	let lienzo = new Scene()
	let deFrente = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
	let hoja = guardar(new BufferGeometry())
	hoja.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
	let cuadro = new Mesh(hoja)
	cuadro.frustumCulled = false
	lienzo.add(cuadro)
	let sumador = guardar(new RawShaderMaterial({
		glslVersion: GLSL3,
		uniforms: { capa: { value: null }, peso: { value: 1 } },
		vertexShader: "in vec3 position; void main() { gl_Position = vec4(position, 1.0); }",
		fragmentShader: "precision highp float; uniform highp sampler2D capa; uniform float peso; out vec4 color; void main() { color = vec4(texelFetch(capa, ivec2(gl_FragCoord.xy), 0).rgb * peso, 1.0); }",
		blending: AdditiveBlending,
		premultipliedAlpha: true,
		depthTest: false,
		depthWrite: false
	}))
	let revelador = guardar(new ShaderMaterial({
		glslVersion: GLSL3,
		uniforms: {
			capas: { value: [] as unknown[] },
			tonos: { value: [] as Color[] }
		},
		vertexShader: "void main() { gl_Position = vec4(position, 1.0); }",
		fragmentShader: `
			uniform highp sampler2D capas[7];
			uniform vec3 tonos[7];
			out vec4 color;
			#define gl_FragColor color
			float grano(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
			void main() {
				ivec2 p = ivec2(gl_FragCoord.xy);
				vec3 luz = texelFetch(capas[0], p, 0).rgb * tonos[0] + texelFetch(capas[1], p, 0).rgb * tonos[1]
					+ texelFetch(capas[2], p, 0).rgb * tonos[2] + texelFetch(capas[3], p, 0).rgb * tonos[3]
					+ texelFetch(capas[4], p, 0).rgb * tonos[4] + texelFetch(capas[5], p, 0).rgb * tonos[5]
					+ texelFetch(capas[6], p, 0).rgb * tonos[6];
				gl_FragColor = vec4(luz, 1.0);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
				color.rgb += (grano(gl_FragCoord.xy) - 0.5) / 255.0;
			}`,
		blending: NoBlending,
		depthTest: false,
		depthWrite: false
	}))

	let pasar = (con: ShaderMaterial | RawShaderMaterial, destino: WebGLRenderTarget | null) => {
		cuadro.material = con
		render.setRenderTarget(destino)
		render.render(lienzo, deFrente)
	}

	// ---------- Una toma ----------

	// Deja que la página atienda lo suyo. No es un setTimeout porque, con la pestaña atrás, tardaría un segundo cada vez.
	let canal = new MessageChannel()
	let respirar = () => new Promise(lista => {
		canal.port1.onmessage = lista
		canal.port2.postMessage(null)
	})

	let pararPiezas = (orientacion: Orientacion) => {
		let { campo, proporcion, camara: lugar, mira } = TOMAS[orientacion]
		let camara = new PerspectiveCamera(campo, proporcion, 200, 6000)
		camara.position.set(...lugar)
		camara.lookAt(...mira)

		tarimas.clear()
		repartir(orientacion, armadas.map(({ bulto }) => bulto)).forEach(({ x, y, z, escala, tarima }, i) => {
			let { grupo } = armadas[i]
			grupo.scale.setScalar(escala)
			grupo.position.set(x, y, z)
			if (!tarima) return
			let base = caja(tarima.ancho, tarima.alto, tarima.profundo, i % 4 === 1 ? "#f0f0ee" : "#f1f1ef")
			base.position.set(x, tarima.alto / 2, z + i)
			tarimas.add(base)
		})
		escena.updateMatrixWorld(true)
		return camara
	}

	// Sumar muchas pasadas casi iguales con poca precisión deja franjas.
	let fino = render.extensions.has("EXT_color_buffer_float") && render.extensions.has("EXT_float_blend") ? FloatType : HalfFloatType

	let abrirToma = (camara: PerspectiveCamera, ancho: number, alto: number, senial: AbortSignal) => {
		let muestra = new WebGLRenderTarget(ancho, alto, { type: HalfFloatType, magFilter: NearestFilter, minFilter: NearestFilter })
		let abiertas = [muestra]
		let capa = () => {
			let nueva = new WebGLRenderTarget(ancho, alto, { type: fino, magFilter: NearestFilter, minFilter: NearestFilter, depthBuffer: false })
			abiertas.push(nueva)
			return nueva
		}

		let sumar = async (destino: WebGLRenderTarget, pasadas: number, preparar: (i: number) => void) => {
			render.setRenderTarget(destino)
			render.setClearColor("#000000", 1)
			render.clear()
			for (let i = 0; i < pasadas; i++) {
				// Correr el cuadro menos de un píxel en cada pasada suaviza los bordes.
				let [a, b] = reparto(i, 3)
				camara.setViewOffset(ancho, alto, a - 0.5, b - 0.5, ancho, alto)
				preparar(i)
				render.setRenderTarget(muestra)
				render.clear()
				render.render(escena, camara)
				sumador.uniforms.capa.value = muestra.texture
				sumador.uniforms.peso.value = 1 / pasadas
				pasar(sumador, destino)
				if (i % 8 === 7) await respirar()
				senial.throwIfAborted()
			}
			camara.clearViewOffset()
		}
		return { capa, sumar, cerrar: () => abiertas.forEach(una => una.dispose()) }
	}

	let ponerSol = (hora: number, i: number) => {
		// La ventana queda quieta y se mueve el sol: por eso la luz se corre por la pared.
		let [a, b] = reparto(i)
		sol.position.copy(correr([SOL[0] - 1500 * hora, SOL[1] - 700 * hora, SOL[2]], HACIA, (a - 0.5) * 95, (b - 0.5) * 95))
		sol.target.position.set(...HACIA)
		sol.intensity = 5600 * 95 * 95
	}

	let ponerCielo = (i: number) => {
		let [a, b] = reparto(i, 1)
		cielo.position.copy(correr(CIELO.lugar, CIELO.hacia, (a - 0.5) * CIELO.ancho, (b - 0.5) * CIELO.alto))
		cielo.target.position.set(0, 150, -100)
		cielo.intensity = 5.2 * CIELO.ancho * CIELO.alto * 0.87
	}

	// Los rebotes vienen de toda la habitación: de cualquier lado de adelante, y un poco parejos.
	let ponerRebote = (i: number) => {
		let [a, b] = reparto(i, 2)
		let vuelta = (a - 0.5) * Math.PI * 0.96
		let altura = Math.asin(0.05 + b * 0.93)
		let lejos = 3000
		rebote.position.set(Math.sin(vuelta) * Math.cos(altura) * lejos, 150 + Math.sin(altura) * lejos, -100 + Math.cos(vuelta) * Math.cos(altura) * lejos)
		rebote.target.position.set(-60, 200, -100)
		rebote.intensity = 1 * lejos * lejos
		parejo.intensity = 0.6
	}

	let conCada = armadas.filter(({ pantalla }) => pantalla !== null)
	// Lo que alumbra desde adentro, que sale por arriba y por abajo.
	let ponerVelador = (i: number) => {
		let { mallas, pantalla, grupo } = conCada[i % conCada.length]
		let { min, max } = mallas[pantalla!].geometry.boundingBox!
		let [a, b] = reparto(i, 4)
		velador.position.set((a - 0.5) * 26, min.y + (max.y - min.y) * (0.45 + b * 0.2), 0).applyMatrix4(grupo.matrixWorld)
		velador.intensity = 81000 * grupo.scale.x ** 2 * conCada.length
	}

	// Lo que alumbra la pantalla misma, que es toda la vuelta.
	let ponerPantalla = (i: number) => {
		let { mallas, pantalla, grupo } = conCada[i % conCada.length]
		let { min, max } = mallas[pantalla!].geometry.boundingBox!
		let [a, b] = reparto(i, 5)
		let radio = max.x * 0.8
		velador.position.set(Math.cos(a * Math.PI * 2) * radio, min.y + (max.y - min.y) * (0.05 + b * 0.5), Math.sin(a * Math.PI * 2) * radio).applyMatrix4(grupo.matrixWorld)
		// Una pantalla más grande da más luz.
		velador.intensity = 2.1 * max.x * (max.y - min.y) * 2 * grupo.scale.x ** 2 * conCada.length
	}

	let conBrillo = (cual: "propia" | "tablet", cuanto: number) => brillos.forEach(({ malla, capa }) => {
		if (capa === cual) (malla.material as MeshStandardMaterial).emissiveIntensity = cuanto
	})

	let revelar = async (calidad: number): Promise<Blob> => {
		let foto = await new Promise<Blob | null>(lista => { canvas.toBlob(lista, "image/webp", calidad) })
		if (!foto) throw new Error("El navegador no pudo sacar la foto")
		return foto
	}

	// La misma toma a cada hora. "alSacar" recibe cada foto apenas está.
	let sacar = async (camara: PerspectiveCamera, ancho: number, alto: number, horas: number[], calidad: number, senial: AbortSignal, alSacar: (foto: Blob, i: number) => void) => {
		let { capa, sumar, cerrar } = abrirToma(camara, ancho, alto, senial)
		try {
			let [delSol, delCielo, delRebote, deLampara, dePantalla, propia, deTablet] = Array.from({ length: 7 }, capa)
			prender(cielo)
			await sumar(delCielo, PASADAS.cielo, ponerCielo)
			prender(rebote, parejo)
			await sumar(delRebote, PASADAS.rebote, ponerRebote)
			if (conCada.length > 0) {
				prender(velador)
				await sumar(deLampara, PASADAS.lampara, ponerVelador)
				// La luz de la pantalla sale de ella, así que no la tapa.
				conCada.forEach(({ mallas, pantalla }) => { mallas[pantalla!].castShadow = false })
				await sumar(dePantalla, PASADAS.lampara, ponerPantalla)
				conCada.forEach(({ mallas, pantalla }) => { mallas[pantalla!].castShadow = true })
				prender()
				conBrillo("propia", BRILLO)
				await sumar(propia, PASADAS.propia, () => {})
				conBrillo("propia", 0)
			}
			prender()
			conBrillo("tablet", BRILLO)
			await sumar(deTablet, PASADAS.propia, () => {})
			conBrillo("tablet", 0)

			render.setSize(ancho, alto, false)
			for (let [i, pedida] of horas.entries()) {
				let hora = pedida * (brillos.length > 0 ? 1 : ULTIMA_HORA_SIN_LUZ)
				prender(sol)
				await sumar(delSol, PASADAS.sol, k => ponerSol(hora, k))
				let mezcla = mezclaDe(hora)
				revelador.uniforms.capas.value = [delSol, delCielo, delRebote, deLampara, dePantalla, propia, deTablet].map(({ texture }) => texture)
				revelador.uniforms.tonos.value = [
					mezcla.sol, mezcla.cielo, mezcla.rebote, mezcla.lampara, mezcla.pantalla,
					new Color().setScalar(mezcla.propia), new Color().setScalar(mezcla.tablet)
				]
				pasar(revelador, null)
				alSacar(await revelar(calidad), i)
			}
		} finally {
			cerrar()
		}
	}

	return {
		// Las fotos de una orientación: primero la tapa y después el día, cuadro por cuadro.
		fotografiar: async (orientacion: Orientacion, senial: AbortSignal, alSacar: (foto: Blob, cuadro: number | "tapa") => void) => {
			let { cuadros, ancho, alto, tapa } = SERIES[orientacion]
			let camara = pararPiezas(orientacion)
			await sacar(camara, tapa.ancho, tapa.alto, [0], CALIDAD.tapa, senial, foto => alSacar(foto, "tapa"))
			await sacar(camara, ancho, alto, Array.from({ length: cuadros }, (_, i) => i / (cuadros - 1)), CALIDAD.cuadro, senial, alSacar)
		},

		// La parte que se ve de cada pieza, sin lo que le tapa otra.
		siluetas: (orientacion: Orientacion): Contorno[] => {
			let camara = pararPiezas(orientacion)
			let [ancho, alto] = camara.aspect > 1
				? [LADO_DE_SILUETA, Math.round(LADO_DE_SILUETA / camara.aspect)]
				: [Math.round(LADO_DE_SILUETA * camara.aspect), LADO_DE_SILUETA]
			let mapa = new WebGLRenderTarget(ancho, alto)
			let planos: MeshBasicMaterial[] = []
			let originales = new Map<Mesh, Mesh["material"]>()
			// Cada pieza de un color liso, que es su número. Lo demás, en negro.
			let pintar = (cosa: Group | Mesh, numero: number) => {
				let plano = new MeshBasicMaterial({ color: new Color().setRGB(numero / 255, 0, 0), side: DoubleSide, toneMapped: false })
				planos.push(plano)
				cosa.traverse(malla => {
					if (!(malla instanceof Mesh)) return
					originales.set(malla, malla.material)
					malla.material = plano
				})
			}
			;[mesa, pared, tarimas].forEach(cosa => pintar(cosa, 0))
			armadas.forEach(({ grupo }, i) => pintar(grupo, i + 1))
			marco.visible = false
			prender()
			render.setRenderTarget(mapa)
			render.setClearColor("#000000", 1)
			render.clear()
			render.render(escena, camara)
			let pixeles = new Uint8Array(ancho * alto * 4)
			render.readRenderTargetPixels(mapa, 0, 0, ancho, alto, pixeles)
			originales.forEach((material, malla) => { malla.material = material })
			marco.visible = true
			;[mapa, ...planos].forEach(cosa => cosa.dispose())

			// WebGL cuenta las filas desde abajo.
			let numeros = new Uint8Array(ancho * alto)
			for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) numeros[y * ancho + x] = pixeles[((alto - 1 - y) * ancho + x) * 4]
			return armadas.map((_, i) => contornoDe(numeros, ancho, alto, i + 1))
		},

		destruir: () => {
			canal.port1.close()
			descartables.forEach(cosa => cosa.dispose())
			render.dispose()
			render.forceContextLoss()
		}
	}
}

// Lo que ocupa, ya girada.
const medir = (grupo: Group): Bulto => {
	let caja = { x: [Infinity, -Infinity], y: [Infinity, -Infinity], z: [Infinity, -Infinity] }
	let punto = new Vector3()
	grupo.traverse(cosa => {
		if (!(cosa instanceof Mesh)) return
		let posicion = cosa.geometry.getAttribute("position")
		for (let i = 0; i < posicion.count; i++) {
			punto.fromBufferAttribute(posicion, i).applyMatrix4(cosa.matrixWorld)
			;(["x", "y", "z"] as const).forEach(eje => {
				caja[eje][0] = Math.min(caja[eje][0], punto[eje])
				caja[eje][1] = Math.max(caja[eje][1], punto[eje])
			})
		}
	})
	return { ancho: 2 * Math.max(-caja.x[0], caja.x[1]), alto: caja.y[1], profundo: 2 * Math.max(-caja.z[0], caja.z[1]) }
}
