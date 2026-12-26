import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import Precio from "@/components/catalogo/Precio"
import Tarjeta from "@/components/catalogo/Tarjeta"
import { enUsoDe } from "@/lib/catalogo/enUso"
import { armarGuion, type IdDeEscena } from "@/lib/catalogo/guion"
import { urlDeProducto } from "@/lib/catalogo/sitio"
import type { Ajustes, Producto } from "@/lib/catalogo/tipos"
import Colores from "./Colores"
import Escena from "./Escena"
import Escenario from "./Escenario"
import Fotos from "./Fotos"
import { Elegida, Pedir } from "./Pedir"
import { centimetros, medirNombre, textosDe } from "./textos"
import styles from "./PaginaDeProducto.module.css"

type Props = { producto: Producto, otros: Producto[], ajustes: Ajustes }

const Texto = ({ children }: { children: string }) => <p className={styles.parrafo}>{children}</p>

// La pieza vive en un canvas fijo y cada escena es una sección común que le pasa por al lado. Todo el contenido
// sale del servidor: si el 3D no carga, no falta nada.
const PaginaDeProducto = ({ producto, otros, ajustes }: Props) => {
	let { nombre, slug, frase, precio, precioAnterior, partes, medidas, combinaciones, fotos } = producto
	let textos = textosDe(producto)
	let uso = enUsoDe(slug)
	let { palabra, renglones } = medirNombre(nombre)
	let precioEscrito = <Precio precio={precio} precioAnterior={precioAnterior} />

	let escenas: Partial<Record<IdDeEscena, ReactNode>> = {
		portada: (
			<div className={styles.portada} style={{ "--palabra": palabra, "--renglones": renglones } as CSSProperties}>
				<h1 className={styles.nombre}>{nombre}</h1>
				<div>
					{frase && <p className={styles.frase}>{frase}</p>}
					<p className={styles.precio} data-a-consultar={precio === null || undefined}>{precioEscrito}</p>
				</div>
			</div>
		),
		cerca: (
			<div className={styles.texto}>
				<h2>{textos.cerca.titulo}</h2>
				<Texto>{textos.cerca.texto}</Texto>
			</div>
		),
		uso: uso && (
			<div className={styles.texto}>
				<h2>{uso.titulo}</h2>
				<Texto>{uso.texto}</Texto>
			</div>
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
					<div data-en-la-pieza><dt>Profundidad</dt> <dd>{centimetros(medidas.profundo)}</dd></div>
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
				<h2>¿Arrancamos? <Elegida /></h2>
				<p className={styles.monto} data-a-consultar={precio === null || undefined}>{precioEscrito}</p>
				<p className={styles.demora}>Se hace a pedido.{ajustes.demora && <> {ajustes.demora}</>}</p>
				<Pedir numero={ajustes.whatsapp} />
			</div>
		)
	}

	let guion = armarGuion({ partes: partes.length, enUso: uso !== null, conMedidas: medidas !== null, conColores: partes.length > 0 })

	return (
		<main>
			<Escenario producto={{ nombre, slug, precio, partes, medidas, combinaciones }} disponibles={ajustes.colores} tablet={uso?.tablet ?? null} url={urlDeProducto(slug)}>
				{guion.map(({ id }) => <Escena key={id} id={id} otraFoto={id === "uso" ? uso?.foto : undefined}>{escenas[id]}</Escena>)}
			</Escenario>

			{otros.length > 0 && (
				<section className={styles.otros} aria-labelledby="titulo-otros">
					<h2 id="titulo-otros">Más productos</h2>
					<Link href="/#productos" className={styles.volver}>Ver todos</Link>
					<ul className={styles.grilla}>
						{otros.slice(0, 3).map(({ id, ...otro }) => (
							<li key={id}>
								<Tarjeta producto={{ slug: otro.slug, nombre: otro.nombre, precio: otro.precio, precioAnterior: otro.precioAnterior, combinaciones: otro.combinaciones }} sizes="(min-width: 52rem) 33vw, 70vw" />
							</li>
						))}
					</ul>
				</section>
			)}

			{fotos.length > 0 && <Fotos nombre={nombre} fotos={fotos} />}
		</main>
	)
}

export default PaginaDeProducto
