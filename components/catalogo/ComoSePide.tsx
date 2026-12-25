import Franja from "./Franja"
import styles from "./ComoSePide.module.css"

// Cada paso entra haciendo lo que dice: uno cambia de color, el otro se escribe y el último se imprime.
const PASOS = [
	{ clase: styles.elegis, verbo: "Elegís,", texto: "Una pieza y los colores que más te gusten." },
	{ clase: styles.escribis, verbo: "nos escribís", texto: "Por WhatsApp. El mensaje ya sale escrito: apretás enviar y listo." },
	{ clase: styles.imprimimos, verbo: "y lo imprimimos.", texto: "Capa por capa y a pedido. Acá no hay stock juntando polvo." }
]

const ComoSePide = () => (
	<Franja fondo="berenjena" corte className={styles.como} aria-labelledby="como">
		<h2 id="como" className={styles.titulo}>Cómo se pide</h2>
		<ol className={styles.pasos}>
			{PASOS.map(({ clase, verbo, texto }) => (
				<li key={verbo}>
					<h3 className={`${styles.verbo} ${clase}`} data-entra>{verbo}</h3>
					<p>{texto}</p>
				</li>
			))}
		</ol>
	</Franja>
)

export default ComoSePide
