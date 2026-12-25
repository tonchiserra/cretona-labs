import Banner from "./Banner"
import Damero from "./Damero"

const NoEsta = () => (
	<main>
		<Banner
			lugar="principal"
			fondo="coral"
			banner={{
				titulo: "Esta página",
				acento: "se despegó",
				texto: "Pasa hasta en las mejores impresoras. Las piezas siguen en su lugar.",
				boton: "Ver las piezas",
				enlace: "/#piezas",
				imagen: null,
				imagenAlt: ""
			}}
		>
			<Damero />
		</Banner>
	</main>
)

export default NoEsta
