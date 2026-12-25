import type { ReactNode } from "react"
import styles from "./ElegirArchivo.module.css"

type Props = {
	children: ReactNode
	className: string
	acepta: string
	alElegir: (archivos: File[]) => void
	varios?: boolean
	campo?: string
	deshabilitado?: boolean
}

// El botón de archivos del navegador, con la cara de los nuestros.
const ElegirArchivo = ({ children, className, acepta, alElegir, varios, campo, deshabilitado }: Props) => (
	<label className={`${styles.elegir} ${className}`} data-deshabilitado={deshabilitado}>
		<input
			type="file"
			accept={acepta}
			multiple={varios}
			disabled={deshabilitado}
			data-campo={campo}
			onChange={({ target }) => {
				let archivos = [...target.files ?? []]
				// Para poder elegir otra vez el mismo archivo, por ejemplo después de corregirlo.
				target.value = ""
				if (archivos.length > 0) alElegir(archivos)
			}}
		/>
		{children}
	</label>
)

export default ElegirArchivo
