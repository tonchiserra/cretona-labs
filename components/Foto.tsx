import { useId } from "react"
import { preload } from "react-dom"
import type { Capa } from "@/lib/cotizador"
import { COLOR_DE_CAPA } from "@/lib/colores"
import { ALTO, ANCHO, FLORERO, LAMPARA } from "@/lib/formas"
import florero from "@/public/piezas/florero-sin-imprimir.webp"
import impresa from "@/public/piezas/lampara-impresa.webp"
import prendidaEntera from "@/public/piezas/lampara-prendida.webp"
import sinImprimir from "@/public/piezas/lampara-sin-imprimir.webp"

// Fotos de las piezas 3D (las saca scripts/fotos.mjs). Se ven con la página, en el mismo lugar y con el
// mismo encuadre que la cámara, y la pieza viva las reemplaza sin que se note. Sin WebGL, quedan.
const X = -32.5
const Y = -33
const ANCHO_FOTO = 305
const ALTO_LAMPARA = 480
const ALTO_FLORERO = 425

// La cámara está a esta altura y a esta distancia (lib/escena.ts). Un corte horizontal se ve como el frente
// de una elipse: más chata cuanto más cerca de la altura de la cámara.
const ALTURA_CAMARA = 3.4
const DISTANCIA_CAMARA = 12.2
const chaturaEn = (altura: number) => (ALTURA_CAMARA - (312 - altura) / 100) / DISTANCIA_CAMARA

const radioEn = (altura: number) => LAMPARA.perfil.reduce((cerca, corte) => (
	Math.abs(corte.y - altura) < Math.abs(cerca.y - altura) ? corte : cerca
)).radio

type LamparaProps = {
	// Hasta dónde va impresa, en las unidades de lib/formas.ts.
	altura: number
	prendida?: boolean
}

export const FotoLampara = ({ altura, prendida }: LamparaProps) => {
	let id = useId()
	let entera = altura <= LAMPARA.alturaPara(1)
	let empezada = altura < LAMPARA.alturaPara(0)
	let color = prendida ? prendidaEntera : impresa
	let radio = radioEn(altura)

	if (!entera) preload(sinImprimir.src, { as: "image", fetchPriority: "high" })
	if (empezada) preload(color.src, { as: "image", fetchPriority: "high" })

	return (
		<svg viewBox={`${X} ${Y} ${ANCHO_FOTO} ${ALTO_LAMPARA}`} preserveAspectRatio="xMidYMin meet" aria-hidden="true">
			{!entera && <image href={sinImprimir.src} x={X} y={Y} width={ANCHO_FOTO} height={ALTO_LAMPARA} />}
			{empezada && (
				<>
					{!entera && (
						<clipPath id={id}>
							<path d={`M${X} ${altura}H${120 - radio}A${radio} ${radio * chaturaEn(altura)} 0 0 0 ${120 + radio} ${altura}H${X + ANCHO_FOTO}V${Y + ALTO_LAMPARA}H${X}Z`} />
						</clipPath>
					)}
					<image
						href={color.src}
						x={X}
						y={Y}
						width={ANCHO_FOTO}
						height={ALTO_LAMPARA}
						clipPath={entera ? undefined : `url(#${id})`}
					/>
				</>
			)}
		</svg>
	)
}

type FloreroProps = {
	capas?: Capa[]
	// Altura de cada capa, en el mismo orden. Vacío: todavía no hay precio.
	cortes?: number[]
}

export const FotoFlorero = ({ capas = [], cortes = [] }: FloreroProps) => {
	let id = useId()
	preload(florero.src, { as: "image", fetchPriority: "high" })

	return (
		<svg viewBox={`${X} ${Y} ${ANCHO_FOTO} ${ALTO_FLORERO}`} preserveAspectRatio="xMidYMin meet" aria-hidden="true">
			<image href={florero.src} x={X} y={Y} width={ANCHO_FOTO} height={ALTO_FLORERO} />
			<clipPath id={id}><path d={FLORERO.silueta} /></clipPath>
			<g clipPath={`url(#${id})`}>
				{/* De arriba para abajo: cada capa tapa lo que sobra de la anterior. */}
				{capas.map((capa, i) => ({ id: capa.id, y: cortes[i] })).toReversed().map(capa => capa.y < 312 && (
					<rect key={capa.id} y={capa.y} width={ANCHO} height={ALTO} fill={COLOR_DE_CAPA[capa.id]} />
				))}
			</g>
		</svg>
	)
}
