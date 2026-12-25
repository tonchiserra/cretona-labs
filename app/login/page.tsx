import type { Metadata } from "next"
import Bloque, { Escenario } from "@/components/Bloque"
import { FotoLampara } from "@/components/Foto"
import FormLogin from "@/components/FormLogin"
import Logo from "@/components/Logo"
import Pieza from "@/components/Pieza"
import { LAMPARA } from "@/lib/formas"
import styles from "./page.module.css"

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } }

const ENTERA = LAMPARA.alturaPara(1)

const LoginPage = () => (
	<main className={styles.main}>
		<Bloque noche>
			<div className={styles.vidriera}>
				<h1>
					<Logo className={styles.logo} />
				</h1>
				<FormLogin />
				<Escenario className={styles.lampara}>
					<Pieza tipo="lampara" cortes={[ENTERA]} prendida>
						<FotoLampara altura={ENTERA} prendida />
					</Pieza>
				</Escenario>
			</div>
		</Bloque>
	</main>
)

export default LoginPage
