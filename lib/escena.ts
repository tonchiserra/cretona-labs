// Las piezas en 3D. Este archivo se carga aparte, después de que la página ya se ve.
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DirectionalLight,
	Group,
	HemisphereLight,
	LatheGeometry,
	Mesh,
	MeshStandardMaterial,
	NeutralToneMapping,
	PCFShadowMap,
	PerspectiveCamera,
	PointLight,
	Scene,
	Vector2,
	Vector3,
	WebGLRenderer
} from "three"
import { COLOR_DE_CAPA } from "./colores"
import { BORDE_DE_PANTALLA, FLORERO, LAMPARA, type Corte } from "./formas"

export type TipoDePieza = "lampara" | "florero"

export type Estado = {
	// Altura hasta la que llega cada capa, en las unidades del dibujo plano.
	cortes: number[]
	prendida?: boolean
	// Sin animar: para cuando la pieza recién aparece y tiene que calzar con su foto.
	yaMismo?: boolean
}

const HUESO = "#f3ecdd"
const BERENJENA = "#2a1640"
const PETROLEO = "#1f5f63"
const CORAL = "#f2735e"
const SIN_IMPRIMIR = "#4a8a9e"

const ESCALA = 100
const PISO = 312
const VUELTAS = 170
const MAX_CAPAS = 7
const CAPAS_POR_UNIDAD = 26
const QUIETO = 0.0005

const aMundo = (y: number) => (PISO - y) / ESCALA

// Pliegues: la ondulación vertical típica de una pieza impresa. "giro" los tuerce al subir.
type Pliegues = { cantidad: number, hondo: (y: number) => number, giro: number }

const crearMalla = (perfilFino: Corte[], pliegues: Pliegues) => {
	// Un punto de cada dos alcanza: el perfil viene fino para calcular áreas, no para dibujar.
	let perfil = perfilFino.filter((_, i) => i % 2 === 0 || i === perfilFino.length - 1)
	let filas = perfil.length
	let posiciones = new Float32Array(filas * (VUELTAS + 1) * 3)
	let indices: number[] = []

	perfil.forEach(({ radio, y }, fila) => {
		let alto = aMundo(y)
		for (let i = 0; i <= VUELTAS; i++) {
			let angulo = (i / VUELTAS) * Math.PI * 2
			let onda = Math.cos(pliegues.cantidad * (angulo + pliegues.giro * alto))
			let r = (radio / ESCALA) * (1 + pliegues.hondo(y) * onda)
			posiciones.set([Math.sin(angulo) * r, alto, Math.cos(angulo) * r], (fila * (VUELTAS + 1) + i) * 3)
			if (fila < filas - 1 && i < VUELTAS) {
				let a = fila * (VUELTAS + 1) + i
				let b = a + VUELTAS + 1
				indices.push(a, a + 1, b, b, a + 1, b + 1)
			}
		}
	})

	let malla = new BufferGeometry()
	malla.setAttribute("position", new BufferAttribute(posiciones, 3))
	malla.setIndex(indices)
	malla.computeVertexNormals()

	// La primera y la última columna son el mismo lugar: si no se igualan queda una costura.
	let normales = malla.getAttribute("normal")
	for (let fila = 0; fila < filas; fila++) {
		let a = fila * (VUELTAS + 1)
		let b = a + VUELTAS
		let n = new Vector3(normales.getX(a) + normales.getX(b), normales.getY(a) + normales.getY(b), normales.getZ(a) + normales.getZ(b)).normalize()
		normales.setXYZ(a, n.x, n.y, n.z)
		normales.setXYZ(b, n.x, n.y, n.z)
	}
	return malla
}

const COMUN = /* glsl */ `
	varying vec3 vPieza;
	uniform float uCortes[${MAX_CAPAS}];
	uniform vec3 uColores[${MAX_CAPAS}];
	uniform vec3 uHueso, uPetroleo, uCoral, uPendiente;
	uniform float uPantalla, uResaltada;

	const float VUELTA = 6.28318530718;

	// Borde suavizado: 0 antes del límite, 1 después.
	float paso(float limite, float x, float ancho) {
		return smoothstep(-0.7, 0.7, (x - limite) / max(ancho, 1e-5));
	}

	// El ángulo salta de 1 a 0 atrás de la pieza: se mide el cambio de dos formas y vale la menor.
	float cambio(float a) {
		return min(fwidth(a), fwidth(fract(a + 0.5)));
	}

	// Franjas alternadas de 0 y 1 con borde suave.
	float alternar(float x, float ancho) {
		float d = abs(fract(x * 0.5) - 0.5) * 2.0;
		return paso(0.5, d, ancho);
	}
`

// Florero: un color liso por costo, en el mismo orden que las capas del cotizador.
const PINTAR_FLORERO = /* glsl */ `
	vec3 pintar(vec3 p) {
		float borde = fwidth(p.y);
		vec3 color = uPendiente;
		// De arriba para abajo: cada capa tapa lo que está debajo de su límite.
		for (int i = ${MAX_CAPAS} - 1; i >= 0; i--) {
			vec3 tono = uResaltada < 0.0 || int(uResaltada) == i ? uColores[i] : mix(uColores[i], uPetroleo, 0.72);
			color = mix(tono, color, paso(uCortes[i], p.y, borde));
		}
		return color;
	}
`

// Lámpara: pie en hueso y pantalla en coral hasta donde va impresa; el resto espera en petróleo claro.
const PINTAR_LAMPARA = /* glsl */ `
	vec3 pintar(vec3 p) {
		vec3 impresa = mix(uHueso, uCoral, paso(uPantalla, p.y, fwidth(p.y)));
		return mix(impresa, uPendiente, paso(uCortes[0], p.y, fwidth(p.y)));
	}
`

const crearMaterial = (tipo: TipoDePieza) => {
	let uniformes = {
		uCortes: { value: new Float32Array(MAX_CAPAS) },
		uHueso: { value: new Color(HUESO) },
		uColores: { value: Object.values(COLOR_DE_CAPA).map(color => new Color(color)) },
		uPetroleo: { value: new Color(PETROLEO) },
		uCoral: { value: new Color(CORAL) },
		uPendiente: { value: new Color(SIN_IMPRIMIR) },
		uPantalla: { value: aMundo(BORDE_DE_PANTALLA) },
		uResaltada: { value: -1 },
		uBrillo: { value: 0 }
	}

	let material = new MeshStandardMaterial({ roughness: 0.62 })
	material.onBeforeCompile = shader => {
		Object.assign(shader.uniforms, uniformes)
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPieza = position;")
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\nuniform float uBrillo;\n${COMUN}\n${tipo === "florero" ? PINTAR_FLORERO : PINTAR_LAMPARA}`)
			.replace("#include <color_fragment>", "diffuseColor.rgb = pintar(vPieza);")
			// Las capas de impresión: cada una es un cordoncito redondeado. Lejos se apagan para no hacer moiré.
			.replace("#include <normal_fragment_maps>", `
				float capas = vPieza.y * ${(CAPAS_POR_UNIDAD * 2).toFixed(1)};
				float nitidez = 1.0 - smoothstep(0.25, 0.6, fwidth(capas));
				vec3 arriba = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
				normal = normalize(normal + arriba * sin(capas * VUELTA * 0.5) * 0.26 * nitidez);
			`)
			.replace("#include <emissivemap_fragment>", `
				float enPantalla = step(uPantalla, vPieza.y);
				totalEmissiveRadiance += vec3(1.0, 0.42, 0.24) * uBrillo * (1.0 - enPantalla) * smoothstep(0.5, 1.7, vPieza.y) * 0.34;
				totalEmissiveRadiance += diffuseColor.rgb * uBrillo * enPantalla * (0.22 + 0.5 * smoothstep(3.0, 1.7, vPieza.y));
			`)
	}
	return { material, uniformes }
}

const crearPodio = (tipo: TipoDePieza) => {
	let radio = tipo === "florero" ? 1.12 : 1.42
	let canto = 0.07
	let perfil = [new Vector2(0, 0), new Vector2(radio - canto, 0)]
	for (let i = 1; i <= 8; i++) {
		let t = (i / 8) * Math.PI / 2
		perfil.push(new Vector2(radio - canto + Math.sin(t) * canto, -canto + Math.cos(t) * canto))
	}
	perfil.push(new Vector2(radio, -4))

	let material = new MeshStandardMaterial({ color: HUESO, roughness: 0.85 })
	material.onBeforeCompile = shader => {
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vPieza;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPieza = position;")
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${COMUN}\nuniform vec3 uTinta;`)
			.replace("#include <color_fragment>", tipo === "florero" ? "" : `
				float a = atan(vPieza.x, vPieza.z) / VUELTA + 0.5;
				float y = -vPieza.y - ${canto.toFixed(2)};
				float damero = abs(alternar(a * 28.0, cambio(a) * 28.0) - alternar(y / 0.318, fwidth(y) / 0.318));
				diffuseColor.rgb = mix(diffuseColor.rgb, uTinta, damero * step(0.0, y));
			`)
		shader.uniforms.uTinta = { value: new Color(BERENJENA) }
	}

	let podio = new Mesh(new LatheGeometry(perfil.toReversed(), 128), material)
	podio.receiveShadow = true
	return podio
}

const crearEscena = (tipo: TipoDePieza) => {
	let canvas = document.createElement("canvas")
	let render = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" })
	render.toneMapping = NeutralToneMapping
	render.toneMappingExposure = 1.02
	render.shadowMap.enabled = true
	render.shadowMap.type = PCFShadowMap

	let escena = new Scene()
	let camara = new PerspectiveCamera(22, 1, 0.1, 60)
	let mesa = new Group()
	escena.add(mesa)

	// Luz de ventana, de costado, como pide el manual para las fotos. El rebote del piso es tostado:
	// así las sombras del hueso no tiran a lavanda.
	let cielo = new HemisphereLight("#fff7ea", "#dcc3a4", 1.95)
	let ventana = new DirectionalLight("#fff3e0", 2.15)
	ventana.position.set(-4.2, 5.6, 5)
	ventana.target.position.set(0, 1.2, 0)
	ventana.castShadow = true
	ventana.shadow.mapSize.set(1024, 1024)
	ventana.shadow.radius = 7
	ventana.shadow.bias = -0.0004
	ventana.shadow.normalBias = 0.03
	Object.assign(ventana.shadow.camera, { left: -2.6, right: 2.6, top: 3.6, bottom: -2, near: 1, far: 16 })
	let contraluz = new DirectionalLight("#ffb59f", 1.1)
	contraluz.position.set(5, 2.4, -3.5)
	let foco = new PointLight("#ff9a78", 0, 4.5, 1.6)
	// En el eje: ilumina el podio sin quemar el cuello, que se enciende desde su propio material.
	foco.position.set(0, aMundo(BORDE_DE_PANTALLA) - 0.2, 0)
	// Relleno de frente, para que el lado de la sombra conserve su color.
	let relleno = new DirectionalLight("#fff1e4", 0.55)
	relleno.position.set(3, 1.5, 6)
	escena.add(cielo, ventana, ventana.target, contraluz, relleno)
	mesa.add(foco)

	let { material, uniformes } = crearMaterial(tipo)
	let malla = tipo === "florero"
		? crearMalla(FLORERO.perfil, { cantidad: 18, hondo: () => 0.022, giro: 0.32 })
		: crearMalla(LAMPARA.perfil, {
			cantidad: 34,
			giro: 0,
			// Solo la pantalla va plisada, y el plisado se borra al llegar a la punta.
			hondo: y => 0.017 * Math.max(0, Math.min(1, (y - 14) / 40, (134 - y) / 16))
		})
	let pieza = new Mesh(malla, material)
	pieza.castShadow = true
	pieza.receiveShadow = true
	mesa.add(pieza, crearPodio(tipo))

	if (tipo === "florero") {
		// El interior, para que la boca se vea hueca.
		let adentro = FLORERO.perfil.filter(({ y }) => y < 92).map(({ radio, y }) => new Vector2((radio - 5) / ESCALA, aMundo(y)))
		let interior = new Mesh(new LatheGeometry(adentro, 96), new MeshStandardMaterial({ color: BERENJENA, roughness: 1, side: 1 }))
		let labio = FLORERO.perfil[FLORERO.perfil.length - 1]
		let borde = new Mesh(
			new LatheGeometry([new Vector2((labio.radio - 5) / ESCALA, aMundo(labio.y)), new Vector2(labio.radio / ESCALA, aMundo(labio.y))], 96),
			new MeshStandardMaterial({ color: CORAL, roughness: 0.7, side: 2 })
		)
		mesa.add(interior, borde)
		pieza.userData.borde = borde
	}

	let objetivo = { cortes: new Float32Array(MAX_CAPAS), brillo: 0 }
	let giro = -0.55
	let impulso = 0
	let cuadro = 0
	let antes = 0
	let quieta = matchMedia("(prefers-reduced-motion: reduce)")

	let dibujar = () => {
		mesa.rotation.y = giro
		foco.intensity = uniformes.uBrillo.value * 5
		let borde = pieza.userData.borde as Mesh<BufferGeometry, MeshStandardMaterial> | undefined
		if (borde) {
			let llena = uniformes.uCortes.value[MAX_CAPAS - 1] >= aMundo(9)
			borde.material.color.set(llena ? CORAL : SIN_IMPRIMIR)
		}
		render.render(escena, camara)
	}

	// Dibuja solo mientras algo cambia: quieta no gasta batería.
	let avanzar = (ahora: number) => {
		let delta = Math.min((ahora - antes) / 1000, 0.05)
		antes = ahora
		let suave = 1 - Math.exp(-delta * 6)
		let falta = 0

		uniformes.uCortes.value.forEach((valor, i) => {
			let distancia = objetivo.cortes[i] - valor
			uniformes.uCortes.value[i] = Math.abs(distancia) < QUIETO ? objetivo.cortes[i] : valor + distancia * suave
			falta = Math.max(falta, Math.abs(distancia))
		})
		let distancia = objetivo.brillo - uniformes.uBrillo.value
		uniformes.uBrillo.value += distancia * (1 - Math.exp(-delta * 2.4))
		giro += impulso * delta
		impulso *= Math.exp(-delta * 2.6)
		dibujar()

		cuadro = Math.max(falta, Math.abs(distancia), Math.abs(impulso) * 0.05) > QUIETO ? requestAnimationFrame(avanzar) : 0
	}

	let despertar = () => {
		if (cuadro) return
		antes = performance.now()
		cuadro = requestAnimationFrame(avanzar)
	}

	let arrastre: number | null = null
	canvas.addEventListener("pointerdown", ({ clientX, pointerId }) => {
		arrastre = clientX
		canvas.setPointerCapture(pointerId)
	})
	canvas.addEventListener("pointermove", ({ clientX }) => {
		if (arrastre === null) return
		let cuanto = (clientX - arrastre) * 0.012
		arrastre = clientX
		giro += cuanto
		impulso = quieta.matches ? 0 : cuanto * 32
		despertar()
	})
	let soltar = () => { arrastre = null }
	canvas.addEventListener("pointerup", soltar)
	canvas.addEventListener("pointercancel", soltar)

	// Compila los shaders sin trabar la página. Mientras tanto se ve la foto.
	let preparada = false
	let preparacion = render.compileAsync(escena, camara).then(() => { preparada = true })

	return {
		canvas,
		estaPreparada: () => preparada,
		preparacion,
		// Para scripts/fotos.mjs.
		fotografiar: () => {
			dibujar()
			return canvas.toDataURL("image/webp", 0.88)
		},
		// "centro" es dónde va la pieza a lo ancho: 0.5 es el medio.
		medir: (ancho: number, alto: number, centro = 0.5) => {
			if (!ancho || !alto) return
			render.setPixelRatio(Math.min(devicePixelRatio, 2))
			render.setSize(ancho, alto, false)
			camara.aspect = ancho / alto
			// Que entre siempre la pieza entera, también en un hueco angosto.
			let alturaVisible = Math.max(tipo === "lampara" ? 4.8 : 4.25, 3.05 / camara.aspect)
			let distancia = alturaVisible / 2 / Math.tan((camara.fov * Math.PI) / 360)
			camara.position.set(0, 1.3 + distancia * 0.17, distancia * 0.985)
			camara.lookAt(0, 3.45 - alturaVisible / 2, 0)
			camara.setViewOffset(ancho, alto, (0.5 - centro) * ancho, 0, ancho, alto)
			camara.updateProjectionMatrix()
			dibujar()
		},
		poner: ({ cortes, prendida = false, yaMismo = false }: Estado) => {
			objetivo.cortes.fill(0)
			cortes.forEach((y, i) => { objetivo.cortes[i] = aMundo(y) })
			objetivo.brillo = prendida ? 1 : 0
			if (yaMismo || quieta.matches) {
				uniformes.uCortes.value.set(objetivo.cortes)
				uniformes.uBrillo.value = objetivo.brillo
				dibujar()
				return
			}
			despertar()
		},
		resaltar: (capa: number) => {
			uniformes.uResaltada.value = capa
			dibujar()
		}
	}
}

export type Escena = ReturnType<typeof crearEscena>

const ESCENAS = new Map<TipoDePieza, Escena>()

// Una sola escena por pieza para toda la visita: al volver a una pantalla ya está lista.
export const pedirEscena = (tipo: TipoDePieza): Escena => {
	let escena = ESCENAS.get(tipo) ?? crearEscena(tipo)
	ESCENAS.set(tipo, escena)
	return escena
}

export const pedirSiEstaLista = (tipo: TipoDePieza): Escena | null => {
	let escena = ESCENAS.get(tipo)
	return escena?.estaPreparada() ? escena : null
}

// scripts/fotos.mjs le saca las fotos a las piezas desde pnpm dev.
if (process.env.NODE_ENV === "development") Object.assign(window, { pedirEscena })
