import { Host_Grotesk } from "next/font/google"
import type { ReactNode } from "react"
import styles from "./Sitio.module.css"

// Una sola tipografía para toda la web pública. Las del manual quedan para el logo y el panel.
const letra = Host_Grotesk({ subsets: ["latin"], variable: "--fuente-web" })

// Los colores y la letra de la web pública. También envuelve a la vista previa del panel, para que se vea igual.
const Sitio = ({ children }: { children: ReactNode }) => <div className={`${styles.sitio} ${letra.variable}`}>{children}</div>

export default Sitio
