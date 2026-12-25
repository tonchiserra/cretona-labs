"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef } from "react"
import Dialogo from "./Dialogo"

// TypeScript todavía no trae los tipos de la Navigation API.
type Navegacion = EventTarget & { traverseTo: (key: string) => void }
type EventoDeNavegacion = Event & { navigationType: string, destination: { key: string } }

// Avisa antes de irse con algo sin guardar: al tocar un link, al volver atrás y al cerrar la pestaña.
const SinGuardar = ({ activo }: { activo: boolean }) => {
	let router = useRouter()
	let dialogo = useRef<HTMLDialogElement>(null)
	let seguir = useRef(() => {})
	let decidido = useRef(false)

	useEffect(() => {
		if (!activo) return
		decidido.current = false

		let preguntar = (alSalir: () => void) => {
			seguir.current = alSalir
			dialogo.current?.showModal()
		}

		// En la pestaña o al recargar, el navegador solo deja mostrar su propio aviso.
		let alCerrar = (evento: BeforeUnloadEvent) => { if (!decidido.current) evento.preventDefault() }

		// En captura y en el documento: llega antes que los links de Next, estén donde estén.
		let alTocar = (evento: MouseEvent) => {
			let link = (evento.target as Element).closest("a")
			if (!link || link.target === "_blank" || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey) return
			let { origin, pathname, search, hash } = new URL(link.href)
			if (origin !== location.origin || pathname === location.pathname) return
			evento.preventDefault()
			evento.stopPropagation()
			preguntar(() => router.push(pathname + search + hash))
		}

		// Donde no está la Navigation API, "atrás" no se puede frenar.
		let { navigation } = window as unknown as { navigation?: Navegacion }
		let alVolver = (evento: Event) => {
			let { navigationType, destination, cancelable } = evento as EventoDeNavegacion
			if (navigationType !== "traverse" || !cancelable || decidido.current) return
			evento.preventDefault()
			preguntar(() => navigation?.traverseTo(destination.key))
		}

		addEventListener("beforeunload", alCerrar)
		document.addEventListener("click", alTocar, true)
		navigation?.addEventListener("navigate", alVolver)
		return () => {
			removeEventListener("beforeunload", alCerrar)
			document.removeEventListener("click", alTocar, true)
			navigation?.removeEventListener("navigate", alVolver)
		}
	}, [activo, router])

	return (
		<Dialogo
			ref={dialogo}
			titulo="¿Salís sin guardar?"
			cancelar="Seguir editando"
			accion="Salir sin guardar"
			alAceptar={() => {
				decidido.current = true
				seguir.current()
			}}
		>
			Los cambios que hiciste acá se pierden.
		</Dialogo>
	)
}

export default SinGuardar
