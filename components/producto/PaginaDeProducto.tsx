import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import Franja from "@/components/catalogo/Franja"
import Tarjeta from "@/components/catalogo/Tarjeta"
import { armarGuion, type IdDeEscena } from "@/lib/catalogo/guion"
import { urlDeProducto } from "@/lib/catalogo/sitio"
import type { Ajustes, Producto } from "@/lib/catalogo/tipos"
import { pesos } from "@/lib/numeros"
import Colores from "./Colores"
import Contador from "./Contador"
import Escena from "./Escena"
import Escenario from "./Escenario"
import { Elegida, Pedir } from "./Pedir"
import { centimetros, medirNombre, textosDe } from "./textos"
import styles from "./PaginaDeProducto.module.css"

type Props = { producto: Producto, otros: Producto[], ajustes: Ajustes }

// Con textos largos la serif cansa: pasan a la de lectura.
const LARGO = 130

const Texto = ({ children }: { children: string }) => (
	<p className={children.length > LARGO ? styles.largo : styles.corto}>{children}</p>
)

// La pieza vive en un canvas fijo y cada escena es una sección común que le pasa por al lado. Todo el contenido
// sale del servidor: si el 3D no carga, no falta nada.
const PaginaDeProducto = ({ producto, otros, ajustes }: Props) => {
	let { nombre, slug, frase, precio, partes, medidas, combinaciones } = producto
	let textos = textosDe(producto)
	let { palabra, renglones, sangria } = medirNombre(nombre)
	let precioEscrito = precio === null ? "Consultanos el precio" : pesos(precio)

	let escenas: Partial<Record<IdDeEscena, ReactNode>> = {
		portada: (
			<div className={styles.portada} style={{ "--palabra": palabra, "--renglones": renglones, "--sangria": `${-sangria}em` } as CSSProperties}>
				<h1 className={styles.nombre}>{nombre}</h1>
				<div>
					{frase && <p className={styles.frase} data-larga={frase.length > 60 || undefined}>{frase}</p>}
					<p className={styles.precio}>{precioEscrito}</p>
				</div>
			</div>
		),
		impresion: medidas && (
			<div className={styles.texto}>
				<h2>{textos.impresion.titulo}</h2>
				<Texto>{textos.impresion.texto}</Texto>
				<Contador alto={medidas.alto} />
			</div>
		),
		cerca: (
			<>
				<div className={styles.tapa} aria-hidden="true" />
				<div className={styles.techo} aria-hidden="true" />
				<div className={styles.texto}>
					<h2>{textos.cerca.titulo}</h2>
					<Texto>{textos.cerca.texto}</Texto>
				</div>
			</>
		),
		partes: (
			<div className={styles.texto}>
				<h2>{textos.partes.titulo}</h2>
				<Texto>{textos.partes.texto}</Texto>
				<ul className={styles.datos} data-en-la-pieza>
					{partes.map((parte, i) => <li key={i}>{parte.nombre}</li>)}
				</ul>
			</div>
		),
		medidas: medidas && (
			<div className={styles.texto}>
				<h2>{textos.medidas.titulo}</h2>
				<Texto>{textos.medidas.texto}</Texto>
				<dl className={styles.datos}>
					<div data-en-la-pieza><dt>Alto</dt> <dd>{centimetros(medidas.alto)}</dd></div>
					<div data-en-la-pieza><dt>Ancho</dt> <dd>{centimetros(medidas.ancho)}</dd></div>
					<div><dt>De fondo</dt> <dd>{centimetros(medidas.profundo)}</dd></div>
				</dl>
			</div>
		),
		colores: (
			<div className={`${styles.texto} ${styles.repartido}`}>
				<div>
					<h2>{textos.colores.titulo}</h2>
					<Texto>{textos.colores.texto}</Texto>
				</div>
				<div className={styles.abajo}>
					<Colores />
				</div>
			</div>
		),
		cierre: (
			<div className={styles.texto}>
				<h2>¿La hacemos? <Elegida /></h2>
				<p className={styles.monto}>{precioEscrito}</p>
				<p className={styles.demora}>Se imprime a pedido.{ajustes.demora && <> {ajustes.demora}</>}</p>
				<Pedir numero={ajustes.whatsapp} />
			</div>
		)
	}

	let guion = armarGuion({ partes: partes.length, conMedidas: medidas !== null, conColores: combinaciones.length > 0 })

	return (
		<main>
			<Escenario producto={{ nombre, slug, partes, medidas, combinaciones }} url={urlDeProducto(slug)}>
				{guion.map(({ id }) => <Escena key={id} id={id}>{escenas[id]}</Escena>)}
			</Escenario>

			{/* Siempre sobre hueso, que es el único que puede tocar a cualquier cierre y al footer. */}
			<Franja fondo="hueso" corte className={styles.otros}>
				<div>
					{otros.length > 0 && <h2>También hacemos</h2>}
					<Link href="/#piezas" className={styles.volver}>Ver todas las piezas</Link>
				</div>
				{otros.length > 0 && (
					<ul className={styles.grilla}>
						{otros.slice(0, 3).map(otro => <li key={otro.id}><Tarjeta producto={otro} /></li>)}
					</ul>
				)}
			</Franja>
		</main>
	)
}

export default PaginaDeProducto
