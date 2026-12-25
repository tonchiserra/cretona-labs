import type { Metadata } from "next"
import NoEsta from "@/components/catalogo/NoEsta"
import CatalogoLayout from "./(catalogo)/layout"

export const metadata: Metadata = { title: "Esta página se despegó" }

// Cualquier dirección que no existe. No cae adentro de (catalogo), así que trae el header y el footer a mano.
const NotFound = () => <CatalogoLayout><NoEsta /></CatalogoLayout>

export default NotFound
