import type { ReactNode } from "react"
import styles from "./ComoSePide.module.css"

type Props = { demora: string, children: ReactNode }

const ComoSePide = ({ demora, children }: Props) => (
	<section id="como" className={styles.como} aria-labelledby="titulo-como">
		<div className={styles.lado}>
			<h2 id="titulo-como">Cómo se pide</h2>
			{children}
		</div>
		<ol className={styles.pasos}>
			<li>
				<h3>Elegís la pieza y los colores</h3>
				<p>En la página de cada producto la girás para verla entera y le probás las combinaciones.</p>
			</li>
			<li>
				<h3>Nos escribís por WhatsApp</h3>
				<p>El mensaje ya sale escrito con lo que elegiste. Por ahí arreglamos el precio, el pago y la entrega.</p>
			</li>
			<li>
				<h3>La hacemos para vos</h3>
				<p>Cerramos el pedido y ponemos manos a la obra. Acá no hay stock juntando polvo.{demora && ` ${demora}`}</p>
			</li>
		</ol>
	</section>
)

export default ComoSePide
