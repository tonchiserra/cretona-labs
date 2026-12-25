import type { Metadata } from "next"
import NoEsta from "@/components/catalogo/NoEsta"

export const metadata: Metadata = { title: "Esta página se despegó" }

// Un producto que no existe o que se borró.
const NotFound = () => <NoEsta />

export default NotFound
