import type { Metadata, Viewport } from "next"
import { DM_Sans, DM_Serif_Display, Montserrat } from "next/font/google"
import "./globals.css"

const titulo = Montserrat({ subsets: ["latin"], weight: "800", variable: "--fuente-titulo" })
const acento = DM_Serif_Display({ subsets: ["latin"], weight: "400", style: "italic", variable: "--fuente-acento" })
const cuerpo = DM_Sans({ subsets: ["latin"], variable: "--fuente-texto" })

export const metadata: Metadata = {
	title: { default: "Cretona Labs", template: "%s | Cretona Labs" },
	description: "El balance y el cotizador de Cretona Labs.",
	robots: { index: false, follow: false }
}

export const viewport: Viewport = {
	themeColor: "#F3ECDD",
	colorScheme: "light"
}

const RootLayout = ({ children }: LayoutProps<"/">) => (
	<html lang="es-AR" className={`${titulo.variable} ${acento.variable} ${cuerpo.variable}`}>
		<body>{children}</body>
	</html>
)

export default RootLayout
