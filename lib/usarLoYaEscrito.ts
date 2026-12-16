import { useEffect, useEffectEvent, type RefObject } from "react"

// Con mala señal se puede escribir antes de que cargue el JavaScript: el navegador muestra lo escrito
// pero React no se entera. Al arrancar se lee el campo y, si cambió, se avisa.
export const useLoYaEscrito = (campo: RefObject<HTMLInputElement | null>, valor: string, alCambiar: (valor: string) => void) => {
	let ponerAlDia = useEffectEvent(() => {
		let escrito = campo.current?.value
		if (escrito !== undefined && escrito !== valor) alCambiar(escrito)
	})
	useEffect(() => { ponerAlDia() }, [])
}
