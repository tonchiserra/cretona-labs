import { DirectionalLight, HemisphereLight, type Object3D } from "three"

// Luz de ventana, de costado, como pide el manual para las fotos. El rebote del piso es tostado:
// así las sombras del hueso no tiran a lavanda. Está pensada para piezas de unas 3 unidades de alto.
export const ponerLuces = (escena: Object3D) => {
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
	// Relleno de frente, para que el lado de la sombra conserve su color.
	let relleno = new DirectionalLight("#fff1e4", 0.55)
	relleno.position.set(3, 1.5, 6)
	escena.add(cielo, ventana, ventana.target, contraluz, relleno)
	return { ventana }
}
