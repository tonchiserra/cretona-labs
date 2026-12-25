"use client"

import { createContext, Fragment, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from "react"

const Reabrir = createContext(() => {})

// Next deja montada la página que se va, con todo lo que tenía escrito. En el panel eso confunde: si saliste
// sin guardar, al volver tiene que estar lo último guardado.
const DeNuevo = ({ children }: { children: ReactNode }) => {
	let [vez, setVez] = useState(0)
	let [reabrir] = useState(() => () => setVez(previa => previa + 1))
	let reloj = useRef<ReturnType<typeof setTimeout>>(undefined)

	useLayoutEffect(() => {
		// En desarrollo React desmonta y vuelve a montar enseguida: ahí no hay nada que empezar de nuevo, y se
		// perdería lo que se escribió antes de que cargara la página.
		clearTimeout(reloj.current)
		return () => { reloj.current = setTimeout(reabrir) }
	}, [reabrir])

	return <Reabrir value={reabrir}><Fragment key={vez}>{children}</Fragment></Reabrir>
}

// Al volver se ve primero lo que Next tenía a mano, y lo último llega un instante después. Si todavía no se tocó
// nada, el formulario se abre de nuevo con eso: guardar sobre datos viejos pisaría los nuevos.
export const useAlDia = (dato: unknown, intacto: boolean) => {
	let reabrir = useContext(Reabrir)
	let ahora = JSON.stringify(dato)
	let [alAbrir] = useState(ahora)
	let revisar = useEffectEvent(() => { if (intacto && ahora !== alAbrir) reabrir() })
	useEffect(() => { revisar() }, [ahora])
}

export default DeNuevo
