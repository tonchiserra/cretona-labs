// Una tablet para mostrar los soportes en uso. Está hecha con números, así no hay que bajar otro modelo.
import {
	CanvasTexture,
	ExtrudeGeometry,
	Group,
	Mesh,
	MeshStandardMaterial,
	Shape,
	ShapeGeometry,
	SRGBColorSpace
} from "three"
import type { Tablet } from "../catalogo/enUso"

// En mm. Cuánto marco negro queda alrededor de la imagen.
const MARCO = 10.3
const FILO = 0.8

// Los colores de los productos, del cielo al centro del sol.
const ARCOS = ["#f3ead6", "#8fb7d9", "#f0b52e", "#e8622c", "#7a2a20", "#e59a86", "#f3ead6"]

const redondeado = (ancho: number, alto: number, radio: number) => {
	let [x, y] = [ancho / 2, alto / 2]
	return new Shape()
		.moveTo(-x + radio, -y)
		.lineTo(x - radio, -y).absarc(x - radio, -y + radio, radio, -Math.PI / 2, 0, false)
		.lineTo(x, y - radio).absarc(x - radio, y - radio, radio, 0, Math.PI / 2, false)
		.lineTo(-x + radio, y).absarc(-x + radio, y - radio, radio, Math.PI / 2, Math.PI, false)
		.lineTo(-x, -y + radio).absarc(-x + radio, -y + radio, radio, Math.PI, Math.PI * 1.5, false)
}

// Un fondo de pantalla de arcos, dibujado acá: no es de ninguna marca.
const pintarPantalla = (ancho: number, alto: number) => {
	let lienzo = document.createElement("canvas")
	lienzo.width = 1180
	lienzo.height = Math.round((1180 * alto) / ancho)
	let pincel = lienzo.getContext("2d")!
	ARCOS.forEach((color, i) => {
		pincel.fillStyle = color
		if (i === 0) return pincel.fillRect(0, 0, lienzo.width, lienzo.height)
		pincel.beginPath()
		pincel.arc(lienzo.width * 0.64, lienzo.height * 1.02, lienzo.height * (0.98 - i * 0.135), 0, Math.PI * 2)
		pincel.fill()
	})
	let textura = new CanvasTexture(lienzo)
	textura.colorSpace = SRGBColorSpace
	textura.anisotropy = 8
	return textura
}

// Centrada en el origen, con la pantalla mirando al frente.
export const crearTablet = ({ ancho, alto, grosor }: Pick<Tablet, "ancho" | "alto" | "grosor">, brillo = 0.92) => {
	let frente = grosor / 2
	let cuerpo = new ExtrudeGeometry(redondeado(ancho - FILO * 2, alto - FILO * 2, 17), {
		depth: grosor - FILO * 2, bevelThickness: FILO, bevelSize: FILO, bevelSegments: 3, curveSegments: 16
	}).translate(0, 0, FILO - frente)
	let vidrio = new ShapeGeometry(redondeado(ancho - 2.4, alto - 2.4, 16.6), 16).translate(0, 0, frente + 0.12)
	let [w, h] = [ancho - MARCO * 2, alto - MARCO * 2]
	let imagen = new ShapeGeometry(redondeado(w, h, 7), 12).translate(0, 0, frente + 0.3)
	// Esta forma trae las coordenadas en mm y la textura las espera de 0 a 1.
	let uv = imagen.getAttribute("uv")
	for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5)

	let textura = pintarPantalla(w, h)
	let materiales = [
		new MeshStandardMaterial({ color: "#c4c6ca", roughness: 0.38, metalness: 0.35 }),
		new MeshStandardMaterial({ color: "#0b0b0c", roughness: 0.3 }),
		// La pantalla tiene luz propia: se ve igual aunque le dé la sombra.
		new MeshStandardMaterial({ color: "#000000", roughness: 0.35, emissive: "#ffffff", emissiveMap: textura, emissiveIntensity: brillo })
	]
	let grupo = new Group()
	;[cuerpo, vidrio, imagen].forEach((geometria, i) => {
		let malla = new Mesh(geometria, materiales[i])
		malla.castShadow = i === 0
		malla.receiveShadow = i === 0
		grupo.add(malla)
	})

	return {
		grupo,
		destruir: () => {
			[cuerpo, vidrio, imagen, textura, ...materiales].forEach(cosa => cosa.dispose())
		}
	}
}
