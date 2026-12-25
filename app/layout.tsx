import type { Metadata, Viewport } from "next"
import { DM_Sans, DM_Serif_Display, Montserrat } from "next/font/google"
import { INDEXAR, SITIO } from "@/lib/catalogo/sitio"
import "./globals.css"

const titulo = Montserrat({ subsets: ["latin"], weight: "800", variable: "--fuente-titulo" })
const acento = DM_Serif_Display({ subsets: ["latin"], weight: "400", style: "italic", variable: "--fuente-acento" })
const cuerpo = DM_Sans({ subsets: ["latin"], variable: "--fuente-texto" })

export const metadata: Metadata = {
	metadataBase: new URL(SITIO),
	title: { default: "Cretona Labs", template: "%s | Cretona Labs" },
	description: "Objetos para la casa con curvas de los 70 y mucho color, impresos en 3D a pedido. Elegís los colores y nos escribís por WhatsApp.",
	openGraph: { type: "website", siteName: "Cretona Labs", locale: "es_AR" },
	twitter: { card: "summary_large_image" },
	robots: { index: INDEXAR, follow: INDEXAR }
}

export const viewport: Viewport = {
	themeColor: "#F3ECDD",
	colorScheme: "light"
}

const RootLayout = ({ children }: LayoutProps<"/">) => (
	// El atributo le avisa a Next que hay scroll suave, para que no lo use al cambiar de página.
	<html lang="es-AR" data-scroll-behavior="smooth" className={`${titulo.variable} ${acento.variable} ${cuerpo.variable}`}>
		<body>{children}</body>
	</html>
)

export default RootLayout
