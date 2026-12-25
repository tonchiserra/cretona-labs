"use client"

import { useEffect } from "react"

const SOPORTA = "(animation-timeline: view()) and (animation-range: entry)"

// Para los navegadores que todavía no animan con el scroll en CSS: avisa cuándo aparece cada cosa y el CSS la
// anima con reloj. En los demás no hace nada. Lo que ya está a la vista no se toca, para que no parpadee.
const Entradas = () => {
	useEffect(() => {
		if (CSS.supports(SOPORTA) || matchMedia("(prefers-reduced-motion: reduce)").matches) return

		let vigia = new IntersectionObserver(entradas => {
			for (let { target, isIntersecting } of entradas) {
				if (!isIntersecting) continue
				target.setAttribute("data-entra", "si")
				vigia.unobserve(target)
			}
		}, { rootMargin: "0px 0px -20% 0px" })

		for (let elemento of document.querySelectorAll("[data-entra]")) {
			if (elemento.getBoundingClientRect().top < innerHeight) continue
			elemento.setAttribute("data-entra", "no")
			vigia.observe(elemento)
		}
		return () => vigia.disconnect()
	}, [])

	return null
}

export default Entradas
